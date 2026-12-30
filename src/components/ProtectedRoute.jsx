import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth, ROLE_LEVEL } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { Forbidden } from '@/components/PermissionRoute';

const DefaultFallback = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

/**
 * Custom roles have no level of their own: they count as organisation admins if
 * they hold admin:manage, otherwise as the lowest level.
 */
function getUserLevel(user, hasPermission) {
  return ROLE_LEVEL[user?.role] || (hasPermission('admin', 'manage') ? ROLE_LEVEL.org_admin : 1);
}

export default function ProtectedRoute({ children, requiredLevel, fallback = <DefaultFallback />, unauthenticatedElement }) {
  const { user, hasPermission, isAuthenticated, isLoadingAuth, authChecked, authError, checkUserAuth } = useAuth();

  useEffect(() => {
    if (!authChecked && !isLoadingAuth) {
      checkUserAuth();
    }
  }, [authChecked, isLoadingAuth, checkUserAuth]);

  if (isLoadingAuth || !authChecked) {
    return fallback;
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    return unauthenticatedElement;
  }

  if (!isAuthenticated) {
    return unauthenticatedElement;
  }

  if (requiredLevel && getUserLevel(user, hasPermission) < requiredLevel) {
    return <Forbidden />;
  }

  return children ? children : <Outlet />;
}
