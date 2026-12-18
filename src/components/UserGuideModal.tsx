import { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Loader2,
  Printer,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { LanguageMode } from '../types/contact';
import { downloadGuideAsPdf, getGuideContent } from '../utils/guideContent';

interface UserGuideModalProps {
  isOpen: boolean;
  lang: LanguageMode;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onPrintGuide: () => void;
}

export function UserGuideModal({
  isOpen,
  lang,
  onClose,
  onNotify,
  onPrintGuide,
}: UserGuideModalProps) {
  const [audienceFilter, setAudienceFilter] = useState<'all' | 'user' | 'admin'>(
    'all'
  );
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const guide = useMemo(() => getGuideContent(lang), [lang]);
  const visibleSections = useMemo(
    () =>
      audienceFilter === 'all'
        ? guide.sections
        : guide.sections.filter((s) => s.id === audienceFilter),
    [guide, audienceFilter]
  );

  if (!isOpen) return null;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadGuideAsPdf(lang);
      onNotify(
        lang === 'bn'
          ? 'ব্যবহার নির্দেশিকার PDF ডাউনলোড হয়েছে'
          : 'User Guide PDF downloaded'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'PDF ডাউনলোডে সমস্যা হয়েছে, প্রিন্ট বাটন ব্যবহার করে PDF সেভ করুন।'
          : 'Could not generate PDF directly. Please use Print / Save as PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'সহজ নির্দেশিকা' : 'Quick Guide'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {guide.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">{guide.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & PDF / Print Action Bar */}
        <div className="px-5 sm:px-6 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(
              [
                { id: 'all', bn: 'সবগুলো', en: 'All' },
                { id: 'user', bn: 'সাধারণ ব্যবহারকারী', en: 'General User' },
                { id: 'admin', bn: 'অ্যাডমিন ও পরিচালক', en: 'Admin & Coordinator' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAudienceFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  audienceFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? tab.bn : tab.en}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === 'bn' ? 'PDF ডাউনলোড করুন' : 'Download PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onPrintGuide}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* Written Guide Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
          {visibleSections.map((section) => {
            const Icon = section.id === 'user' ? Users : ShieldCheck;
            return (
              <section key={section.id} className="space-y-3.5">
                <div
                  className={`p-4 rounded-xl border ${
                    section.id === 'user'
                      ? 'bg-teal-50/70 border-teal-200'
                      : 'bg-emerald-50/70 border-emerald-200'
                  }`}
                >
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{section.badge}</span>
                  </div>
                  <h3 className="mt-1 text-base sm:text-lg font-bold text-slate-900">
                    {section.heading}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {section.intro}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {section.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-white border border-slate-200 rounded-xl space-y-1"
                    >
                      <h4 className="text-sm font-bold text-slate-900">
                        {step.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'লিখিত আকারে পড়ুন অথবা PDF ডাউনলোড করে মোবাইলে সংরক্ষণ করুন।'
              : 'Read online or download the PDF to save on your device.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer shrink-0"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
