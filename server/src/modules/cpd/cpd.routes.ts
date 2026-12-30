import { Router } from 'express';
import * as controller from './cpd.controller';
import { requireAuth } from '../auth/auth.middleware';
import { requirePermission } from '../auth/authorization.middleware';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router();

// Public QR/link certificate verification endpoint
router.get('/verify/:code', controller.verifyCertificate);

router.use(requireAuth, tenantContext);

router.get('/', controller.listCertificates);
router.get('/:id', controller.getCertificate);
router.post('/', requirePermission('certificates', 'create'), controller.createCertificate);
router.patch('/:id', requirePermission('certificates', 'update'), controller.updateCertificate);
router.delete('/:id', requirePermission('certificates', 'delete'), controller.deleteCertificate);

export const cpdRoutes = router;
