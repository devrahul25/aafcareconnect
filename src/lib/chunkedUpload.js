import { apiClient } from "@/api/apiClient";

const CHUNK_SIZE = 384 * 1024; // 384KB raw (~512KB base64 JSON payload)
const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export function isLegacyPlaceholderUrl(url) {
  return Boolean(url && String(url).trim().startsWith("https://s3.amazonaws.com/aafcareconnect/"));
}

export function resolveMediaUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return "";
  if (url.startsWith("/api/") && API_BASE) {
    return `${API_BASE.replace(/\/$/, "")}${url}`;
  }
  return url;
}

export function readVideoDuration(file) {
  return new Promise((resolve) => {
    try {
      const objectUrl = URL.createObjectURL(file);
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.onloadedmetadata = () => {
        const secs = isFinite(vid.duration) && vid.duration > 0 ? Math.round(vid.duration) : undefined;
        URL.revokeObjectURL(objectUrl);
        resolve(secs);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      };
      vid.src = objectUrl;
    } catch {
      resolve(undefined);
    }
  });
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Uploads any file in 384KB chunks to `/api/v1/storage/local/*`.
 * @param {File} file
 * @param {'videos'|'documents'|'certificates'|'logos'|'compliance'} folder
 * @param {(pct: number) => void} [onProgress]
 * @returns {Promise<{ url: string, key: string, filename: string }>}
 */
export async function uploadFileInChunks(file, folder, onProgress) {
  const safeName = (file.name || "file").slice(0, 255);
  const initRes = await apiClient.post("/storage/local/init", {
    filename: safeName,
    contentType: file.type || "application/octet-stream",
    folder,
  });
  const { uploadId } = initRes.data.data;

  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const buf = await file.slice(start, end).arrayBuffer();
    const base64 = arrayBufferToBase64(buf);

    await apiClient.post("/storage/local/chunk", {
      uploadId,
      chunkIndex: i,
      data: base64,
    });
    if (typeof onProgress === "function") {
      onProgress(Math.round(((i + 1) / totalChunks) * 100));
    }
  }

  const completeRes = await apiClient.post("/storage/local/complete", {
    uploadId,
    totalChunks,
    filename: safeName,
    folder,
  });

  return completeRes.data.data;
}
