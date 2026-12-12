import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  role?: 'system_admin' | 'hr' | 'candidate';
}

const roleDashboard: Record<string, string> = {
  system_admin: '/system-admin',
  hr: '/hr',
  candidate: '/dashboard',
};

export default function ProtectedRoute({ children, role }: Props) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={roleDashboard[user.role] || '/'} replace />;
  }

  return <>{children}</>;
}
