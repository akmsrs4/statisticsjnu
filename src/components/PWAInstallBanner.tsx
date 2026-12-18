import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Share2,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { LanguageMode } from '../types/contact';

interface PWAInstallBannerProps {
  lang: LanguageMode;
  onNotify?: (msg: string) => void;
}

const DISMISS_STORAGE_KEY = 'stat2_pwa_banner_dismissed_v1';

export function PWAInstallBanner({ lang, onNotify }: PWAInstallBannerProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof sessionStorage === 'undefined') return false;
    return sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  });
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        onNotify?.(
          lang === 'bn'
            ? 'অ্যাপটি আপনার ডিভাইসে ইনস্টল হয়েছে!'
            : 'App installed on your device!'
        );
        return;
      }
      if (outcome === 'dismissed') {
        return;
      }
    }
    setGuideOpen(true);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage access restrictions
    }
  };

  const handleCopyUrl = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
      onNotify?.(
        lang === 'bn' ? 'অ্যাপের লিংক কপি হয়েছে' : 'App link copied'
      );
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <>
      <div className="bg-emerald-950 text-white border-b border-emerald-900">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-900/90 border border-emerald-700/70 flex items-center justify-center shrink-0">
              <Smartphone
                className="w-4 h-4 text-amber-300"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  {lang === 'bn'
                    ? 'ফোনে STAT 2nd Batch অ্যাপ ইনস্টল করুন'
                    : 'Install STAT 2nd Batch App'}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-emerald-200/90 truncate">
                {lang === 'bn'
                  ? 'হোম স্ক্রিন শর্টকাট হিসেবে যুক্ত করে সহজে ও দ্রুত ডিরেক্টরি ব্যবহার করুন।'
                  : 'Add to your home screen for instant shortcut access.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'ইনস্টল (Install)' : 'Install App'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
              className="p-1.5 text-emerald-200 hover:text-white hover:bg-emerald-900 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Shortcut Install Guide Modal (fallback for iOS / iframe / non-prompt browsers) */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'bn'
                    ? 'মোবাইলে শর্টকাট অ্যাপ ইনস্টল গাইড'
                    : 'Install Mobile Shortcut Guide'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 leading-relaxed">
              {isIOS ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-teal-700" />
                    <span>
                      {lang === 'bn'
                        ? 'iPhone / iPad (Safari ব্রাউজার)'
                        : 'iPhone / iPad (Safari)'}
                    </span>
                  </p>
                  <p>
                    {lang === 'bn'
                      ? '১. নিচের Share আইকনে ট্যাপ করুন → ২. "Add to Home Screen" সিলেক্ট করে Add দিন।'
                      : '1. Tap the Share button in Safari → 2. Choose "Add to Home Screen" and tap Add.'}
                  </p>
                </div>
              ) : (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <p className="font-bold text-slate-900">
                    {lang === 'bn'
                      ? 'Android ফোনে (Chrome ব্রাউজার)'
                      : 'Android Phone (Google Chrome)'}
                  </p>
                  <p>
                    {lang === 'bn'
                      ? '১. ব্রাউজারের ডান দিকের উপরের ৩-ডট (⋮) মেনুতে ক্লিক করুন → ২. "Install app" বা "Add to Home screen" এ ক্লিক করুন।'
                      : '1. Tap the top-right 3-dot menu (⋮) → 2. Select "Install app" or "Add to Home screen".'}
                  </p>
                </div>
              )}

              <div className="p-3.5 bg-teal-50/60 border border-teal-200 rounded-xl space-y-2">
                <p className="text-slate-700">
                  {lang === 'bn'
                    ? 'ইনস্টল অপশন না দেখালে লিংকটি কপি করে সরাসরি ফোনের Chrome বা Safari ব্রাউজারে ওপেন করুন:'
                    : 'Copy the link below and open it directly in Chrome or Safari on your phone:'}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={
                      typeof window !== 'undefined' ? window.location.href : ''
                    }
                    className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-200 rounded-lg text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer shrink-0"
                  >
                    {copiedLink ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ lang }: { lang: LanguageMode }) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 text-amber-300 border border-slate-700 text-xs font-semibold rounded-lg shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন মোড · সংরক্ষিত তথ্য দেখাচ্ছে'
          : 'Offline mode · Showing saved data'}
      </span>
    </div>
  );
}
