import React, { useEffect } from 'react';
import { AdminAuthProvider, useAdminAuth } from '../context/AdminAuthContext';
import { ProjectVideosProvider } from '../context/ProjectVideosContext';

const AdminLoginPage = React.lazy(() =>
  import('../pages/AdminLoginPage').then(m => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = React.lazy(() =>
  import('../pages/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage }))
);

interface AdminRouteShellProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onSyncPath: (path: string) => void;
}

const AdminLoadingFallback: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 space-y-3" role="status" aria-label="Loading admin">
    <div className="w-9 h-9 rounded-full border-3 border-[#0D9488]/20 border-t-[#0D9488] animate-spin" />
    <span className="text-xs text-[#64748B] font-medium">অ্যাডমিন প্যানেল লোড হচ্ছে...</span>
  </div>
);

const AdminRouteController: React.FC<AdminRouteShellProps> = ({
  currentPath,
  onNavigate,
  onSyncPath
}) => {
  const { isAuthenticated, isLoading: isAdminAuthLoading } = useAdminAuth();

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminAuthLoading) return;

    const cleanAdminPath = currentPath.replace(/\/+$/, '') || '/';
    if (!isAuthenticated) {
      if (cleanAdminPath !== '/admin/login') {
        window.history.replaceState(null, '', '/admin/login');
        onSyncPath('/admin/login');
      }
    } else if (
      cleanAdminPath === '/login' ||
      cleanAdminPath === '/admin' ||
      cleanAdminPath === '/admin/login'
    ) {
      window.history.replaceState(null, '', '/admin/dashboard');
      onSyncPath('/admin/dashboard');
    }
  }, [currentPath, isAdminAuthLoading, isAuthenticated, onSyncPath]);

  if (isAdminAuthLoading) {
    return <AdminLoadingFallback />;
  }

  const cleanAdminPath = currentPath.replace(/\/+$/, '');
  if (cleanAdminPath === '/admin/login' || cleanAdminPath === '/login' || !isAuthenticated) {
    return (
      <React.Suspense fallback={<AdminLoadingFallback />}>
        <AdminLoginPage
          onLoginSuccess={() => onNavigate('/admin/dashboard')}
          onNavigateHome={() => onNavigate('/')}
        />
      </React.Suspense>
    );
  }

  return (
    <ProjectVideosProvider>
      <React.Suspense fallback={<AdminLoadingFallback />}>
        <AdminDashboardPage onNavigateHome={() => onNavigate('/')} />
      </React.Suspense>
    </ProjectVideosProvider>
  );
};

export const AdminRouteShell: React.FC<AdminRouteShellProps> = (props) => {
  return (
    <AdminAuthProvider>
      <AdminRouteController {...props} />
    </AdminAuthProvider>
  );
};

export default AdminRouteShell;
