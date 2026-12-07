import { z } from 'zod';

export const getUploadUrlSchema = z.object({
  body: z.object({
    filename: z.string().min(1).max(255),
    contentType: z.string().min(1),
    folder: z.enum(['videos', 'documents', 'certificates', 'logos', 'compliance']),
  }),
});

export const getPostPolicySchema = z.object({
  body: z.object({
    filename: z.string().min(1).max(255),
    contentType: z.string().min(1),
    folder: z.enum(['documents', 'certificates', 'logos', 'compliance']),
    maxSize: z.number().int().positive().optional(),
  }),
});

export const initMultipartSchema = z.object({
  body: z.object({
    filename: z.string().min(1).max(255),
    contentType: z.string().min(1),
  }),
});

export const signPartSchema = z.object({
  body: z.object({
    key: z.string().min(1),
    uploadId: z.string().min(1),
    partNumber: z.number().int().positive(),
  }),
});

export const completeMultipartSchema = z.object({
  body: z.object({
    key: z.string().min(1),
    uploadId: z.string().min(1),
    parts: z.array(z.object({
      ETag: z.string().min(1),
      PartNumber: z.number().int().positive(),
    })).min(1),
  }),
});

export const initLocalUploadSchema = z.object({
  body: z.object({
    filename: z.string().min(1).max(255),
    contentType: z.string().optional().default('video/mp4'),
    folder: z.enum(['videos', 'documents', 'certificates', 'logos', 'compliance']).default('videos'),
  }),
});

export const uploadLocalChunkSchema = z.object({
  body: z.object({
    uploadId: z.string().uuid(),
    chunkIndex: z.number().int().min(0),
    data: z.string().min(1), // base64 chunk
  }),
});

export const completeLocalUploadSchema = z.object({
  body: z.object({
    uploadId: z.string().uuid(),
    totalChunks: z.number().int().positive(),
    filename: z.string().min(1).max(255),
    folder: z.enum(['videos', 'documents', 'certificates', 'logos', 'compliance']).default('videos'),
  }),
});
