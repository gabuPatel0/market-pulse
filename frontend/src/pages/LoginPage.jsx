import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, Clock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState(null);

  if (isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorState(null);
    setSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      const isPending = err.status === 403 && /approval/i.test(err.message);
      setErrorState({
        type: isPending ? 'pending' : 'error',
        message: err.message || 'Unable to sign in. Check your credentials and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f8f9fb] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md mp-panel p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-[-0.01em] text-slate-900">
            MarketPulse
          </span>
        </div>

        <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
          Sign in to your workspace
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your work email and password to manage accounts, leads, and intent signals.
        </p>

        {errorState && (
          <div
            role="alert"
            className={`mt-5 flex items-start gap-2.5 rounded-lg border p-3.5 text-sm ${
              errorState.type === 'pending'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-rose-200 bg-rose-50 text-rose-950'
            }`}
          >
            {errorState.type === 'pending' ? (
              <Clock className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div>
              <p className="font-medium">{errorState.message}</p>
              {errorState.type === 'pending' && (
                <p className="mt-0.5 text-xs text-amber-900">
                  An Administrator must approve your registration and assign a role before you can
                  sign in.
                </p>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Work email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="priya@marketpulse.in"
              className="mp-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="mp-input mt-1.5"
            />
          </div>

          <button type="submit" disabled={submitting} className="mp-btn-primary w-full py-2.5">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Need an account?{' '}
          <Link to="/register" className="font-medium text-blue-700 hover:underline">
            Request access
          </Link>
        </p>
      </div>
    </main>
  );
}
