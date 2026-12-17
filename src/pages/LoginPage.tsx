import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { applyTheme, resolveTheme, getThemePreference } from '../utils/theme';
import { SUPPORT_PHONE_TEL, supportWhatsAppUrl } from '../config/links';
import {
  ArrowLeft,
  ArrowRight,
  Sun,
  Moon,
  Smartphone,
  RotateCcw,
  AlertCircle,
  Loader2,
  CheckCircle2,
  User,
  Search,
  Building2,
  Sparkles,
  Check,
  Phone,
  Headphones,
  PlayCircle,
  ExternalLink,
} from 'lucide-react';

const WhatsAppIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      fill="#25D366"
      d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z"
    />
    <path
      fill="#FFFFFF"
      d="M17.53 14.39C17.23 14.24 15.77 13.52 15.5 13.42C15.23 13.32 15.03 13.27 14.83 13.57C14.63 13.87 14.06 14.54 13.89 14.74C13.72 14.94 13.54 14.96 13.25 14.81C12.95 14.66 12 14.35 10.86 13.34C9.98 12.55 9.38 11.58 9.21 11.28C9.03 10.98 9.19 10.82 9.34 10.67C9.47 10.54 9.64 10.33 9.79 10.15C9.93 9.98 9.98 9.85 10.08 9.66C10.18 9.46 10.13 9.28 10.06 9.14C9.98 8.99 9.38 7.53 9.14 6.93C8.89 6.35 8.65 6.43 8.47 6.42C8.3 6.41 8.1 6.41 7.9 6.41C7.7 6.41 7.38 6.48 7.11 6.78C6.83 7.08 6.06 7.8 6.06 9.26C6.06 10.72 7.13 12.13 7.27 12.33C7.42 12.53 9.37 15.53 12.35 16.82C13.06 17.13 13.61 17.31 14.04 17.45C14.75 17.67 15.4 17.64 15.91 17.57C16.48 17.48 17.67 16.85 17.92 16.15C18.16 15.46 18.16 14.86 18.09 14.74C18.02 14.61 17.82 14.54 17.53 14.39Z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, tenant, checkTenancy } = useAuth();

  // Step 1: phone entry, Step 2: 4-digit OTP, Step 3: First-time profile & intent
  const [step, setStep] = useState<'phone' | 'otp' | 'onboarding'>('phone');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [otp, setOtp] = useState(['', '', '', '']);
  const [timer, setTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  // First-time onboarding states
  const [fullName, setFullName] = useState('');
  const [intent, setIntent] = useState<'searching' | 'already_in_pg' | null>(null);
  const [pendingDestination, setPendingDestination] = useState<string>('/');

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      if (tenant && (!tenant.name || !tenant.name.trim())) {
        setStep('onboarding');
        return;
      }
      if (step === 'onboarding') {
        return;
      }
      const redirect =
        new URLSearchParams(location.search).get('redirect') ||
        sessionStorage.getItem('pgease_post_login_redirect') ||
        '/';
      sessionStorage.removeItem('pgease_post_login_redirect');
      navigate(redirect, { replace: true });
    }
  }, [isAuthenticated, tenant, step, location.search, navigate]);

  const handleSkipLogin = () => {
    sessionStorage.setItem('pgease_guest_mode', 'true');
    navigate('/');
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

  // Countdown timer for resend
  useEffect(() => {
    let interval: any;
    if (step === 'otp' && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  // Safe error extraction to prevent React object-as-child crash
  const getErrorMessage = (err: any, fallback: string): string => {
    if (!err) return fallback;
    const data = err.response?.data;
    if (typeof data === 'string') {
      if (data.includes('404')) return 'Service temporarily unavailable. Please try again.';
      return data;
    }
    const rawMsg = data?.message || data?.error || err.message;
    if (Array.isArray(rawMsg)) {
      return typeof rawMsg[0] === 'string' ? rawMsg[0] : JSON.stringify(rawMsg[0]);
    }
    if (typeof rawMsg === 'object' && rawMsg !== null) {
      return rawMsg.message || rawMsg.error || JSON.stringify(rawMsg);
    }
    return typeof rawMsg === 'string' ? rawMsg : fallback;
  };

  // Handle phone submission - First time strictly defaults to WhatsApp
  const handleRequestOtp = async (selectedChannel: 'whatsapp' | 'sms' = channel) => {
    setError(null);
    setSuccessMessage(null);

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }

    setLoading(true);
    try {
      await authService.requestOtp({
        mobileNumber: cleanPhone,
        countryCode: '+91',
        channel: selectedChannel,
      });

      setChannel(selectedChannel);
      setStep('otp');
      setTimer(30);
      setCanResend(false);
      setOtp(['', '', '', '']);
      setSuccessMessage(
        selectedChannel === 'whatsapp'
          ? `OTP sent via WhatsApp to +91 ${cleanPhone}`
          : `OTP sent via SMS to +91 ${cleanPhone}`
      );

      // Auto focus first OTP input safely
      setTimeout(() => {
        try {
          otpInputsRef.current[0]?.focus();
        } catch {}
      }, 150);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to send OTP. Please check your number and try again.'));
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP digit change & auto-fill
  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');

    // Handle full paste or autofill in any box
    if (clean.length > 1) {
      const newOtp = ['', '', '', ''];
      for (let i = 0; i < Math.min(clean.length, 4); i++) {
        newOtp[i] = clean[i];
      }
      setOtp(newOtp);
      const nextIndex = Math.min(clean.length, 3);
      try {
        otpInputsRef.current[nextIndex]?.focus();
      } catch {}
      if (clean.length >= 4) {
        handleVerifyOtp(clean.slice(0, 4));
      }
      return;
    }

    const digit = clean.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < 3) {
      try {
        otpInputsRef.current[index + 1]?.focus();
      } catch {}
    }

    if (digit && index === 3 && newOtp.every((d) => d !== '')) {
      handleVerifyOtp(newOtp.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      try {
        otpInputsRef.current[index - 1]?.focus();
      } catch {}
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;

    const newOtp = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);

    const nextIndex = Math.min(pasted.length, 3);
    try {
      otpInputsRef.current[nextIndex]?.focus();
    } catch {}

    if (pasted.length === 4) {
      handleVerifyOtp(pasted);
    }
  };

  const handleVerifyOtp = async (codeToVerify?: string) => {
    setError(null);
    const code = codeToVerify || otp.join('');
    if (code.length !== 4) {
      setError('Please enter the 4-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.verifyOtp({
        mobileNumber: phone.replace(/\D/g, ''),
        otp: code,
      });

      await login(res.accessToken, res.refreshToken, res.tenant);
      const destination =
        new URLSearchParams(location.search).get('redirect') ||
        sessionStorage.getItem('pgease_post_login_redirect') ||
        (location.state as any)?.from?.pathname ||
        '/';

      const isFirstTime = Boolean(
        res.isFirstTimeUser ||
        !res.tenant?.name ||
        !res.tenant?.name?.trim()
      );

      if (isFirstTime) {
        setSuccessMessage(null);
        setPendingDestination(destination);
        setStep('onboarding');
      } else {
        sessionStorage.removeItem('pgease_post_login_redirect');
        navigate(destination, { replace: true });
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Invalid or expired OTP. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError('Please enter your full name');
      return;
    }
    if (!intent) {
      setError('Please select whether you are searching for a PG or already living in a PG');
      return;
    }

    setLoading(true);
    try {
      await authService.updateProfile({
        name: trimmedName,
        intent: intent,
      });

      await checkTenancy();
      sessionStorage.removeItem('pgease_post_login_redirect');

      if (pendingDestination && pendingDestination !== '/' && pendingDestination !== '/login') {
        navigate(pendingDestination, { replace: true });
      } else if (intent === 'already_in_pg') {
        navigate('/my-pg', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Could not save profile details. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const [isDarkLogin, setIsDarkLogin] = useState<boolean>(() => resolveTheme(getThemePreference()) === 'dark');

  const toggleLoginTheme = () => {
    const next = isDarkLogin ? 'light' : 'dark';
    applyTheme(next);
    setIsDarkLogin(next === 'dark');
  };

  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const kb = (window as any).Capacitor?.Plugins?.Keyboard;
    let showSub: any;
    let hideSub: any;
    const onShow = () => {
      setKeyboardOpen(true);
      document.body.classList.add('keyboard-open');
    };
    const onHide = () => {
      setKeyboardOpen(false);
      document.body.classList.remove('keyboard-open');
    };
    if (kb?.addListener) {
      Promise.resolve(kb.addListener('keyboardWillShow', onShow)).then((s) => { showSub = s; }).catch(() => {});
      Promise.resolve(kb.addListener('keyboardWillHide', onHide)).then((s) => { hideSub = s; }).catch(() => {});
    }
    const isNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
    const onVv = () => {
      if (isNative) return;
      const vv = window.visualViewport;
      if (vv && vv.height < window.innerHeight * 0.82) onShow();
      else if (vv && vv.height >= window.innerHeight * 0.92) onHide();
    };
    if (!isNative) {
      window.visualViewport?.addEventListener('resize', onVv);
    }
    return () => {
      window.visualViewport?.removeEventListener('resize', onVv);
      try { showSub?.remove?.(); } catch {}
      try { hideSub?.remove?.(); } catch {}
      document.body.classList.remove('keyboard-open');
    };
  }, []);

  const scrollFocusedIntoView = (el: HTMLElement | null) => {
    if (!el || typeof el.scrollIntoView !== 'function') return;
    setTimeout(() => {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 250);
  };

  return (
    <div
      className="relative min-h-[100dvh] bg-[var(--login-bg)] text-[var(--text)] flex flex-col overflow-x-hidden overflow-y-auto font-poppins select-none"
      style={{
        paddingBottom: keyboardOpen ? '0.75rem' : 'max(1.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Teal Brand Hero (~35% height; collapses smoothly when keyboard opens) */}
      <div
        className={`relative shrink-0 bg-gradient-to-br from-[var(--brand-600)] via-[var(--brand-mid)] to-[var(--brand-deep)] text-white px-5 flex flex-col justify-between overflow-hidden transition-all duration-150 ${
          keyboardOpen
            ? 'pb-7 pt-2'
            : 'min-h-[205px] h-[33dvh] max-h-[250px] pb-10'
        }`}
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <div
          className="absolute inset-0 opacity-[0.08] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 1.5px 1.5px, #FFFFFF 1.5px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-white/10 blur-xl pointer-events-none" />

        {/* Top Navigation Row */}
        <div className="relative z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (step === 'onboarding') {
                  setStep('otp');
                } else if (step === 'otp') {
                  setStep('phone');
                } else {
                  handleSkipLogin();
                }
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/25 text-white hover:bg-white/25 active:scale-95 transition-all"
              title="Go Back"
              aria-label="Go Back"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={toggleLoginTheme}
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 text-xs font-semibold text-white hover:bg-white/25 active:scale-95 transition-all"
              title={isDarkLogin ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDarkLogin ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-white" />}
              <span>{isDarkLogin ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSkipLogin}
            className="text-xs font-semibold text-white/95 hover:text-white underline underline-offset-2 transition-colors"
          >
            Skip for now
          </button>
        </div>

        {/* Hero Logo + Name (collapses to compact row on keyboard open) */}
        <div
          className={`relative z-10 transition-all duration-150 ${
            keyboardOpen
              ? 'flex items-center gap-2.5 pt-2'
              : 'flex flex-col items-center text-center my-auto pt-1'
          }`}
        >
          <div
            className={`login-logo-box flex items-center justify-center rounded-2xl bg-white/15 border border-white/25 shadow-lg backdrop-blur-sm shrink-0 transition-all duration-150 ${
              keyboardOpen ? 'h-10 w-10' : 'h-16 w-16 mb-2.5'
            }`}
          >
            <img
              src="/brand/pgease-mark-white.svg"
              alt="PG Ease"
              className={`w-auto object-contain transition-all duration-150 ${
                keyboardOpen ? 'h-6' : 'h-10'
              }`}
            />
          </div>
          <div className={keyboardOpen ? 'text-left min-w-0' : 'text-center'}>
            <p className={`font-bold text-white tracking-tight leading-tight ${keyboardOpen ? 'text-base' : 'text-[18px]'}`}>
              PG Ease
            </p>
            {keyboardOpen && (
              <p className="text-[11px] text-white/80 truncate">
                Log in to your PG
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Curved Overlapping Sheet */}
      <div className="relative z-20 -mt-6 flex-1 rounded-t-[28px] bg-[var(--login-bg)] px-5 pt-6 pb-4 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex flex-col items-center">
        <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between">
          <div className="w-full">
            {!keyboardOpen && (
              <div className="w-full text-center mb-5">
                <h1 className="text-[21px] font-bold text-[var(--login-heading)] tracking-tight">
                  {step === 'phone'
                    ? 'Welcome to PG Ease'
                    : step === 'otp'
                    ? 'Verify 4-Digit Code'
                    : 'Complete Your Profile 🎉'}
                </h1>
                <p className="mt-1 text-[13px] font-normal text-[var(--login-subtitle)] leading-[20px]">
                  {step === 'phone'
                    ? 'Log in to your PG'
                    : step === 'otp'
                    ? `Enter the 4-digit verification code sent via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to +91 ${phone}.`
                    : 'Tell us your name and how you plan to use PG Ease to personalize your experience.'}
                </p>
              </div>
            )}

        {/* Form Container */}
        <div className="w-full space-y-3.5 sm:space-y-4">
          {/* Error Alert */}
          {error && (
            <div className="flex items-start gap-2 rounded-[12px] bg-red-50 dark:bg-red-950/40 p-3 border border-red-200 text-red-700 animate-shake">
              <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-500 mt-0.5" />
              <p className="text-xs font-medium leading-relaxed">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {successMessage && !error && (
            <div className="flex items-center gap-2 rounded-[12px] bg-teal-50 dark:bg-teal-950/50 p-3 border border-teal-200 text-teal-800 dark:text-teal-200">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-[var(--brand-600)]" />
              <p className="text-xs font-medium">{successMessage}</p>
            </div>
          )}

          {/* STEP 1: Phone Input Form */}
          {step === 'phone' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRequestOtp();
              }}
              className="space-y-4"
            >
              {/* Phone Input Box: height 52, radius 12 */}
              <div className="flex items-center h-[52px] rounded-[12px] border border-[var(--input-border)] bg-[var(--input-bg)] px-2.5 shadow-xs focus-within:border-[var(--brand-600)] focus-within:bg-[var(--surface)] transition-all">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text)] pr-2.5 border-r border-[var(--input-border)] flex-shrink-0 select-none">
                  <span>🇮🇳</span>
                  <span>+91</span>
                </div>

                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Enter 10-digit number"
                  value={phone}
                  onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setPhone(clean);
                    if (error) setError(null);
                  }}
                  className="w-full bg-transparent pl-2 text-sm font-medium text-[var(--text)] placeholder:text-gray-400 focus:outline-none"
                />
              </div>

              {/* Channel Selector with Official WhatsApp Logo */}
              <div className="flex items-center justify-between text-xs pt-0.5 px-0.5">
                <span className="text-[var(--muted)] font-medium">Receive OTP via:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      channel === 'whatsapp'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-400 font-bold shadow-xs'
                        : 'text-[var(--muted)] hover:bg-gray-100 border border-transparent'
                    }`}
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChannel('sms')}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      channel === 'sms'
                        ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 border border-teal-400 font-bold shadow-xs'
                        : 'text-[var(--muted)] hover:bg-gray-100 border border-transparent'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5 text-[var(--brand-600)]" />
                    <span>SMS</span>
                  </button>
                </div>
              </div>

              {/* Submit Button: height 52, radius 12 */}
              <button
                type="submit"
                disabled={loading || phone.replace(/\D/g, '').length !== 10}
                className="w-full h-[52px] flex items-center justify-center gap-2 rounded-[12px] bg-[var(--brand-600)] text-sm font-semibold text-white shadow-sm hover:bg-[var(--brand-hover)] active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>
                      {channel === 'whatsapp' ? 'Sending code to WhatsApp...' : 'Sending code via SMS...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>Get OTP</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: 4-Digit OTP Form */}
          {step === 'otp' && (
            <div className="space-y-4">
              {/* 4 Digit Boxes (Equal width, responsive, no layout overflow) */}
              <div className="flex justify-center items-center gap-2.5 sm:gap-3 py-1">
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpInputsRef.current[index] = el;
                    }}
                    type="tel"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onFocus={(e) => scrollFocusedIntoView(e.currentTarget)}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={handleOtpPaste}
                    className="h-[52px] w-[52px] rounded-[12px] border border-[var(--input-border)] bg-[var(--input-bg)] text-center text-xl font-bold text-[var(--text)] focus:border-[var(--brand-600)] focus:bg-[var(--surface)] dark:focus:bg-[var(--surface-2)] focus:outline-none transition-all shadow-xs"
                  />
                ))}
              </div>

              {/* Resend Controls */}
              <div className="flex items-center justify-between text-xs pt-1 px-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setError(null);
                  }}
                  className="font-semibold text-[var(--brand-600)] hover:underline"
                >
                  Change number
                </button>

                {canResend ? (
                  <button
                    type="button"
                    onClick={() => handleRequestOtp(channel)}
                    disabled={loading}
                    className="flex items-center gap-1 font-semibold text-[var(--brand-600)] hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Resend Code</span>
                  </button>
                ) : (
                  <span className="text-[var(--muted)]">
                    Resend in <strong className="text-[var(--text-2)]">{timer}s</strong>
                  </span>
                )}
              </div>

              {/* Verify Button */}
              <button
                type="button"
                onClick={() => handleVerifyOtp()}
                disabled={loading || otp.some((d) => d === '')}
                className="w-full h-[52px] flex items-center justify-center gap-2 rounded-[12px] bg-[var(--brand-600)] text-sm font-semibold text-white shadow-sm hover:bg-[var(--brand-hover)] active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Verify & Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              {/* On-Demand Channel Switch: Resend via SMS */}
              <div className="pt-2.5 border-t border-[var(--border)] text-center">
                {channel === 'whatsapp' ? (
                  <button
                    type="button"
                    onClick={() => handleRequestOtp('sms')}
                    disabled={!canResend || loading}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      canResend && !loading
                        ? 'text-[var(--muted)] hover:text-gray-900'
                        : 'text-[var(--muted)] cursor-not-allowed opacity-60'
                    }`}
                  >
                    <span>Didn't receive code on WhatsApp?</span>
                    <span className="font-bold text-[var(--brand-600)] underline flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5" />
                      Get OTP via SMS
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRequestOtp('whatsapp')}
                    disabled={!canResend || loading}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      canResend && !loading
                        ? 'text-[var(--muted)] hover:text-gray-900'
                        : 'text-[var(--muted)] cursor-not-allowed opacity-60'
                    }`}
                  >
                    <span>Prefer WhatsApp instead?</span>
                    <span className="font-bold text-[var(--whatsapp-ink)] underline flex items-center gap-1">
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      Get OTP on WhatsApp
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: First-Time Profile & Intent Form */}
          {step === 'onboarding' && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-4">
              {/* Full Name Input Box */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-2)] flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[var(--brand-600)]" />
                  <span>Your Full Name</span>
                  <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 shadow-sm focus-within:border-[var(--brand-600)] focus-within:ring-2 focus-within:ring-[var(--brand-600-a10)] transition-all">
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Enter your full name (e.g. Rahul Sharma)"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value.slice(0, 100));
                      if (error) setError(null);
                    }}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData("text");
                      if (fullName.length + text.length > 100) {
                        e.preventDefault();
                        const allowed = 100 - fullName.length;
                        setFullName((prev) => (prev + text.slice(0, Math.max(0, allowed))).slice(0, 100));
                      }
                    }}
                    autoFocus
                    className="w-full bg-transparent text-sm font-semibold text-[var(--text)] placeholder:text-gray-400 focus:outline-none tracking-wide"
                  />
                </div>
                <div className="flex justify-end pr-1">
                  <span className={`text-[11px] tabular-nums font-mono ${fullName.length >= 100 ? "text-red-500 font-bold" : "text-[var(--muted)]"}`}>
                    {fullName.length}/100
                  </span>
                </div>
              </div>

              {/* Purpose / Intent Selection */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold text-[var(--text-2)] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand-600)]" />
                  <span>What brings you to PG Ease today?</span>
                  <span className="text-red-500">*</span>
                </label>

                <div className="grid grid-cols-1 gap-2.5">
                  {/* Option 1: Searching for a PG */}
                  <button
                    type="button"
                    onClick={() => {
                      setIntent('searching');
                      if (error) setError(null);
                    }}
                    className={`flex items-start gap-3 rounded-2xl p-3.5 border-2 text-left transition-all ${
                      intent === 'searching'
                        ? 'border-[var(--brand-600)] bg-teal-50 dark:bg-teal-950/50 shadow-sm'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:border-gray-300'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        intent === 'searching'
                          ? 'bg-[var(--brand-600)] text-white shadow-xs'
                          : 'bg-gray-100 dark:bg-[var(--surface-2)] text-[var(--muted)]'
                      }`}
                    >
                      <Search className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-[var(--text)]">
                          Here for searching a PG
                        </h3>
                        {intent === 'searching' && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-600)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">
                        I am looking to explore, compare & book a new room or bed.
                      </p>
                    </div>
                  </button>

                  {/* Option 2: Already living in a PG */}
                  <button
                    type="button"
                    onClick={() => {
                      setIntent('already_in_pg');
                      if (error) setError(null);
                    }}
                    className={`flex items-start gap-3 rounded-2xl p-3.5 border-2 text-left transition-all ${
                      intent === 'already_in_pg'
                        ? 'border-[var(--brand-600)] bg-teal-50 dark:bg-teal-950/50 shadow-sm'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:border-gray-300'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        intent === 'already_in_pg'
                          ? 'bg-[var(--brand-600)] text-white shadow-xs'
                          : 'bg-gray-100 dark:bg-[var(--surface-2)] text-[var(--muted)]'
                      }`}
                    >
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-[var(--text)]">
                          Already living in a PG
                        </h3>
                        {intent === 'already_in_pg' && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-600)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">
                        I already stay in a PG and want to pay rent, view dues & track complaints.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !fullName.trim() || !intent}
                className="w-full mt-2 flex items-center justify-center gap-2 rounded-2xl bg-[var(--brand-600)] py-3.5 text-sm font-bold text-white shadow-md shadow-[color:var(--brand-600-a25)] hover:bg-[var(--brand-700)] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none tap-target"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>Saving your profile...</span>
                  </>
                ) : (
                  <>
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Support, Owner link & Footer Legal Links (hidden while typing to keep buttons visible) */}
        {!keyboardOpen && (
          <div className="mt-6 space-y-4 w-full">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-gray-200 dark:bg-[var(--border)]" />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-[var(--muted)]">
                  <Headphones className="h-3.5 w-3.5 text-[var(--brand-600)]" />
                  Customer support
                </span>
                <div className="h-px flex-1 bg-gray-200 dark:bg-[var(--border)]" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="h-10 rounded-xl border border-gray-200 dark:border-[var(--border)] bg-gray-50/70 dark:bg-[var(--surface)] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-[var(--text)] hover:border-[var(--brand-600)] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[var(--brand-600)]" />
                  <span>Call us</span>
                </a>
                <a
                  href={supportWhatsAppUrl('Hi, I need help logging in to PG Ease')}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 rounded-xl border border-gray-200 dark:border-[var(--border)] bg-gray-50/70 dark:bg-[var(--surface)] flex items-center justify-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-[var(--text)] hover:border-[var(--brand-600)] transition-colors"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="py-2 text-center space-y-2.5">
              <div className="flex items-center justify-center gap-4 text-xs">
                <a
                  href="https://app.pgease.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand-600)] hover:underline"
                >
                  <span>Are you a PG owner?</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://help.pgease.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand-600)] hover:underline"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>Watch how PG Ease works</span>
                </a>
              </div>

              <p className="text-[11px] text-[var(--muted)] leading-relaxed px-4">
                By continuing, you agree to PG Ease&apos;s{' '}
                <a
                  href="https://pgease.com/terms/tenants"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--brand-600)] underline font-medium hover:text-[var(--brand-hover-deep)]"
                >
                  Terms of Service
                </a>
                ,{' '}
                <a
                  href="https://pgease.com/privacy-policy/tenants"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--brand-600)] underline font-medium hover:text-[var(--brand-hover-deep)]"
                >
                  Privacy Policy
                </a>{' '}
                and{' '}
                <a
                  href="https://pgease.com/refund-policy/tenants"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--brand-600)] underline font-medium hover:text-[var(--brand-hover-deep)]"
                >
                  Refund Policy
                </a>
                .
              </p>
            </div>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
};
