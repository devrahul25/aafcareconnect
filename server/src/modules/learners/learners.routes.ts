import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { AuthenticatedRequest } from '../auth/auth.middleware';
import { authorizationService } from '../auth/authorization.service';
import { LearnersController } from './learners.controller';

const router = Router();

// Creating learners needs permission to add learners, or to add users in general
const requireCreateLearner = async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as unknown as AuthenticatedRequest;
  if (
    (await authorizationService.can(authReq, 'learners', 'create')) ||
    (await authorizationService.can(authReq, 'users', 'create'))
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    error: 'Forbidden: Insufficient permissions for learners:create',
    code: 'AUTH_FORBIDDEN',
  });
};

router.post('/', requireAuth, requireCreateLearner, LearnersController.createLearner);

export default router;
