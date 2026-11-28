import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="text-xs text-[#a59b8c] py-2">
        اپلیکیشن هم‌اکنون به‌صورت مستقل و آفلاین روی دستگاه نصب شده است.
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-[#d49b4b] px-4 py-2.5 text-sm font-semibold text-[#141312] hover:bg-[#e0aa5d] transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>نصب نسخه آفلاین روی دستگاه (PWA)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-[#3c3731] bg-[#211e1b] px-4 py-2.5 text-sm font-medium text-[#ece6da] hover:bg-[#2a2622] transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>نصب آفلاین در آیفون و آیپد</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" dir="rtl">
            <div className="w-full max-w-sm rounded-xl border border-[#3a342c] bg-[#1a1816] p-5 text-[#ece6da] shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold">نصب روی صفحه اصلی iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a59b8c] hover:text-white cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#c7bfb2] leading-relaxed list-decimal list-inside">
                <li>دکمه اشتراک‌گذاری (Share) را در نوار مرورگر Safari لمس کنید.</li>
                <li>به پایین اسکرول کرده و گزینه «Add to Home Screen» را انتخاب کنید.</li>
                <li>برنامه به‌صورت کاملاً آفلاین و مستقل اجرا خواهد شد.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-lg bg-[#d49b4b] text-[#141312] font-semibold text-sm cursor-pointer"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-xs text-[#9c9283] leading-relaxed">
      مرورگر شما پس از بارگذاری کامل منابع محلی، امکان نصب آفلاین از طریق منوی مرورگر (Install App) را فراهم می‌کند.
    </p>
  );
};
