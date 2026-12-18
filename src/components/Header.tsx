import { BookOpen, Download } from 'lucide-react';
import { ActiveTab, LanguageMode } from '../types/contact';
import { COPY } from '../utils/i18n';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onSaveAllContacts: () => void;
  onOpenGuide: () => void;
  lang: LanguageMode;
  totalContacts: number;
  pendingCount: number;
  isAdmin: boolean;
}

export function Header({
  activeTab,
  onSelectTab,
  onSaveAllContacts,
  onOpenGuide,
  lang,
  totalContacts,
  pendingCount,
  isAdmin,
}: HeaderProps) {
  const t = COPY[lang];

  const approvalsLabel =
    isAdmin && pendingCount > 0
      ? `${t.navApprovals} (${pendingCount})`
      : t.navApprovals;

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'directory', label: t.navDirectory },
    { id: 'blood', label: t.navBlood },
    { id: 'portal', label: t.navPortal },
    { id: 'approvals', label: approvalsLabel },
    { id: 'export', label: t.navExport },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
        <button
          type="button"
          onClick={() => onSelectTab('directory')}
          className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-teal-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          STAT 2nd Batch · JnU
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            title={lang === 'bn' ? 'ব্যবহার নির্দেশিকা' : 'User Guide'}
            aria-label={lang === 'bn' ? 'ব্যবহার নির্দেশিকা' : 'User Guide'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen
              className="w-4 h-4 text-teal-700 shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {lang === 'bn' ? 'নির্দেশিকা' : 'Guide'}
            </span>
          </button>

          <button
            type="button"
            onClick={onSaveAllContacts}
            disabled={totalContacts === 0}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">
              {lang === 'bn' ? 'সব সেভ' : 'Save All'}
            </span>
            <span className="hidden sm:inline">{t.saveAllVcf}</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row without horizontal scroll clipping */}
      <nav
        aria-label="Mobile"
        className="md:hidden flex flex-wrap items-center gap-x-3.5 gap-y-1 px-3 py-2 border-t border-slate-100 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 py-0.5 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-teal-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
