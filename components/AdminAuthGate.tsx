'use client';

import { useState, type FormEvent } from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { getFirebaseClient, type PublicFirebaseConfig } from '@/lib/firebase';

interface AdminAuthGateProps {
  firebaseConfig: PublicFirebaseConfig | null;
  onAuthenticated: (token: string, email: string, uid: string) => void;
}

function getFriendlyAuthError(code: string, projectId: string): string {
  switch (code) {
    case 'auth/operation-not-allowed':
      return `Email/Password sign-in is disabled in Firebase Console (${projectId}). Go to Authentication -> Sign-in method and enable Email/Password.`;
    case 'auth/user-not-found':
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return `Invalid email or password. Make sure your admin user is created in Firebase Console (${projectId}) under Authentication -> Users.`;
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error contacting Firebase Authentication. Check your connection and try again.';
    default:
      return 'Could not sign in with Firebase Authentication. Check your credentials and project settings.';
  }
}

export function AdminAuthGate({ firebaseConfig, onAuthenticated }: AdminAuthGateProps) {
  const [email, setEmail] = useState('ggg@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const projectId = firebaseConfig?.projectId ?? 'not-configured';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid admin email address.');
      return;
    }
    if (password.length < 6) {
      setError('Enter your admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const fb = getFirebaseClient(firebaseConfig);
      if (!fb) {
        setError('Firebase configuration is missing. Check google-services.json.');
        return;
      }

      const credential = await signInWithEmailAndPassword(fb.auth, trimmedEmail, password);
      const idToken = await credential.user.getIdToken();
      onAuthenticated(idToken, credential.user.email || trimmedEmail, credential.user.uid);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setError(getFriendlyAuthError(code, projectId));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-5 py-14 sm:py-20">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Lock className="h-5 w-5" />
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900">
          Admin sign in
        </h1>

        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Sign in with your Firebase Auth account for project{' '}
          <span className="font-mono font-medium text-slate-900">{projectId}</span> to manage
          APK uploads, banners, and hero slides.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-medium text-slate-700">
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ggg@gmail.com"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:text-slate-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-800"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-xs leading-relaxed text-slate-500">
          <p className="font-medium text-slate-700">First-time Firebase Console setup</p>
          <p className="mt-1">
            Enable <span className="font-medium text-slate-700">Email/Password</span> under
            Authentication &rarr; Sign-in method, then add your admin user under Authentication
            &rarr; Users in project <span className="font-mono text-slate-700">{projectId}</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
