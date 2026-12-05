'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/config/createClient';
import { useToast } from "@/components/ui/PopUp/ToastContext";
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';

export default function Welcome() {
  const { showToast } = useToast();
  const [guestLoading, setGuestLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const turnstileRef = useRef<TurnstileInstance>(null);

  const router = useRouter();
  const supabase = createClient();

  // Helper function to log guest visit
  const logGuestVisit = async (userId?: string) => {
    try {
      let sessionId = localStorage.getItem('visitor_session_id');
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        localStorage.setItem('visitor_session_id', sessionId);
      }

      await fetch('/api/log-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId || null,
          accountType: 'guest',
          sessionId: sessionId,
          pagePath: window.location.pathname,
        }),
      });
    } catch (err) {
      console.error('Failed to log guest visit:', err);
    }
  };

  // The captcha token is single-use: get a fresh one after any failure
  const resetCaptcha = () => {
    turnstileRef.current?.reset();
    setCaptchaToken(null);
  };

  // Guest login function
  const handleGuestLogin = async () => {
    if (!captchaToken) {
      showToast("أكمل التحقق أولاً", "error");
      return;
    }

    setGuestLoading(true);

    try {
      const { data, error } = await supabase.auth.signInAnonymously({
        options: { captchaToken },
      });

      if (error) {
        showToast("فشل الدخول كضيف!", "error");
        console.error("Guest Auth Error:", error.message);
        resetCaptcha();
      } else {
        // Log the guest visit
        await logGuestVisit(data.user?.id);

        showToast("تم الدخول كضيف بنجاح!", "success");
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      console.error("Unexpected Error:", err);
      showToast("حدث خطأ غير متوقع", "error");
      resetCaptcha();
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cover bg-center p-4 w-full" dir="rtl" style={{ backgroundImage: `url('/bg.jpg')` }}>
      <div className="w-full max-w-3xl bg-white p-8 rounded-2xl shadow-xl space-y-6 text-center">

        {/* Title and description */}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">مرحباً بك</h1>
          <p className="text-sm text-gray-500">اختر طريقة للمتابعة</p>
        </div>

        {/* Button list */}
        <div className="space-y-3 pt-2">

          {/* Login button */}
          <Link
            href="/auth/login"
            className="w-full flex items-center justify-center py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors shadow-sm cursor-pointer text-base shadow-xl hover:shadow-sm"
          >
            تسجيل الدخول
          </Link>

          {/* Create account button */}
          <Link
            href="/auth/register"
            className="w-full flex items-center justify-center py-3 px-4 border border-blue-600 text-blue-600 hover:bg-blue-50 font-medium rounded-xl transition-colors cursor-pointer text-base shadow-md hover:shadow-sm"
          >
            إنشاء حساب جديد
          </Link>

          <div className="relative my-5 flex items-center justify-center">
            <div className="border-t border-gray-200 w-full"></div>
            <span className="bg-white px-3 text-xs text-gray-400 absolute">أو</span>
          </div>

          {/* Captcha widget (needed only for the guest button) */}
          <div className="flex justify-center">
            <Turnstile
              ref={turnstileRef}
              siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
              onSuccess={(token) => setCaptchaToken(token)}
              onExpire={() => setCaptchaToken(null)}
              onError={() => setCaptchaToken(null)}
            />
          </div>

          {/* Log in as a guest */}
          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={guestLoading || !captchaToken}
            className="w-full flex items-center justify-center py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl disabled:opacity-50 transition-colors cursor-pointer text-base shadow-xl hover:shadow-lg"
          >
            {guestLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin"></span>
                جاري الدخول كضيف...
              </span>
            ) : (
              'المتابعة كضيف'
            )}
          </button>

        </div>

      </div>
    </div>
  );
}