import { prisma } from '../../config/database';
import { memoryCache } from '../../shared/providers/cache/memory.cache.service';
import { ICacheProvider } from '../../shared/providers/cache/cache.provider.interface';

const ADMIN_ROLE_NAMES = new Set([
  'super_admin',
  'org_admin',
  'admin',
  'super admin',
  'organisation admin',
  'organization admin',
]);

export function isAdminRoleName(name?: string | null): boolean {
  if (!name) return false;
  return ADMIN_ROLE_NAMES.has(name.trim().toLowerCase());
}

export class PermissionService {
  private cache: ICacheProvider;
  private readonly CACHE_TTL = 300; // 5 minutes

  constructor(cacheProvider: ICacheProvider = memoryCache) {
    this.cache = cacheProvider;
  }

  private getCacheKey(userId: string): string {
    return `user_permissions:${userId}`;
  }

  /**
   * Resolve all permissions for a user (direct and via roles).
   */
  async getPermissions(userId: string): Promise<Set<string>> {
    const cacheKey = this.getCacheKey(userId);
    
    const cachedPermissions = await this.cache.get<string[]>(cacheKey);
    if (cachedPermissions) {
      return new Set(cachedPermissions);
    }

    // Cache miss, compute from DB
    const permissions = new Set<string>();

    // 1. Direct user permissions
    const userPerms = await prisma.userPermission.findMany({
      where: { user_id: userId },
      include: { permission: true }
    });
    for (const up of userPerms) {
      permissions.add(`${up.permission.resource}:${up.permission.action}`);
    }

    // 2. Role-based permissions
    const userRoles = await prisma.userRole.findMany({
      where: { user_id: userId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true }
            }
          }
        }
      }
    });

    for (const ur of userRoles) {
      if (isAdminRoleName(ur.role?.name)) {
        permissions.add('admin:manage');
      }
      for (const rp of ur.role.permissions) {
        permissions.add(`${rp.permission.resource}:${rp.permission.action}`);
      }
    }

    // Cache as array since Set doesn't serialize gracefully in all cache layers
    await this.cache.set(cacheKey, Array.from(permissions), this.CACHE_TTL);

    return permissions;
  }

  /**
   * Match a requested `resource:action` against a permission Set.
   * Mirrors the frontend AuthContext matching rules:
   * - `admin:manage` grants full access
   * - `<resource>:manage` grants any action on `<resource>`
   * - Supports fuzzy matching for UI-seeded human-readable permissions (e.g. `Course Assignment:View Courses`)
   */
  matchesPermission(permissions: Set<string>, resource: string, action: string): boolean {
    if (permissions.has('admin:manage')) return true;

    const targetResource = (resource || '').trim().toLowerCase();
    const targetAction = (action || '').trim().toLowerCase();

    if (permissions.has(`${targetResource}:${targetAction}`)) return true;
    if (permissions.has(`${targetResource}:manage`)) return true;

    for (const p of permissions) {
      if (typeof p !== 'string') continue;
      const idx = p.indexOf(':');
      if (idx === -1) continue;

      const pRes = p.slice(0, idx).trim().toLowerCase();
      const pAct = p.slice(idx + 1).trim().toLowerCase();

      if (pRes === 'admin' && pAct === 'manage') return true;
      if (pRes === targetResource && (pAct === targetAction || pAct === 'manage')) return true;

      const isResourceMatch =
        pRes.includes(targetResource) ||
        (targetResource === 'users' && pRes.includes('staff')) ||
        (targetResource === 'staff' && pRes.includes('users')) ||
        (targetResource === 'learners' && pRes.includes('users')) ||
        (targetResource === 'courses' && pRes.includes('course')) ||
        ((targetResource === 'roles' || targetResource === 'organization') && pRes.includes('administration'));

      if (!isResourceMatch) continue;

      if (targetAction === 'read' && (pAct.includes('view') || pAct.includes('read'))) return true;
      if (targetAction === 'create' && (pAct.includes('create') || pAct.includes('add') || pAct.includes('assign'))) return true;
      if (targetAction === 'update' && (pAct.includes('update') || pAct.includes('edit') || pAct.includes('modify'))) return true;
      if (targetAction === 'delete' && (pAct.includes('delete') || pAct.includes('remove') || pAct.includes('trash'))) return true;
      if (
        targetAction === 'manage' &&
        (pAct.includes('edit') ||
          pAct.includes('update') ||
          pAct.includes('create') ||
          pAct.includes('manage') ||
          pAct.includes('assign') ||
          pAct.includes('delete'))
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check if a user has a specific permission.
   * `admin:manage` automatically grants access to everything.
   */
  async hasPermission(userId: string, resource: string, action: string): Promise<boolean> {
    const permissions = await this.getPermissions(userId);
    return this.matchesPermission(permissions, resource, action);
  }

  /**
   * Invalidate the permission cache for a user.
   */
  async invalidatePermissions(userId: string): Promise<void> {
    await this.cache.delete(this.getCacheKey(userId));
  }

  /**
   * Invalidate the permission cache for all users holding a specific role.
   */
  async invalidatePermissionsForRole(roleId: string): Promise<void> {
    const assignments = await prisma.userRole.findMany({
      where: { role_id: roleId },
      select: { user_id: true },
    });
    await Promise.all(assignments.map((a) => this.invalidatePermissions(a.user_id)));
  }
}

export const permissionService = new PermissionService();
