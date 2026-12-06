import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  User,
} from 'lucide-react';

type AuthMode = 'signin' | 'signup' | 'verify_otp';

export const AuthPage: React.FC<{ initialMode?: 'signin' | 'signup' }> = ({
  initialMode = 'signin',
}) => {
  const {
    user,
    isConfigured,
    signInWithEmail,
    signUpWithEmail,
    verifyEmailOtp,
    resendSignupOtp,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (user) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (authMode === 'signin') {
        const res = await signInWithEmail(email.trim(), password);
        if (res.error) {
          setError(res.error);
          if (res.error.toLowerCase().includes('not confirmed')) {
            setAuthMode('verify_otp');
            setNotice('Your email is not confirmed yet. Enter the OTP sent to your email.');
          }
        } else {
          navigate(fromPath, { replace: true });
        }
      } else if (authMode === 'signup') {
        const res = await signUpWithEmail(email.trim(), password, fullName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setAuthMode('verify_otp');
          setNotice(
            `We sent a confirmation OTP to ${email.trim()}. Enter the code below to activate your account.`
          );
        } else {
          navigate(fromPath, { replace: true });
        }
      } else {
        const res = await verifyEmailOtp(email.trim(), otpCode);
        if (res.error) {
          setError(res.error);
        } else {
          navigate(fromPath, { replace: true });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim() || resending) return;
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const res = await resendSignupOtp(email.trim());
      if (res.error) setError(res.error);
      else setNotice(`A new confirmation OTP has been sent to ${email.trim()}.`);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 pt-20 pb-12 overflow-hidden bg-white text-[#0F172A]">
      {/* Full-bleed Login Background Image (no dark shade) */}
      <img
        src="/images/login-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-md border border-white/80 shadow-2xl shadow-slate-950/15 p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-3xl text-[#0F172A]">
            {authMode === 'signin'
              ? 'Sign in to Otter'
              : authMode === 'signup'
              ? 'Create your account'
              : 'Confirm your email OTP'}
          </h1>
          <p className="text-sm text-[#64748B]">
            {authMode === 'verify_otp'
              ? 'Enter the verification code sent to your email address.'
              : 'Use your email and password to sign in or register.'}
          </p>
        </div>

        {!isConfigured && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Supabase keys needed</p>
              <p className="mt-0.5">
                Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
                <code>frontend/.env</code>.
              </p>
            </div>
          </div>
        )}

        {/* Sign In / Sign Up Switcher */}
        {authMode !== 'verify_otp' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 rounded-xl transition-colors cursor-pointer ${
                authMode === 'signin'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 rounded-xl transition-colors cursor-pointer ${
                authMode === 'signup'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {authMode === 'signup' && (
            <div className="relative">
              <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0284C7] focus:outline-none text-sm text-[#0F172A]"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0284C7] focus:outline-none text-sm text-[#0F172A]"
            />
          </div>

          {authMode !== 'verify_otp' && (
            <div className="relative">
              <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 characters)"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0284C7] focus:outline-none text-sm text-[#0F172A]"
              />
            </div>
          )}

          {authMode === 'verify_otp' && (
            <div className="space-y-2">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter email confirmation OTP (e.g. 123456)"
                  autoFocus
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#0284C7] focus:outline-none text-sm tracking-widest text-[#0F172A]"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending || !email.trim()}
                  className="inline-flex items-center gap-1.5 text-[#0284C7] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} />
                  <span>{resending ? 'Resending...' : 'Resend confirmation OTP'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!isConfigured || submitting}
            className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-[#0284C7] text-white text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Please wait...</span>
              </>
            ) : authMode === 'verify_otp' ? (
              <>
                <span>Verify Email & Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>{authMode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[#475569]">
          {authMode !== 'verify_otp' ? (
            <button
              type="button"
              onClick={() => {
                setAuthMode('verify_otp');
                setError(null);
                setNotice(null);
              }}
              className="hover:text-[#0284C7] underline cursor-pointer"
            >
              Confirm email with OTP
            </button>
          ) : (
            <span />
          )}
          <Link to="/" className="hover:text-[#0284C7] underline">
            Back to Trip Planner
          </Link>
        </div>
      </div>
    </div>
  );
};
