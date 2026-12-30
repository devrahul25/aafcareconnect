import { NextFunction, Request, Response } from 'express';
import { prisma } from '../../config/database';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { isAdminRoleName } from './permission.service';

export const SUPER_ADMIN_ROLE = 'super_admin';

/** Only the exact role name grants super admin access. An email address never does. */
export const isSuperAdmin = (req: Request): boolean =>
  Boolean((req as any).user?.user_roles?.some((ur: any) => ur?.role?.name === SUPER_ADMIN_ROLE));

/** The organisation a request is about: a super admin may name another one, everyone else gets their own. */
export const targetOrganizationId = (req: Request): string =>
  (isSuperAdmin(req) && ((req.query.organization_id as string) || req.body?.organization_id)) || (req as any).organizationId;

/** Deliberately broader than the check above, so look-alikes such as "Super Admin" are reserved too. */
export const isReservedRoleName = (name: unknown): boolean =>
  typeof name === 'string' && name.trim().toLowerCase().replace(/[\s_-]+/g, '_') === SUPER_ADMIN_ROLE;

const deny = (res: Response, status: number, error: string) =>
  res.status(status).json({ success: false, error, code: status === 403 ? 'AUTH_FORBIDDEN' : undefined });

const hasReservedRole = (user: { user_roles: { role: { name: string } }[] }) =>
  user.user_roles.some((ur) => isReservedRoleName(ur.role.name));

const hasAdminRole = (user: { user_roles?: { role?: { name?: string } }[] } | undefined) =>
  Boolean(user?.user_roles?.some((ur) => isAdminRoleName(ur?.role?.name)));

const targetSelect = {
  organization_id: true,
  user_roles: { select: { role: { select: { name: true } } } },
} as const;

/**
 * `router.param` handler for user ids: other admins only reach users in their own
 * organization, and cannot change a super admin. Register it after `requireAuth`.
 */
export const guardTargetUser = async (req: Request, res: Response, next: NextFunction, userId: string) => {
  try {
    if (isSuperAdmin(req)) return next();
    const target = await prisma.user.findUnique({ where: { id: userId }, select: targetSelect });
    if (!target || target.organization_id !== (req as any).user?.organization_id) {
      return deny(res, 404, 'User not found');
    }
    if (req.method !== 'GET' && hasReservedRole(target)) {
      return deny(res, 403, 'Only a super admin can change a super admin account.');
    }
    if (req.method !== 'GET' && hasAdminRole(target) && !hasAdminRole((req as any).user)) {
      return deny(res, 403, 'Only an administrator can change an administrator account.');
    }
    next();
  } catch (error) {
    next(error);
  }
};

/** Checks the `role_id` being given to a user. Register it after `requireAuth`. */
export const guardRoleAssignment = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const roleId = req.body?.role_id;
  if (isSuperAdmin(req) || !roleId) return next();
  if (typeof roleId !== 'string') return deny(res, 400, 'role_id must be a string');

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    select: { name: true, organization_id: true },
  });
  if (role && isReservedRoleName(role.name)) {
    return deny(res, 403, 'You cannot assign the Super Admin role.');
  }
  if (!role || role.organization_id !== (req as any).user?.organization_id) {
    return deny(res, 404, 'Role not found');
  }
  if (isAdminRoleName(role.name) && !hasAdminRole((req as any).user)) {
    return deny(res, 403, 'Only an administrator can give someone an administrator role.');
  }
  next();
});

/** An invite resets the password of an existing account, so it must not reach protected ones. */
export const guardInvitedEmail = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const email = req.body?.email;
  if (isSuperAdmin(req) || !email) return next();
  if (typeof email !== 'string') return deny(res, 400, 'email must be a string');

  // Firebase ignores case in emails, so compare the same way
  const matches = await prisma.user.findMany({
    where: { email: { equals: email.trim(), mode: 'insensitive' } },
    select: targetSelect,
  });
  const ownId = (req as any).user?.organization_id;
  const callerIsAdmin = hasAdminRole((req as any).user);
  if (
    matches.some(
      (user) =>
        user.organization_id !== ownId || hasReservedRole(user) || (hasAdminRole(user) && !callerIsAdmin)
    )
  ) {
    return deny(res, 403, 'This email address cannot be invited.');
  }
  next();
});

/** Stops other admins creating, copying, renaming, editing or deleting a super admin role. */
export const guardReservedRole = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  if (isSuperAdmin(req)) return next();
  if (isReservedRoleName(req.body?.name)) {
    return deny(res, 403, 'The Super Admin role name is reserved.');
  }
  if (req.params.id) {
    const role = await prisma.role.findUnique({ where: { id: req.params.id as string }, select: { name: true } });
    if (role && isReservedRoleName(role.name)) {
      return deny(res, 403, 'Only a super admin can manage the Super Admin role.');
    }
  }
  next();
});
