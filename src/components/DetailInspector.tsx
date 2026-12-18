import {
  Briefcase,
  Check,
  Copy,
  Droplets,
  ExternalLink,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  UserPlus,
  X,
} from 'lucide-react';
import { FriendContact, LanguageMode } from '../types/contact';
import {
  DEPARTMENT_NAME,
  DEPARTMENT_WEBSITE_URL,
  formatFriendForClipboard,
} from '../utils/contacts';
import { COPY } from '../utils/i18n';
import { Avatar } from './Avatar';

interface DetailInspectorProps {
  friend: FriendContact | null;
  lang: LanguageMode;
  copiedKey: string | null;
  onCopy: (text: string, key: string, label: string) => void;
  onSaveSingleVcf: (friend: FriendContact) => void;
  onRequestEdit: (friend: FriendContact) => void;
  onCloseMobile?: () => void;
  isDrawer?: boolean;
}

export function DetailInspector({
  friend,
  lang,
  copiedKey,
  onCopy,
  onSaveSingleVcf,
  onRequestEdit,
  onCloseMobile,
  isDrawer = false,
}: DetailInspectorProps) {
  const t = COPY[lang];

  if (!friend) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
        <p className="text-sm text-slate-500">{t.selectFriendHint}</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header strip */}
      <div className="p-6 border-b border-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <Avatar
              name={friend.name}
              initials={friend.initials}
              photoUrl={friend.photoUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 leading-snug break-words">
                {friend.name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                <span className="font-semibold text-teal-800">
                  {friend.batchLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{friend.sector}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  #{String(friend.serial).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>

          {isDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.close}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <a
            href={DEPARTMENT_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-teal-700 hover:underline"
          >
            <span>{DEPARTMENT_NAME}</span>
            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => onRequestEdit(friend)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="w-3 h-3" aria-hidden="true" />
            <span>{t.editProfile}</span>
          </button>
        </div>
      </div>

      {/* Body details */}
      <div className="p-6 space-y-5">
        {/* Workplace */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
              {t.workplaceLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                onCopy(
                  friend.workplaceFull,
                  `${friend.id}-workplace`,
                  t.workplaceLabel
                )
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === `${friend.id}-workplace` ? (
                <Check className="w-3.5 h-3.5 text-teal-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{t.copyWorkplace}</span>
            </button>
          </div>
          <div className="text-sm text-slate-900 leading-relaxed space-y-0.5">
            {friend.workplaceLines.map((line, idx) => (
              <p key={idx} className={idx === 0 ? 'font-medium' : 'text-slate-600'}>
                {line}
              </p>
            ))}
          </div>
        </div>

        {/* Phone & WhatsApp */}
        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              {t.mobileLabel} & {t.whatsappLabel}
            </span>
          </div>

          <div className="space-y-3">
            {friend.phones.map((phone, idx) => (
              <div
                key={`${phone.raw}-${idx}`}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                      {phone.display}
                    </p>
                    <p className="text-xs text-slate-500">
                      WhatsApp:{' '}
                      <span className="font-mono tabular-nums">
                        {phone.isIncomplete ? phone.raw : phone.whatsappDisplay}
                      </span>
                      {' · '}
                      {phone.countryLabel}
                    </p>
                  </div>
                  {idx === 0 && (
                    <button
                      type="button"
                      onClick={() => onSaveSingleVcf(friend)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.saveVcf}</span>
                    </button>
                  )}
                </div>

                {phone.isIncomplete ? (
                  <p className="text-xs text-amber-700">{t.incompleteNumberNote}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  {!phone.isIncomplete && phone.tel && (
                    <a
                      href={`tel:${phone.tel}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.call}</span>
                    </a>
                  )}

                  {!phone.isIncomplete && phone.whatsappDigits && (
                    <a
                      href={`https://wa.me/${phone.whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.whatsapp}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        phone.display,
                        `${friend.id}-mob-${idx}`,
                        t.mobileLabel
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === `${friend.id}-mob-${idx}` ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{t.copyMobile}</span>
                  </button>

                  {!phone.isIncomplete && phone.whatsappDisplay && (
                    <button
                      type="button"
                      onClick={() =>
                        onCopy(
                          phone.whatsappDisplay,
                          `${friend.id}-wa-${idx}`,
                          t.whatsappLabel
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedKey === `${friend.id}-wa-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-teal-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{t.copyWhatsapp}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Email */}
        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              {t.emailLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={`mailto:${friend.email}`}
              className="text-sm font-mono text-slate-900 hover:text-teal-700 underline decoration-slate-300 underline-offset-2 break-all"
            >
              {friend.email || '—'}
            </a>
            {friend.email && (
              <button
                type="button"
                onClick={() =>
                  onCopy(friend.email, `${friend.id}-email`, t.emailLabel)
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === `${friend.id}-email` ? (
                  <Check className="w-3.5 h-3.5 text-teal-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{t.copyEmail}</span>
              </button>
            )}
          </div>
        </div>

        {/* Facebook Profile */}
        <div className="border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-slate-500">
              {t.facebookLabel}
            </span>
          </div>
          {friend.facebookUrl ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={friend.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline truncate max-w-[210px]"
              >
                <span className="truncate">{friend.facebookUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <button
                type="button"
                onClick={() =>
                  onCopy(
                    friend.facebookUrl,
                    `${friend.id}-fb`,
                    t.facebookLabel
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === `${friend.id}-fb` ? (
                  <Check className="w-3.5 h-3.5 text-teal-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{t.copyFacebook}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestEdit(friend)}
              className="text-xs text-teal-700 hover:underline font-medium cursor-pointer"
            >
              +{' '}
              {lang === 'bn'
                ? 'ফেসবুক ও ছবির লিংক যোগ করুন'
                : 'Add Facebook & Photo Link'}
            </button>
          )}
        </div>

        {/* Blood Group */}
        <div className="border-t border-slate-100 pt-4 flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Droplets className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
            {t.bloodLabel}
          </span>
          <span className="text-sm font-mono font-bold text-red-700 tabular-nums">
            {friend.bloodGroup}
          </span>
        </div>

        {/* Primary profile actions */}
        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onCopy(
                  formatFriendForClipboard(friend),
                  `${friend.id}-all`,
                  friend.name
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === `${friend.id}-all` ? (
                <Check className="w-4 h-4 text-teal-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{t.copyAll}</span>
            </button>

            <button
              type="button"
              onClick={() => onSaveSingleVcf(friend)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.saveVcf}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {lang === 'bn'
              ? 'সেভ করলে ফোনের কন্টাক্টে ছবি, কর্মস্থল, ফেসবুক ও "STAT 2nd Batch" ট্যাগ যুক্ত হবে — তাই ফোনের কন্টাক্টে STAT 2nd Batch লিখে সার্চ করলেই সহজে খুঁজে পাবেন।'
              : 'Saving includes photo, workplace, Facebook link, and the "STAT 2nd Batch" tag so searching STAT 2nd Batch in your phone Contacts finds them instantly.'}
          </p>
        </div>
      </div>
    </div>
  );
}
