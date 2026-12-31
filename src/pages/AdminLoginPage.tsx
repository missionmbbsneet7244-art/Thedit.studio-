import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useStudio } from '../context/StudioContext.tsx';
import { apiRequest } from '../lib/api.ts';

export const AdminLoginPage: React.FC = () => {
  const { settings, adminToken, checkAdminAuthStatus, setAdminSession } = useStudio();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `Admin Login — ${settings?.brandName || 'THEDIT.STUDIO'}`;
  }, [settings?.brandName]);

  useEffect(() => {
    let active = true;
    checkAdminAuthStatus(adminToken)
      .then((status) => {
        if (!active) return;
        if (status.authenticated) {
          navigate('/admin', { replace: true });
          return;
        }
        setSetupRequired(status.setupRequired);
      })
      .catch(() => {
        if (active) setError('Unable to reach authentication server.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, checkAdminAuthStatus, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (setupRequired && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = setupRequired ? '/api/admin/setup' : '/api/admin/login';
      const result = await apiRequest<{ token: string; username: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setAdminSession(result.token, result.username);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[#050505] px-6 py-10 text-[#F5F5F5]">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs text-zinc-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to {settings?.brandName || 'THEDIT.STUDIO'}</span>
        </Link>
      </div>

      <div className="mx-auto w-full max-w-md border border-zinc-900 bg-[#0A0A0C] p-8 md:p-10">
        <div className="flex items-center gap-3 text-zinc-400">
          <Lock className="h-4 w-4" strokeWidth={1.6} />
          <span className="text-xs tracking-[0.08em]">
            {setupRequired ? 'First-Run Studio Setup' : 'Studio Owner Access'}
          </span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-medium tracking-tight text-[#F5F5F5]">
          {setupRequired ? 'Configure Admin Account' : 'Admin Login'}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          {setupRequired
            ? 'No studio owner credentials exist yet. Create your private login below to lock and manage THEDIT.STUDIO.'
            : 'Restricted to the studio owner. Visitor accounts and public signups are disabled.'}
        </p>

        {checking ? (
          <div className="mt-8 space-y-4 animate-pulse">
            <div className="h-11 bg-zinc-900" />
            <div className="h-11 bg-zinc-900" />
            <div className="h-11 bg-zinc-800" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="admin-username" className="block text-xs text-zinc-400">
                Email or Username
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="owner@thedit.studio"
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-4 py-3 text-sm text-[#F5F5F5] placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs text-zinc-400">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={setupRequired ? 8 : 1}
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter studio password'}
                className="mt-2 w-full border border-zinc-800 bg-[#050505] px-4 py-3 text-sm text-[#F5F5F5] placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
              />
            </div>

            {setupRequired && (
              <div>
                <label htmlFor="admin-password-confirm" className="block text-xs text-zinc-400">
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-2 w-full border border-zinc-800 bg-[#050505] px-4 py-3 text-sm text-[#F5F5F5] placeholder-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <p className="border border-zinc-700 bg-zinc-900/70 px-4 py-3 text-xs text-zinc-200" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full border border-white bg-white py-3 text-sm font-medium text-[#050505] transition-colors hover:bg-zinc-200 disabled:opacity-60"
            >
              {submitting
                ? 'Verifying...'
                : setupRequired
                ? 'Create Owner Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>
        )}
      </div>

      <p className="text-center text-xs text-zinc-600">
        {settings?.footerCopyright || '© 2026 THEDIT.STUDIO. All Rights Reserved.'}
      </p>
    </main>
  );
};
