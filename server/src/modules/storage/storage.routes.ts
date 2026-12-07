import { Router } from 'express';
import * as controller from './storage.controller';
import * as validator from './storage.validator';
import { validate } from '../../middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import { requirePermission } from '../auth/authorization.middleware';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router();

// Public media streaming route (HTML <video> / <iframe> / <img> cannot send custom Authorization headers)
router.get('/media/:folder/:filename', controller.streamLocalMedia);
router.head('/media/:folder/:filename', controller.streamLocalMedia);
router.get('/proxy-pdf', controller.proxyPdf);

// Apply auth & tenant middlewares to all upload endpoints
router.use(requireAuth, tenantContext);

// Endpoint to generate pre-signed upload URL for direct S3 upload
router.post(
  '/upload-url',
  requirePermission('storage', 'upload'),
  validate(validator.getUploadUrlSchema),
  controller.getUploadUrl,
);

// Enforces max size constraints, mostly for documents
router.post(
  '/upload-post-policy',
  requirePermission('storage', 'upload'),
  validate(validator.getPostPolicySchema),
  controller.getPostPolicy,
);

// --- MULTIPART UPLOAD FOR LARGE VIDEOS ---

router.post(
  '/multipart/init',
  requirePermission('storage', 'upload'),
  validate(validator.initMultipartSchema),
  controller.initMultipart,
);

router.post(
  '/multipart/sign',
  requirePermission('storage', 'upload'),
  validate(validator.signPartSchema),
  controller.signPart,
);

router.post(
  '/multipart/complete',
  requirePermission('storage', 'upload'),
  validate(validator.completeMultipartSchema),
  controller.completeMultipart,
);

// --- CHUNKED SERVER UPLOAD FOR VIDEOS / MEDIA ---

router.post(
  '/local/init',
  requirePermission('storage', 'upload'),
  validate(validator.initLocalUploadSchema),
  controller.initLocalUpload,
);

router.post(
  '/local/chunk',
  requirePermission('storage', 'upload'),
  validate(validator.uploadLocalChunkSchema),
  controller.uploadLocalChunk,
);

router.post(
  '/local/complete',
  requirePermission('storage', 'upload'),
  validate(validator.completeLocalUploadSchema),
  controller.completeLocalUpload,
);

export const storageRoutes = router;
