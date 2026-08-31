/**
 * Login.jsx  — screen A (wf_login.png)
 * A centred card with email, password and one primary button. Nothing else.
 */
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/States';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      // The router sends the user to the right home screen for their role.
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-100 px-4">
      <div className="w-full max-w-sm">
        <div className="card px-8 py-9">
          <h1 className="text-center text-lg font-bold tracking-tight text-ink-900">SprintLens</h1>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-3 py-2 text-sm text-risk-high">
                {error}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting && <Spinner className="h-4 w-4 text-white" />}
              {submitting ? 'Signing in…' : 'Log In'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-ink-400">Forgot password?</p>
      </div>
    </div>
  );
}
