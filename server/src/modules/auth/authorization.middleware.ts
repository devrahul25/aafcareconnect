import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth.middleware';
import { authorizationService } from './authorization.service';
import { isSuperAdmin } from './super-admin.guard';

/**
 * Middleware factory to enforce a specific permission.
 * MUST be registered after `requireAuth`.
 */
export const requirePermission = (resource: string, action: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const isAllowed = await authorizationService.can(req as unknown as AuthenticatedRequest, resource, action);
      
      if (!isAllowed) {
        const authReq = req as any;
        console.error(`Authorization Failed. User ID: ${authReq.user?.id}, Required: ${resource}:${action}, Has: ${Array.from(authReq.permissions || [])}`);
        return res.status(403).json({ 
          success: false, 
          error: `Forbidden: Insufficient permissions for ${resource}:${action}`,
          code: 'AUTH_FORBIDDEN'
        });
      }

      next();
    } catch (error) {
      console.error('Authorization Middleware Error:', error);
      return res.status(500).json({ success: false, error: 'Internal Server Error during authorization' });
    }
  };
};

const forbid = (res: Response) =>
  res.status(403).json({
    success: false,
    error: 'Forbidden: You do not have access to this resource',
    code: 'AUTH_FORBIDDEN',
  });

/**
 * Allow platform super admins only.
 * MUST be registered after `requireAuth`.
 */
export const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!isSuperAdmin(req)) return forbid(res);
  next();
};

/**
 * Allow super admins, or users whose own organization is the one in `req.params[param]`.
 * `aliases` are values the handler itself resolves to the user's own organization.
 * MUST be registered after `requireAuth`.
 */
export const requireOwnOrganization = (param: string, aliases: string[] = []) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const requested = req.params[param] as string;
    const ownId = (req as any).user?.organization_id;
    if (!isSuperAdmin(req) && !aliases.includes(requested) && requested !== ownId) return forbid(res);
    next();
  };
};

const LEARNER_ROLES = new Set(['learner', 'foster_carer', 'carer', 'user']);

/** True for a learner's role. Every other role, including an organisation's own, counts as staff. */
export const isLearnerRole = (name?: string | null): boolean =>
  LEARNER_ROLES.has(String(name || 'user').trim().toLowerCase().replace(/[\s-]+/g, '_'));

/** True when the user holds no role beyond a learner's. Users without any role count as learners. */
export const isLearnerOnly = (req: Request): boolean => {
  const roles: any[] = (req as any).user?.user_roles || [];
  return roles.every((ur) => isLearnerRole(ur?.role?.name));
};

/** Refuse learners. MUST be registered after `requireAuth`. */
export const requireStaff = (req: Request, res: Response, next: NextFunction) => {
  if (isLearnerOnly(req)) return forbid(res);
  next();
};

/**
 * Drop body fields that only super admins may change.
 * MUST be registered after `requireAuth`.
 */
export const superAdminOnlyFields = (...fields: string[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!isSuperAdmin(req) && req.body) {
      for (const field of fields) delete req.body[field];
    }
    next();
  };
};
