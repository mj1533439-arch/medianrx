import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot';

function mapFirebaseAuthError(err: unknown): { message: string; needsProviderEnable: boolean } {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : 'Authentication failed.';

  if (code === 'auth/operation-not-allowed') {
    return {
      message:
        'Email/Password sign-in is not enabled yet in your Firebase project. Enable it in Firebase Console under Authentication > Sign-in method > Email/Password, or use Google Sign-In below.',
      needsProviderEnable: true,
    };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return { message: 'Invalid email or password. Please check your credentials and try again.', needsProviderEnable: false };
  }
  if (code === 'auth/email-already-in-use') {
    return { message: 'An account with this email already exists. Try signing in instead.', needsProviderEnable: false };
  }
  if (code === 'auth/weak-password') {
    return { message: 'Password must be at least 6 characters long.', needsProviderEnable: false };
  }
  if (code === 'auth/invalid-email') {
    return { message: 'Please enter a valid email address.', needsProviderEnable: false };
  }
  if (code === 'auth/too-many-requests') {
    return { message: 'Too many attempts. Please wait a moment before trying again.', needsProviderEnable: false };
  }
  if (code === 'auth/popup-closed-by-user') {
    return { message: 'Google sign-in popup was closed before completing.', needsProviderEnable: false };
  }
  return { message: msg, needsProviderEnable: false };
}

export function AuthScreen() {
  const {
    firebaseUser,
    signInEmail,
    signUpEmail,
    signInGoogle,
    sendPasswordReset,
    resendVerification,
    refreshVerification,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showProviderHelp, setShowProviderHelp] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isPendingVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  const resetFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowProviderHelp(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signInEmail(email, password);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHelp(mapped.needsProviderEnable);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    if (!name.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Email address is required.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await signUpEmail(name, email, password);
      if (res.needsVerification) {
        setSuccessMsg('Verification link sent to your email address. Verify your inbox to activate access.');
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHelp(mapped.needsProviderEnable);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    if (!email.trim()) {
      setErrorMsg('Enter your account email to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSuccessMsg(
        `Password reset email sent to ${email.trim()}. Check your inbox (and spam folder) for the reset link.`
      );
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
      setShowProviderHelp(mapped.needsProviderEnable);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    resetFeedback();
    setSubmitting(true);
    try {
      await signInGoogle();
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    resetFeedback();
    setSubmitting(true);
    try {
      const verified = await refreshVerification();
      if (!verified) {
        setErrorMsg('Email is not verified yet. Please click the verification link sent to your inbox.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    resetFeedback();
    setSubmitting(true);
    try {
      await resendVerification();
      setSuccessMsg(`A fresh verification link was sent to ${firebaseUser?.email}.`);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Clinical Overview Column */}
      <div className="lg:col-span-5 xl:col-span-6 bg-slate-900 text-slate-100 px-6 py-8 sm:px-10 lg:px-14 lg:py-16 flex flex-col justify-between">
        <div className="space-y-8 max-w-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center text-white font-display font-bold text-base shrink-0">
              Rx
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              MeridianRx
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white text-balance">
              Clinical pharmacy inventory and counter dispensing in one unified system.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Manage drug batches, expiry alerts, supplier procurement, and fast point-of-sale billing across Admin and Seller stations from any desktop, tablet, or phone.
            </p>
          </div>

          <div className="hidden sm:grid grid-cols-1 gap-5 pt-4 border-t border-slate-800">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">Admin Control Plane</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Full inventory CRUD, batch expiry tracking, supplier directory, revenue analytics, refunds, and role assignment.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">Seller Dispensing Counter</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Real-time stock search, prescription reference capture, atomic stock deduction, and printable patient receipts.
              </p>
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400 pt-8 border-t border-slate-800">
          <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
          <span>Role-verified Firebase Authentication and Firestore security enforcement</span>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="flex-1 lg:col-span-7 xl:col-span-6 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {isPendingVerification ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Verify your email address
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="font-medium text-slate-900">{firebaseUser?.email}</span>.
                  Open the link in your inbox, then click below to enter the pharmacy workspace.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCheckVerification}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors min-h-[44px]"
                >
                  <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
                  I Have Verified My Email
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResendVerification}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors min-h-[44px]"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors min-h-[40px]"
                >
                  Sign Out & Use Another Account
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Switcher */}
              {mode !== 'forgot' ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        resetFeedback();
                      }}
                      className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap min-h-[40px] ${
                        mode === 'login'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        resetFeedback();
                      }}
                      className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap min-h-[40px] ${
                        mode === 'signup'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      {mode === 'login' ? 'Sign in to MeridianRx' : 'Create staff account'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {mode === 'login'
                        ? 'Enter your credentials to access your Admin or Seller workspace.'
                        : 'New accounts start as Seller staff. Admins can elevate roles anytime.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetFeedback();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[36px]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Log In
                  </button>
                  <div className="flex items-center gap-2.5 pt-1">
                    <KeyRound className="w-5 h-5 text-teal-600" />
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      Reset password via email
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Enter your registered email address and we will send you a secure password reset link.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {showProviderHelp && (
                    <a
                      href="https://console.firebase.google.com/project/gen-lang-client-0957723976/authentication/providers"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-red-800 underline hover:text-red-950"
                    >
                      Open Firebase Auth Providers
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {successMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pharmacist@pharmacy.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          resetFeedback();
                        }}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors min-h-[44px]"
                  >
                    {submitting ? 'Signing In...' : 'Log In'}
                  </button>
                </form>
              )}

              {mode === 'signup' && (
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="signup-name" className="block text-xs font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="signup-name"
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Maya Lin"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signup-email" className="block text-xs font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="staff@pharmacy.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signup-password" className="block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signup-confirm" className="block text-xs font-medium text-slate-700">
                      Confirm Password
                    </label>
                    <input
                      id="signup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors min-h-[44px]"
                  >
                    {submitting ? 'Creating Account...' : 'Create Account'}
                  </button>
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700">
                      Registered Email Address
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pharmacist@pharmacy.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 min-h-[44px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 transition-colors min-h-[44px]"
                  >
                    {submitting ? 'Sending Reset Email...' : 'Send Reset Link'}
                  </button>
                </form>
              )}

              {mode !== 'forgot' && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="shrink mx-3 text-xs text-slate-400">or</span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogle}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors min-h-[44px]"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    Continue with Google
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
