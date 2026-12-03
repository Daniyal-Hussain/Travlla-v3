import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { TravllaLogo } from '../components/TravllaLogo';
import { adminApi } from '../lib/adminApi';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('TourNaure Admin');
  const [email, setEmail] = useState('gbtournature@gmail.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminApi
      .me()
      .then(() => {
        if (active) navigate('/admin', { replace: true });
      })
      .catch(() => {
        adminApi
          .bootstrapStatus()
          .then((res) => {
            if (active) setNeedsSetup(Boolean(res.needsSetup));
          })
          .catch(() => {});
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your admin email and password.');
      return;
    }

    if (needsSetup) {
      if (password.length < 8) {
        setError('Please choose a password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await adminApi.bootstrap({
          name: name.trim() || 'TourNaure Admin',
          email: email.trim(),
          password,
        });
        toast.success('Admin account created and signed in');
      } else {
        await adminApi.login(email.trim(), password);
        toast.success('Signed in to TourNaure Admin Portal');
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f8] text-[#183135] flex flex-col">
      {/* Minimal Header */}
      <header className="w-full border-b border-slate-200 bg-white px-4 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <TravllaLogo variant="light" compact />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#094B53] hover:text-[#F5A623] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Website
        </Link>
      </header>

      {/* Main Centered Login Panel */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          {/* Left Context Column */}
          <div className="lg:col-span-5 bg-[#094B53] text-white p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#7fffe8]">
                <ShieldCheck className="w-4 h-4" />
                Operations Console
              </div>
              <h1 className="mt-4 font-display text-2xl sm:text-3xl font-extrabold leading-tight text-balance">
                TourNaure Admin Portal
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#cce1e3]">
                Manage bookings, tour packages, destinations, customer enquiries, and live Nodemailer SMTP notifications from one workspace.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-2 text-xs text-[#cce1e3]">
              <div className="font-semibold text-white">Administrator Access</div>
              <div className="font-mono text-[12px] break-all">
                Owner Email: gbtournature@gmail.com
              </div>
              <p className="text-[11px] leading-relaxed text-[#cce1e3]/90">
                {needsSetup
                  ? 'First-time setup is active because ADMIN_PASSWORD is not configured yet. Set your initial admin password here or configure ADMIN_PASSWORD in your environment variables.'
                  : 'Sign in with your configured administrator email and ADMIN_PASSWORD environment credential.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEmail('gbtournature@gmail.com');
                  setError('');
                }}
                className="mt-2 inline-flex items-center px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Use Owner Email
              </button>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-2xl font-bold text-[#094B53]">
              {needsSetup ? 'Create Admin Account' : 'Admin Sign In'}
            </h2>
            <p className="mt-1.5 text-sm text-[#526c71]">
              {needsSetup
                ? 'Set up your initial administrator credentials stored securely in MongoDB.'
                : 'Authenticate with your administrator account connected to MongoDB.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {needsSetup && (
                <div>
                  <label htmlFor="admin-name" className="block text-sm font-semibold text-[#094B53] mb-1.5">
                    Admin Name
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[#5d7a7f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="TourNaure Admin"
                      className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2.5 text-sm text-[#183135] focus:outline-none focus:border-[#094B53]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="admin-email" className="block text-sm font-semibold text-[#094B53] mb-1.5">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5d7a7f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="gbtournature@gmail.com"
                    className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2.5 text-sm text-[#183135] focus:outline-none focus:border-[#094B53]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-sm font-semibold text-[#094B53] mb-1.5">
                  {needsSetup ? 'Create Password (min 8 chars)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5d7a7f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Create a strong password' : 'Enter your password'}
                    className="w-full rounded-lg border border-slate-300 pl-10 pr-11 py-2.5 text-sm text-[#183135] focus:outline-none focus:border-[#094B53]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5d7a7f] hover:text-[#094B53] p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label htmlFor="admin-confirm-password" className="block text-sm font-semibold text-[#094B53] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#5d7a7f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm your password"
                      className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2.5 text-sm text-[#183135] focus:outline-none focus:border-[#094B53]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#094B53] hover:bg-[#073b42] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-lg transition-colors cursor-pointer"
              >
                {submitting
                  ? needsSetup
                    ? 'Creating account...'
                    : 'Signing in...'
                  : needsSetup
                    ? 'Create Admin Account & Sign In'
                    : 'Sign In to Admin Portal'}
              </button>
            </form>

            <p className="mt-6 text-xs text-[#5d7a7f]">
              You can change your password and configure your Gmail App Password inside the portal under Account &amp; Email Settings.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
