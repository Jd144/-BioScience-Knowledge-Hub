import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Mail,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  ArrowRight,
  Key,
  Send,
  ArrowLeft,
  RefreshCw,
  Check
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

export const AdminLoginPage: React.FC = () => {
  const { login, verify2FA, sendOtp, setup, adminUser } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Mode States
  const [setupAllowed, setSetupAllowed] = useState(false);
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [isForgotMode, setIsForgotMode] = useState(false);

  // Step 1 Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');

  // Step 2 (2FA) State
  const [step, setStep] = useState<1 | 2>(1);
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [targetEmail, setTargetEmail] = useState<string>('');
  const [secretCodeOrOtp, setSecretCodeOrOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);

  // Forgot Password State
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotSending, setForgotSending] = useState(false);

  // Global Feedback States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // If already logged in, redirect to /admin
  useEffect(() => {
    if (adminUser) {
      navigate('/admin', { replace: true });
    }
  }, [adminUser, navigate]);

  // Check setup status strictly from server (fail-closed if unavailable or locked)
  useEffect(() => {
    safeFetchJson<{ setupPending?: boolean; setupLocked?: boolean }>('/api/admin/auth/setup-status')
      .then((res) => {
        if (res.ok && res.data && res.data.setupPending === true && !res.data.setupLocked) {
          setSetupAllowed(true);
          setIsSetupMode(true);
        } else {
          setSetupAllowed(false);
          setIsSetupMode(false);
        }
      })
      .catch(() => {
        setSetupAllowed(false);
        setIsSetupMode(false);
      });
  }, []);

  // Handle Step 1 Login (or Initial Setup only when uninitialized)
  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (isSetupMode && setupAllowed) {
        if (!email.trim()) {
          setError('Please enter a valid administrator email address.');
          setLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match. Please re-enter confirmation password.');
          setLoading(false);
          return;
        }

        const res = await setup(email.trim(), password, fullName.trim() || undefined);
        if (res.success) {
          setSetupAllowed(false);
          setIsSetupMode(false);
          setSuccessMessage('Super Administrator initialized successfully! Redirecting...');
          setTimeout(() => {
            navigate('/admin', { replace: true });
          }, 800);
        } else {
          if (res.setupLocked) {
            setSetupAllowed(false);
            setIsSetupMode(false);
          }
          setError(res.error || 'Failed to complete administrator initialization.');
        }
      } else {
        const res = await login(email.trim(), password);
        if (res.require2FA && res.tempToken) {
          setTempToken(res.tempToken);
          setTargetEmail(res.email || email);
          setStep(2);
          setSuccessMessage('Credentials verified. Please complete second-factor verification.');
        } else if (res.success) {
          const from = (location.state as any)?.from?.pathname || '/admin';
          navigate(from, { replace: true });
        } else if (res.setupPending && setupAllowed) {
          setIsSetupMode(true);
          setError('Account requires initial password configuration.');
        } else {
          setError(res.error || 'Authentication failed. Please verify your credentials.');
        }
      }
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('JSON') || msg.includes('Failed to execute')) {
        setError('Network error connecting to authentication server. Please retry.');
      } else {
        setError(msg || 'Network communication error during authentication.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Step 2: Admin Secret Code OR Email OTP
  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempToken) {
      setError('Session expired. Please restart login.');
      setStep(1);
      return;
    }

    if (!secretCodeOrOtp.trim()) {
      setError('Please enter your Admin Secret Key or the 6-digit OTP.');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const res = await verify2FA(tempToken, secretCodeOrOtp.trim());
      if (res.success) {
        setSuccessMessage('Security verification passed! Opening Admin Panel...');
        setTimeout(() => {
          const from = (location.state as any)?.from?.pathname || '/admin';
          navigate(from, { replace: true });
        }, 600);
      } else {
        setError(res.error || 'Invalid verification code.');
      }
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('JSON') || msg.includes('Failed to execute')) {
        setError('Network error verifying security code. Please retry.');
      } else {
        setError(msg || 'Verification failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Dispatch OTP to Email during Step 2
  const handleRequestOtp = async () => {
    if (!tempToken) return;
    setOtpSending(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await sendOtp(tempToken);
      if (res.success) {
        setOtpSent(true);
        setSuccessMessage(res.message || `OTP dispatched to registered email (${targetEmail})!`);
      } else {
        setError(res.error || 'Unable to dispatch OTP. Please use your configured secret code.');
      }
    } catch (err: any) {
      setError(err.message || 'Error sending OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  // Forgot Password: Send Reset Code
  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setError('Please enter your administrator email.');
      return;
    }

    setForgotSending(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await safeFetchJson<{ message?: string }>('/api/admin/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });

      if (res.ok && res.data) {
        setForgotOtpSent(true);
        setSuccessMessage(
          res.data.message || 'If an administrator account matches that email, a reset verification code has been dispatched.'
        );
      } else {
        setError(res.error || 'Unable to process password reset request right now.');
      }
    } catch {
      setError('Network error requesting password reset.');
    } finally {
      setForgotSending(false);
    }
  };

  // Forgot Password: Submit New Password with Code
  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanCode = resetCode.trim();
    if (!cleanCode) {
      setError('Please enter the 6-digit OTP or configured Admin Secret Key.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await safeFetchJson<{ message?: string }>('/api/admin/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: forgotEmail.trim(),
          code: cleanCode,
          newPassword,
        }),
      });

      if (res.ok) {
        setSuccessMessage('Password reset successfully! Please log in with your new password.');
        setEmail(forgotEmail.trim());
        setPassword('');
        setIsForgotMode(false);
        setForgotOtpSent(false);
        setResetCode('');
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        setError(res.error || 'Invalid or expired reset verification code.');
      }
    } catch {
      setError('Network error resetting password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 font-serif">
      {/* Container Card with Clean Professional White & Slate Design */}
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
        {/* Brand Icon & Heading */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-400 flex items-center justify-center mx-auto shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isForgotMode
              ? 'Admin Password Recovery'
              : step === 2
              ? 'Security Key & OTP Verification'
              : setupAllowed && isSetupMode
              ? 'Admin Initial Account Setup'
              : 'Admin Panel Login'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            {isForgotMode
              ? 'Reset administrator password using a verified OTP or Admin Secret Key'
              : step === 2
              ? `Two-step verification for ${targetEmail}`
              : setupAllowed && isSetupMode
              ? 'Initialize the Super Admin credentials for BioScience Hub'
              : 'Authorized personnel access for educational management'}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{successMessage}</span>
          </div>
        )}

        {/* VIEW 1: FORGOT PASSWORD RECOVERY FLOW */}
        {isForgotMode && (
          <div className="space-y-4 text-xs">
            {!forgotOtpSent ? (
              <form onSubmit={handleRequestPasswordReset} className="space-y-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                  Enter your registered administrator email address. We will dispatch a 6-digit password reset verification code if an account matches.
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Administrator Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="admin@biosciencehub.org"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-sans"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotSending}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {forgotSending ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send Password Reset OTP</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-[11px]">
                  If <strong>{forgotEmail}</strong> is registered, a verification code has been dispatched. Enter the OTP or your configured Admin Secret Key below.
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-700 dark:text-slate-300 font-semibold">
                      Reset OTP or Admin Secret Key
                    </label>
                  </div>
                  <div className="relative">
                    <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.trim())}
                      placeholder="Enter 6-digit OTP or Admin Secret Key"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-sans"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Save New Password & Return to Login</span>
                </button>
              </form>
            )}

            <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsForgotMode(false);
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Login</span>
              </button>
            </div>
          </div>
        )}

        {/* VIEW 2: STEP 1 (LOGIN WITH EMAIL & PASSWORD) */}
        {!isForgotMode && step === 1 && (
          <form onSubmit={handleStep1Submit} className="space-y-4 text-xs">
            {/* Full Name in Setup Mode (only when system is genuinely uninitialized) */}
            {setupAllowed && isSetupMode && (
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Super Admin Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-sans"
                />
              </div>
            )}

            {/* Email Field */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-700 dark:text-slate-300 font-semibold">
                  Administrator Email
                </label>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-sans"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-700 dark:text-slate-300 font-semibold">
                  {setupAllowed && isSetupMode ? 'Create Strong Password' : 'Password'}
                </label>
                {!(setupAllowed && isSetupMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(true);
                      setForgotEmail(email.trim());
                      setError(null);
                      setSuccessMessage(null);
                    }}
                    className="text-[11px] text-cyan-700 dark:text-cyan-400 hover:underline font-semibold"
                  >
                    Forgot Password? (पासवर्ड भूल गए?)
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-sans"
                />
              </div>
              {setupAllowed && isSetupMode && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">
                  Minimum 8 characters. Stored securely with bcrypt hash.
                </span>
              )}
            </div>

            {/* Confirm Password in Setup Mode */}
            {setupAllowed && isSetupMode && (
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-sans"
                  />
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md group cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>{setupAllowed && isSetupMode ? 'Complete Setup' : 'Sign In to Admin Panel'}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
        )}

        {/* VIEW 3: STEP 2 (2FA SECRET CODE OR OTP) */}
        {!isForgotMode && step === 2 && (
          <form onSubmit={handleStep2Submit} className="space-y-4 text-xs">
            <div className="p-3.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Admin Secret Key or Email OTP Required</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Enter your Admin Secret Key, or request a 6-digit OTP sent to your registered email.
              </p>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                Admin Secret Key or Email OTP
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoFocus
                  value={secretCodeOrOtp}
                  onChange={(e) => setSecretCodeOrOtp(e.target.value.trim())}
                  placeholder="Enter Admin Secret Key or 6-digit OTP"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-600 font-mono tracking-wider"
                />
              </div>
            </div>

            {/* OTP dispatch button */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <button
                type="button"
                disabled={otpSending}
                onClick={handleRequestOtp}
                className="w-full py-2.5 px-3 rounded-xl bg-cyan-50 hover:bg-cyan-100 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/60 border border-cyan-200 dark:border-cyan-800 text-cyan-800 dark:text-cyan-300 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer text-xs"
              >
                {otpSending ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {otpSent
                    ? 'Resend 6-Digit OTP to Email'
                    : 'कोड याद न हो तो Email पर OTP भेजें (Send OTP)'}
                </span>
              </button>
            </div>

            {/* Submit 2FA */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md group cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Verify & Access Admin Panel</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>

            {/* Back button */}
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Email & Password</span>
              </button>
            </div>
          </form>
        )}

        {/* Toggle Mode (ONLY shown when system is genuinely uninitialized) */}
        {setupAllowed && !isForgotMode && step === 1 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
            <button
              type="button"
              onClick={() => {
                setIsSetupMode(!isSetupMode);
                setError(null);
              }}
              className="text-[11px] text-slate-500 hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors"
            >
              {isSetupMode
                ? 'Already initialized? Switch to standard login'
                : 'Need to configure admin password? Switch to setup wizard'}
            </button>
          </div>
        )}

        {/* Security Notice */}
        <div className="text-[11px] text-slate-400 dark:text-slate-500 text-center space-y-1">
          <p>Protected by server-side bcrypt verification & cryptographic session tokens.</p>
          <p>BioScience Hub • Central Educational Administration</p>
        </div>
      </div>
    </div>
  );
};
