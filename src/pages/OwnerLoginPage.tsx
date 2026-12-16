import React, { useEffect, useState } from 'react';
import { AlertCircle, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  formatFirebaseAuthError,
  requestPasswordReset,
  signInWithEmail,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
} from '../lib/firebase';
import { BrandLogo } from '../components/BrandLogo';

export const OwnerLoginPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isOwner,
    refreshSession,
    signOut,
    navigate,
    settings,
  } = useStudio();

  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authReady && isOwner) {
      navigate('/owner');
    }
  }, [authReady, isOwner, navigate]);

  const handleGoogleOwnerLogin = async () => {
    setErrorMsg(null);
    setResetMsg(null);
    setLoading(true);
    try {
      await signInWithGooglePopup();
      const session = await refreshSession();
      if (session.isOwner) {
        navigate('/owner');
      } else {
        setErrorMsg(
          `Signed in as ${session.email || 'this account'}, which is a Customer account. Only Twinkle Nayak's authorised owner accounts can open the Owner Dashboard.`,
        );
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setErrorMsg(null);
    setResetMsg(null);
    setLoading(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
      setLoading(false);
    }
  };

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetMsg(null);
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      const session = await refreshSession();
      if (session.isOwner) {
        navigate('/owner');
      } else {
        setErrorMsg('This account is not in the authorised owner allowlist.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password login is not enabled yet in Firebase Console. Please use "Sign In with Google" above with your owner Gmail.',
        );
      } else {
        setErrorMsg(
          'Email/Password sign-in failed. Please check your credentials or use Sign In with Google.',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setResetMsg(null);
    if (!email.trim()) {
      setErrorMsg('Enter your owner email address first to send a password reset email.');
      return;
    }
    try {
      await requestPasswordReset(email);
      setResetMsg(`If Email/Password is enabled for ${email}, a reset link has been sent.`);
    } catch {
      setErrorMsg(
        'Password reset email requires Email/Password sign-in to be enabled in Firebase Console. You can always use Google Sign-In directly.',
      );
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#F7F2E8]">
      <div className="max-w-md w-full bg-white border-2 border-[#B99A54]/60 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <BrandLogo
            variant="monogram"
            customLogoUrl={settings.logoUrl}
            businessName={settings.businessName}
            className="mx-auto"
          />
          <h1 className="font-display text-3xl font-bold text-[#214B38]">
            TWINKLE ART STUDIO
          </h1>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
            Private Owner Access
          </p>
          <p className="text-sm text-[#4A5D52]">
            Welcome back, {settings.ownerName}. Authorised studio access only.
          </p>
        </div>

        {firebaseUser && !isOwner && (
          <div className="p-3.5 rounded-xl bg-[#743638]/10 border border-[#743638]/30 text-xs text-[#743638] space-y-2">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Customer Account Active ({firebaseUser.email})
            </p>
            <p>
              Customers cannot access the Owner Dashboard. Sign out and choose one of your two
              authorised owner Gmail accounts.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-3 py-1.5 bg-[#743638] text-white rounded-md font-medium"
              >
                Switch Account
              </button>
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="px-3 py-1.5 bg-white border border-[#B99A54] text-[#214B38] rounded-md font-medium"
              >
                Go to Customer Account
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#743638]/10 border border-[#743638]/30 text-xs text-[#743638]">
            {errorMsg}
          </div>
        )}

        {resetMsg && (
          <div className="p-3 rounded-lg bg-[#214B38]/10 border border-[#214B38]/30 text-xs text-[#214B38]">
            {resetMsg}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleOwnerLogin()}
            className="w-full py-3 px-4 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <ShieldCheck className="h-4 w-4 text-[#B99A54]" />
            {loading ? 'Verifying Owner Access...' : 'Sign In with Authorised Google Account'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleRedirectLogin()}
            className="w-full py-2.5 px-4 bg-[#F7F2E8] border border-[#B99A54]/60 text-[#214B38] rounded-xl text-xs font-semibold hover:bg-[#E9E0D0] disabled:opacity-60 transition-colors"
          >
            Popup not opening? Sign in via Redirect
          </button>

          <p className="text-[11px] text-center text-[#4A5D52]">
            Verified Owner Emails: <span className="font-medium">twinklenayak9861@gmail.com</span>{' '}
            &amp; <span className="font-medium">twinkle.art.studio.78@gmail.com</span>
          </p>
        </div>

        {/* Optional Email/Password toggle */}
        <div className="border-t border-[#E9E0D0] pt-4 space-y-3">
          <button
            type="button"
            onClick={() => setShowEmailForm((v) => !v)}
            className="w-full text-xs font-semibold text-[#214B38] hover:text-[#743638] flex items-center justify-center gap-1.5"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {showEmailForm ? 'Hide Email & Password Form' : 'Use Email & Password (Optional)'}
          </button>

          {showEmailForm && (
            <form onSubmit={handleEmailPasswordLogin} className="space-y-3 pt-1">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Authorised Owner Email"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  className="text-[#743638] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#5E2A2C] disabled:opacity-60"
              >
                Log In to Owner Dashboard
              </button>
            </form>
          )}
        </div>

        {/* Honest Mobile OTP Transparency Notice */}
        <div className="bg-[#F7F2E8] border border-[#B99A54]/40 rounded-xl p-3.5 text-[11px] text-[#4A5D52] space-y-1.5">
          <p className="font-semibold text-[#214B38] flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-[#743638]" />
            About Owner Mobile Numbers (+91 9861209628 &amp; +91 8480339675)
          </p>
          <p>
            Both numbers are registered in the server-verified owner allowlist. Because free
            Starter Tier hosting does not include paid SMS OTP delivery in India, fake OTP is
            never simulated—please use Google Sign-In above with either of your two owner emails
            for instant free access.
          </p>
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1 text-xs text-[#4A5D52] hover:text-[#214B38]"
          >
            <Lock className="h-3 w-3" />
            Back to Public Storefront
          </button>
        </div>
      </div>
    </div>
  );
};
