import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [registeredUser, setRegisteredUser] = useState(null);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const created = await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setRegisteredUser(created);
    } catch (err) {
      setError(err.errors?.[0] || err.message || 'Unable to submit registration.');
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

        {registeredUser ? (
          <div>
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircle2
                className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h1 className="text-base font-semibold text-emerald-950">Registration submitted</h1>
                <p className="mt-1 text-sm text-emerald-900">
                  Your account for <span className="font-medium">{registeredUser.email}</span> is{' '}
                  <span className="font-medium">pending</span>. An Administrator must approve your
                  request and assign a role before sign-in is enabled.
                </p>
              </div>
            </div>

            <Link to="/login" className="mp-btn-primary mt-6 w-full py-2.5">
              Go to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
              Request workspace access
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              New accounts require Administrator approval and role assignment.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-950"
              >
                <AlertCircle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Asha Rao"
                  className="mp-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                  Work email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="asha@company.in"
                  className="mp-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mp-input mt-1.5"
                />
              </div>

              <button type="submit" disabled={submitting} className="mp-btn-primary w-full py-2.5">
                {submitting ? 'Submitting…' : 'Submit registration'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              Already approved?{' '}
              <Link to="/login" className="font-medium text-blue-700 hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
