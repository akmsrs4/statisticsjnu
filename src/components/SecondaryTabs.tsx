import React, { useRef } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  Droplets,
  FileSpreadsheet,
  Globe,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  BloodGroup,
  FriendContact,
  LanguageMode,
  SectorCategory,
} from '../types/contact';
import { formatFriendForClipboard } from '../utils/contacts';
import { COPY } from '../utils/i18n';

interface BloodBankViewProps {
  contacts: FriendContact[];
  selectedBlood: BloodGroup;
  onSelectBlood: (bg: BloodGroup) => void;
  onSelectFriend: (friend: FriendContact) => void;
  lang: LanguageMode;
  copiedKey: string | null;
  onCopy: (text: string, key: string, label: string) => void;
}

const BLOOD_GROUPS: BloodGroup[] = ['All', 'O+', 'B+', 'A+', 'AB+', 'O-', 'B-', 'A-', 'AB-'];

export function BloodBankView({
  contacts,
  selectedBlood,
  onSelectBlood,
  onSelectFriend,
  lang,
  copiedKey,
  onCopy,
}: BloodBankViewProps) {
  const t = COPY[lang];

  const counts = BLOOD_GROUPS.reduce<Record<string, number>>((acc, bg) => {
    acc[bg] =
      bg === 'All'
        ? contacts.length
        : contacts.filter((c) => c.bloodGroup === bg).length;
    return acc;
  }, {});

  const donors =
    selectedBlood === 'All'
      ? contacts
      : contacts.filter((c) => c.bloodGroup === selectedBlood);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.bloodBankTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.bloodBankSubtitle}</p>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
        {BLOOD_GROUPS.map((bg) => {
          const isActive = selectedBlood === bg;
          const count = counts[bg] ?? 0;
          return (
            <button
              key={bg}
              type="button"
              onClick={() => onSelectBlood(bg)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-red-700 border-red-700 text-white'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono font-bold text-sm">
                  {bg === 'All' ? t.allBlood : bg}
                </span>
                <Droplets
                  className={`w-3.5 h-3.5 ${isActive ? 'text-red-100' : 'text-red-600'}`}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`mt-1.5 text-xs font-mono tabular-nums ${
                  isActive ? 'text-red-100' : 'text-slate-500'
                }`}
              >
                {count} {t.donorsAvailable}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {donors.map((friend) => {
          const primaryPhone = friend.phones[0];
          return (
            <div
              key={friend.id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectFriend(friend)}
                  className="text-left cursor-pointer group min-w-0"
                >
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-teal-700 truncate">
                    {friend.name}
                  </h3>
                  <p className="text-xs text-teal-800 font-medium">
                    {friend.batchLabel}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                    {friend.workplaceFull}
                  </p>
                </button>
                <span className="font-mono text-sm font-bold text-red-700 tabular-nums shrink-0">
                  {friend.bloodGroup}
                </span>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                {primaryPhone && !primaryPhone.isIncomplete && primaryPhone.tel && (
                  <a
                    href={`tel:${primaryPhone.tel}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.call}</span>
                    <span className="font-mono tabular-nums opacity-90">
                      · {primaryPhone.display}
                    </span>
                  </a>
                )}

                {primaryPhone &&
                  !primaryPhone.isIncomplete &&
                  primaryPhone.whatsappDigits && (
                    <a
                      href={`https://wa.me/${primaryPhone.whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.whatsapp}</span>
                    </a>
                  )}

                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      formatFriendForClipboard(friend),
                      `blood-all-${friend.id}`,
                      friend.name
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === `blood-all-${friend.id}` ? (
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t.copyAll}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface WorkplacesViewProps {
  contacts: FriendContact[];
  lang: LanguageMode;
  onJumpToSector: (sector: SectorCategory, query?: string) => void;
}

const SECTORS: Exclude<SectorCategory, 'All'>[] = [
  'Banking & Finance',
  'Govt. & Civil Service',
  'Education & Research',
  'Corporate & Industry',
  'Abroad',
  'Other & Location',
];

export function WorkplacesView({
  contacts,
  lang,
  onJumpToSector,
}: WorkplacesViewProps) {
  const t = COPY[lang];

  const keyEmployers = [
    { label: 'Sonali Bank PLC', query: 'Sonali' },
    { label: 'Janata Bank PLC', query: 'Janata' },
    { label: 'Bangladesh Police', query: 'Police' },
    { label: 'Bangladesh Bureau of Statistics (BBS)', query: 'Bureau of Statistics' },
    { label: 'NBR / VAT & Tax', query: 'NBR' },
    { label: 'Schools & Colleges', query: 'School' },
    { label: 'Department of Environment', query: 'Environment' },
  ];

  const abroadFriends = contacts.filter((c) => c.isAbroad);

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.workplacesTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.workplacesSubtitle}</p>
      </div>

      {/* Sector cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SECTORS.map((sector) => {
          const list =
            sector === 'Abroad'
              ? abroadFriends
              : contacts.filter((c) => c.sector === sector);

          return (
            <div
              key={sector}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                    {sector === 'Abroad' ? (
                      <Globe className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    ) : (
                      <Building2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    )}
                    {sector}
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {list.length}
                  </span>
                </div>

                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {list.slice(0, 4).map((friend) => (
                    <li key={friend.id} className="truncate">
                      <span className="font-medium text-slate-900">
                        {friend.name}
                      </span>{' '}
                      <span aria-hidden="true">·</span> {friend.workplaceSummary}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onJumpToSector(sector)}
                className="w-full py-2 px-3 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                {lang === 'bn'
                  ? `${sector}-এ ${list.length} জন দেখুন`
                  : `View all ${list.length} in ${sector}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Notable Organizations */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-bold text-slate-900 mb-4">
          {lang === 'bn'
            ? 'উল্লেখযোগ্য প্রতিষ্ঠান অনুযায়ী দ্রুত ফিল্টার'
            : 'Quick Filter by Institution'}
        </h3>
        <div className="flex flex-wrap gap-2">
          {keyEmployers.map((emp) => {
            const count = contacts.filter((c) =>
              c.workplaceFull.toLowerCase().includes(emp.query.toLowerCase())
            ).length;
            return (
              <button
                key={emp.label}
                type="button"
                onClick={() => onJumpToSector('All', emp.query)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{emp.label}</span>
                <span className="font-mono text-teal-800 font-semibold tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface ExportViewProps {
  allContacts: FriendContact[];
  filteredContacts: FriendContact[];
  isAdmin: boolean;
  lang: LanguageMode;
  copiedKey: string | null;
  onCopy: (text: string, key: string, label: string) => void;
  onSaveAllVcf: () => void;
  onSaveFilteredVcf: () => void;
  onDownloadCsv: () => void;
  onUploadCsv: (csvText: string) => void | Promise<void>;
  hasCustomCsv: boolean;
  onResetCsv: () => void | Promise<void>;
}

export function ExportView({
  allContacts,
  filteredContacts,
  isAdmin,
  lang,
  copiedKey,
  onCopy,
  onSaveAllVcf,
  onSaveFilteredVcf,
  onDownloadCsv,
  onUploadCsv,
  hasCustomCsv,
  onResetCsv,
}: ExportViewProps) {
  const t = COPY[lang];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allEmails = allContacts
    .map((c) => c.email)
    .filter(Boolean)
    .join(', ');

  const allPhones = allContacts
    .flatMap((c) => c.phones.map((p) => `${c.name} (STAT 2nd Batch): ${p.display}`))
    .join('\n');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCsv(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.exportTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.exportSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* One-Click Save All Contacts */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {t.saveAllVcf}
              </h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                {t.exportAllDesc}
              </p>
            </div>
            <span className="font-mono text-lg font-bold text-teal-700 tabular-nums shrink-0">
              {allContacts.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSaveAllVcf}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {t.saveAllVcf} ({allContacts.length})
              </span>
            </button>

            {filteredContacts.length !== allContacts.length && (
              <button
                type="button"
                onClick={onSaveFilteredVcf}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t.exportFilteredBtn} ({filteredContacts.length})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Batch Copy & CSV */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            {lang === 'bn'
              ? 'সব ইমেইল ও নাম্বার একসাথে কপি'
              : 'Bulk Copy & Backup'}
          </h3>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onCopy(allEmails, 'bulk-emails', t.copyAllEmailsBtn)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'bulk-emails' ? (
                <Check className="w-4 h-4 text-teal-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{t.copyAllEmailsBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onCopy(allPhones, 'bulk-phones', t.copyAllPhonesBtn)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'bulk-phones' ? (
                <Check className="w-4 h-4 text-teal-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{t.copyAllPhonesBtn}</span>
            </button>

            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t.downloadCsvBtn}</span>
            </button>
          </div>
        </div>

        {/* Import Updated CSV (Admin & Super Admin ONLY) */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {t.uploadCsvTitle}
            </h3>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
              {lang === 'bn'
                ? 'শুধু অ্যাডমিন ও সুপার অ্যাডমিন'
                : 'Admin & Super Admin Only'}
            </span>
          </div>

          {isAdmin ? (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.uploadCsvDesc}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t.uploadCsvBtn}</span>
                </button>

                {hasCustomCsv && (
                  <button
                    type="button"
                    onClick={onResetCsv}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.resetCsvBtn}</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 leading-relaxed">
              {lang === 'bn'
                ? 'নতুন তালিকা আপলোড বা ডিরেক্টরি পরিবর্তন করা নিরাপত্তার কারণে ডাটাবেজ থেকে লক করা রয়েছে। শুধুমাত্র নির্ধারিত অ্যাডমিন এবং সুপার অ্যাডমিন এই অংশটি ব্যবহার করতে পারবেন।'
                : 'Uploading or modifying the contact list is locked at the database level and restricted strictly to Admins and the Super Admin.'}
            </p>
          )}
        </div>

        {/* Phase 2 Roadmap Notice */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="text-base font-bold">{t.phase2Title}</h3>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">{t.phase2Desc}</p>
        </div>
      </div>
    </section>
  );
}
