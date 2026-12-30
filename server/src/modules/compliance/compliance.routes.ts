import { Router } from 'express';
import * as controller from './compliance.controller';
import * as validator from './compliance.validator';
import { validate } from '../../middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import { requirePermission, requireStaff } from '../auth/authorization.middleware';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router();

// Apply middlewares
router.use(requireAuth, tenantContext);

// Records can hold allegations and children's names: learners only ever see their own (see the
// controller), and everything about the whole organisation needs a staff role as well as permission.
const readAll = [requireStaff, requirePermission('compliance', 'read')];
const change = [requireStaff, requirePermission('compliance', 'update')];

// Real-Time Compliance Intelligence endpoints
router.get('/summary', readAll, controller.getSummary);
router.get('/staff-matrix', readAll, controller.getStaffMatrix);
router.get('/expiring-certs', readAll, controller.getExpiringCerts);
router.get('/mandatory-training', readAll, controller.getMandatoryTraining);
router.get('/alerts', readAll, controller.getAlerts);

// Real-Time Compliance Actions
router.post('/remind', change, controller.sendReminder);
router.post('/renew', change, controller.renewCertificate);
router.post('/assign', change, controller.assignTraining);

// Standard Compliance Records
router.get('/', controller.listRecords);
router.get('/stats', readAll, controller.getStats);
router.get('/:id', controller.getRecord);
router.post('/', requireStaff, requirePermission('compliance', 'create'), validate(validator.createComplianceSchema), controller.createRecord);
router.patch('/:id', change, validate(validator.updateComplianceSchema), controller.updateRecord);
router.delete('/:id', requireStaff, requirePermission('compliance', 'delete'), controller.deleteRecord);

export const complianceRoutes = router;
