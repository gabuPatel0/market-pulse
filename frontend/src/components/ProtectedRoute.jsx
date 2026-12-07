import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="min-h-screen bg-[#f8f9fb] flex items-center justify-center p-6"
        aria-hidden="true"
      >
        <div className="w-full max-w-sm space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
          <div className="h-24 w-full rounded-[10px] bg-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg py-16 px-4">
        <div className="mp-panel p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-base font-semibold text-slate-900">Access restricted</h1>
              <p className="mt-1 text-sm text-slate-600">
                Your role ({user.role || 'Unassigned'}) does not have permission to view this page.
              </p>
              <Link to="/" className="mp-btn-secondary mt-4">
                Return to workspace
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
