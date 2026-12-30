import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import dns from 'dns';
import net from 'net';
import { v4 as uuidv4 } from 'uuid';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { storageService } from './storage.service';
import { AppError } from '../../shared/errors/AppError';

const UPLOADS_ROOT = path.resolve(__dirname, '../../../uploads');
const ALLOWED_FOLDERS = new Set(['videos', 'documents', 'certificates', 'logos', 'compliance']);

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const getUploadUrl = asyncHandler(async (req: Request, res: Response) => {
  const { filename, contentType, folder } = req.body;

  const result = await storageService.generateUploadUrl(
    req.organizationId!,
    filename,
    contentType,
    folder,
  );

  sendResponse(res, 200, result);
});

export const getPostPolicy = asyncHandler(async (req: Request, res: Response) => {
  const { filename, contentType, folder, maxSize } = req.body;
  const result = await storageService.generatePostPolicy(req.organizationId!, filename, contentType, folder, maxSize);
  sendResponse(res, 200, result);
});

export const initMultipart = asyncHandler(async (req: Request, res: Response) => {
  const { filename, contentType } = req.body;
  const result = await storageService.createMultipartUpload(req.organizationId!, filename, contentType);
  sendResponse(res, 200, result);
});

export const signPart = asyncHandler(async (req: Request, res: Response) => {
  const { key, uploadId, partNumber } = req.body;
  const result = await storageService.signUploadPart(key, uploadId, partNumber);
  sendResponse(res, 200, result);
});

export const completeMultipart = asyncHandler(async (req: Request, res: Response) => {
  const { key, uploadId, parts } = req.body;
  const result = await storageService.completeMultipartUpload(key, uploadId, parts);
  sendResponse(res, 200, result);
});

// ─── Local Chunked Media Upload & Range Streaming ────────────────────────────

export const initLocalUpload = asyncHandler(async (req: Request, res: Response) => {
  const { filename, folder } = req.body;
  const uploadId = uuidv4();
  const tempDir = path.join(UPLOADS_ROOT, '_tmp', uploadId);
  ensureDir(tempDir);

  sendResponse(res, 200, {
    uploadId,
    folder,
    filename: path.basename(filename),
  });
});

export const uploadLocalChunk = asyncHandler(async (req: Request, res: Response) => {
  const { uploadId, chunkIndex, data } = req.body;
  const tempDir = path.join(UPLOADS_ROOT, '_tmp', path.basename(uploadId));
  if (!fs.existsSync(tempDir)) {
    throw new AppError('Upload session not found or expired', 404, 'UPLOAD_SESSION_NOT_FOUND');
  }

  const buffer = Buffer.from(data, 'base64');
  const chunkPath = path.join(tempDir, `chunk_${chunkIndex}`);
  await fs.promises.writeFile(chunkPath, buffer);

  sendResponse(res, 200, { chunkIndex, bytes: buffer.length });
});

export const completeLocalUpload = asyncHandler(async (req: Request, res: Response) => {
  const { uploadId, totalChunks, filename, folder } = req.body;
  if (!ALLOWED_FOLDERS.has(folder)) {
    throw new AppError('Invalid upload folder', 400, 'INVALID_FOLDER');
  }

  const tempDir = path.join(UPLOADS_ROOT, '_tmp', path.basename(uploadId));
  if (!fs.existsSync(tempDir)) {
    throw new AppError('Upload session not found', 404, 'UPLOAD_SESSION_NOT_FOUND');
  }

  const ext = (path.extname(filename) || '.mp4').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const safeFileName = `${uuidv4()}${ext}`;
  const targetDir = path.join(UPLOADS_ROOT, folder);
  ensureDir(targetDir);
  const targetPath = path.join(targetDir, safeFileName);

  const writeStream = fs.createWriteStream(targetPath);
  try {
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(tempDir, `chunk_${i}`);
      if (!fs.existsSync(chunkPath)) {
        throw new AppError(`Missing upload chunk ${i}`, 400, 'MISSING_CHUNK');
      }
      const chunkBuffer = await fs.promises.readFile(chunkPath);
      await new Promise<void>((resolve, reject) => {
        writeStream.write(chunkBuffer, (err) => (err ? reject(err) : resolve()));
      });
    }
    await new Promise<void>((resolve, reject) => {
      writeStream.end((err?: Error | null) => (err ? reject(err) : resolve()));
    });
  } catch (err) {
    writeStream.destroy();
    if (fs.existsSync(targetPath)) {
      await fs.promises.unlink(targetPath).catch(() => {});
    }
    throw err;
  } finally {
    await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }

  const url = `/api/v1/storage/media/${folder}/${safeFileName}`;
  sendResponse(res, 201, {
    url,
    key: url,
    filename: safeFileName,
  });
});

export const streamLocalMedia = async (req: Request, res: Response) => {
  const folder = String(req.params.folder || '');
  const filename = path.basename(String(req.params.filename || ''));

  if (!ALLOWED_FOLDERS.has(folder) || !filename || filename.includes('..')) {
    return res.status(400).json({ success: false, error: 'Invalid media path' });
  }

  const filePath = path.join(UPLOADS_ROOT, folder, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'Media file not found' });
  }

  const stat = await fs.promises.stat(filePath);
  const fileSize = stat.size;
  const ext = path.extname(filename).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';

  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'self'; object-src 'self' blob: data:");

  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;

    if (isNaN(start) || start < 0 || start >= fileSize || end < start) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    if (req.method === 'HEAD') {
      return res.end();
    }

    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    return stream.pipe(res);
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType,
  });

  if (req.method === 'HEAD') {
    return res.end();
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).end();
    else res.end();
  });
  return stream.pipe(res);
};

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }
  return true;
}

async function assertPublicUrl(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AppError('Unsupported URL protocol', 400, 'INVALID_URL');
  }

  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new AppError('Disallowed host', 400, 'DISALLOWED_HOST');
  }

  const resolved = await dns.promises.lookup(host, { all: true }).catch(() => []);
  if (resolved.length === 0 || resolved.some((r) => isPrivateIp(r.address))) {
    throw new AppError('Disallowed or unresolvable host', 400, 'DISALLOWED_HOST');
  }
}

/** Follows redirects by hand, because a public address may redirect to a private one. */
async function fetchPublicUrl(url: URL, signal: AbortSignal) {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    await assertPublicUrl(current);
    const response = await fetch(current.toString(), { signal, redirect: 'manual' });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return response;
    await response.body?.cancel();
    current = new URL(location, current);
  }
  throw new AppError('Too many redirects', 502, 'UPSTREAM_ERROR');
}

const MAX_PDF_BYTES = 25 * 1024 * 1024;

/** Stops reading as soon as the file is too large, instead of holding all of it in memory. */
async function readPdfBody(response: globalThis.Response) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PDF_BYTES) {
      await reader.cancel();
      throw new AppError('PDF exceeds 25MB limit', 413, 'FILE_TOO_LARGE');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export const proxyPdf = asyncHandler(async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    throw new AppError('Missing url parameter', 400, 'VALIDATION_ERROR');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError('Invalid PDF URL', 400, 'INVALID_URL');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const upstream = await fetchPublicUrl(parsed, controller.signal);
    if (!upstream.ok) {
      throw new AppError(`Failed to load PDF (status ${upstream.status})`, 502, 'UPSTREAM_ERROR');
    }

    const buf = await readPdfBody(upstream);

    const headerType = upstream.headers.get('content-type') || '';
    const startsWithPdf = buf.subarray(0, 5).toString('utf8') === '%PDF-';
    if (!headerType.toLowerCase().includes('pdf') && !startsWithPdf) {
      throw new AppError('Remote resource is not a valid PDF document', 400, 'INVALID_PDF');
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'self'; object-src 'self' blob: data:");
    res.status(200).send(buf);
  } finally {
    clearTimeout(timeout);
  }
});
