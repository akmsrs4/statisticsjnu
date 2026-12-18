import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  UserPlus,
} from 'lucide-react';
import { FriendContact, LanguageMode, ViewMode } from '../types/contact';
import { formatFriendForClipboard } from '../utils/contacts';
import { COPY } from '../utils/i18n';
import { Avatar } from './Avatar';

interface DirectoryViewsProps {
  friends: FriendContact[];
  viewMode: ViewMode;
  selectedId: string | null;
  onSelectFriend: (friend: FriendContact) => void;
  onRequestEdit: (friend: FriendContact) => void;
  lang: LanguageMode;
  copiedKey: string | null;
  onCopy: (text: string, key: string, label: string) => void;
  onSaveSingleVcf: (friend: FriendContact) => void;
  onResetFilters: () => void;
}

export function DirectoryViews({
  friends,
  viewMode,
  selectedId,
  onSelectFriend,
  onRequestEdit,
  lang,
  copiedKey,
  onCopy,
  onSaveSingleVcf,
  onResetFilters,
}: DirectoryViewsProps) {
  const t = COPY[lang];

  if (friends.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <h3 className="text-base font-semibold text-slate-900">{t.emptyTitle}</h3>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          {t.emptyDesc}
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.resetFilters}
        </button>
      </div>
    );
  }

  if (viewMode === 'cards') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {friends.map((friend) => {
          const primaryPhone = friend.phones[0];
          const isSelected = selectedId === friend.id;

          return (
            <article
              key={friend.id}
              className={`bg-white border rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'border-teal-700 ring-1 ring-teal-700/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectFriend(friend)}
                    className="flex items-start gap-3 text-left group cursor-pointer min-w-0"
                  >
                    <Avatar
                      name={friend.name}
                      initials={friend.initials}
                      photoUrl={friend.photoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-teal-700 transition-colors leading-snug">
                        {friend.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
                        <span className="font-semibold text-teal-800">
                          {friend.batchLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{friend.sector}</span>
                      </div>
                    </div>
                  </button>

                  <span className="text-xs font-mono font-bold text-red-700 tabular-nums shrink-0 pt-0.5">
                    {friend.bloodGroup}
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-700 line-clamp-2 leading-relaxed">
                  {friend.workplaceFull}
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500 shrink-0 pt-0.5">
                      {t.mobileLabel}:
                    </span>
                    <div className="flex items-center justify-end gap-1.5 flex-wrap min-w-0">
                      <span className="font-mono font-medium text-slate-900 tabular-nums break-all text-right">
                        {friend.phones.map((p) => p.display).join(' / ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSaveSingleVcf(friend)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" aria-hidden="true" />
                        <span>{t.savePhoneShort}</span>
                      </button>
                    </div>
                  </div>
                  {primaryPhone && !primaryPhone.isIncomplete && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">WhatsApp:</span>
                      <span className="font-mono text-slate-700 tabular-nums break-all text-right">
                        {primaryPhone.whatsappDisplay}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500 shrink-0 pt-0.5">Email:</span>
                    <div className="flex items-center justify-end gap-1 min-w-0">
                      {friend.email ? (
                        <>
                          <a
                            href={`mailto:${friend.email}`}
                            className="font-mono text-slate-700 hover:text-teal-700 break-all text-right leading-snug"
                          >
                            {friend.email}
                          </a>
                          <button
                            type="button"
                            title={t.copyEmail}
                            onClick={() =>
                              onCopy(
                                friend.email,
                                `card-inline-email-${friend.id}`,
                                t.emailLabel
                              )
                            }
                            className="p-0.5 text-slate-400 hover:text-teal-700 rounded shrink-0 cursor-pointer"
                          >
                            {copiedKey === `card-inline-email-${friend.id}` ? (
                              <Check className="w-3 h-3 text-teal-700" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </>
                      ) : (
                        <span className="font-mono text-slate-400">—</span>
                      )}
                    </div>
                  </div>
                  {friend.facebookUrl && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Facebook:</span>
                      <a
                        href={friend.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                      >
                        <span>{t.openFacebook}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                {friend.phones
                  .filter((p) => !p.isIncomplete && p.tel)
                  .map((p, idx) => (
                    <a
                      key={`card-call-${idx}`}
                      href={`tel:${p.tel}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {friend.phones.filter((x) => !x.isIncomplete && x.tel)
                          .length > 1
                          ? `${t.call} (${idx + 1})`
                          : t.call}
                      </span>
                    </a>
                  ))}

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

                {primaryPhone && (
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        primaryPhone.display,
                        `card-mob-${friend.id}`,
                        t.mobileLabel
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === `card-mob-${friend.id}` ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{t.copyMobile}</span>
                  </button>
                )}

                {friend.email && (
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        friend.email,
                        `card-email-${friend.id}`,
                        t.emailLabel
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === `card-email-${friend.id}` ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    <span>{t.copyEmail}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      formatFriendForClipboard(friend),
                      `card-all-${friend.id}`,
                      friend.name
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === `card-all-${friend.id}` ? (
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t.copyAll}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRequestEdit(friend)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.editProfile}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSaveSingleVcf(friend)}
                  title={t.saveVcf}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t.saveVcf}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {/* Mobile-first clean list cards when Table mode is active on small screens (prevents horizontal cut-off) */}
      <div className="md:hidden space-y-3">
        {friends.map((friend) => {
          const primaryPhone = friend.phones[0];
          const isSelected = selectedId === friend.id;

          return (
            <article
              key={`mob-${friend.id}`}
              className={`bg-white border rounded-xl p-4 space-y-3 transition-colors ${
                isSelected
                  ? 'border-teal-700 ring-1 ring-teal-700/20'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectFriend(friend)}
                  className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <Avatar
                    name={friend.name}
                    initials={friend.initials}
                    photoUrl={friend.photoUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        #{String(friend.serial).padStart(2, '0')}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug break-words">
                        {friend.name}
                      </h3>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-teal-800 font-medium">
                      <span>{friend.batchLabel}</span>
                      {friend.facebookUrl && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <a
                            href={friend.facebookUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-blue-700 hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>FB</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <span className="font-mono text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded tabular-nums shrink-0">
                  {friend.bloodGroup}
                </span>
              </div>

              <div className="text-xs text-slate-700 leading-relaxed break-words">
                <span className="font-medium text-slate-900">
                  {friend.workplaceFull}
                </span>
                <span className="text-slate-400 mx-1.5">·</span>
                <span className="text-slate-500">{friend.sector}</span>
              </div>

              {/* Phones */}
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {friend.phones.map((phone, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 flex-wrap"
                  >
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {phone.display}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!phone.isIncomplete && phone.tel && (
                        <a
                          href={`tel:${phone.tel}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded transition-colors whitespace-nowrap"
                        >
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'bn' ? 'কল' : 'Call'}</span>
                        </a>
                      )}
                      {!phone.isIncomplete && phone.whatsappDigits && (
                        <a
                          href={`https://wa.me/${phone.whatsappDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3 h-3" aria-hidden="true" />
                          <span>WA</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onCopy(
                            phone.display,
                            `mob-tbl-num-${friend.id}-${idx}`,
                            t.mobileLabel
                          )
                        }
                        className="p-1.5 text-slate-500 hover:text-teal-700 bg-slate-50 border border-slate-200 rounded cursor-pointer"
                        title={t.copyMobile}
                      >
                        {copiedKey === `mob-tbl-num-${friend.id}-${idx}` ? (
                          <Check className="w-3.5 h-3.5 text-teal-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Full Email (never truncated) */}
              {friend.email && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-start gap-1.5 min-w-0 flex-1">
                    <Mail
                      className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <a
                      href={`mailto:${friend.email}`}
                      className="font-mono text-xs text-slate-800 hover:text-teal-700 break-all leading-snug"
                    >
                      {friend.email}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        friend.email,
                        `mob-tbl-email-${friend.id}`,
                        t.emailLabel
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded shrink-0 cursor-pointer"
                  >
                    {copiedKey === `mob-tbl-email-${friend.id}` ? (
                      <Check className="w-3 h-3 text-teal-700" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                </div>
              )}

              {/* Bottom quick actions */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                {primaryPhone && (
                  <button
                    type="button"
                    onClick={() => onSaveSingleVcf(friend)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.savePhoneShort}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onRequestEdit(friend)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.editProfile}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      formatFriendForClipboard(friend),
                      `mob-tbl-all-${friend.id}`,
                      friend.name
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                >
                  {copiedKey === `mob-tbl-all-${friend.id}` ? (
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t.copyAll}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop / Tablet Table (balanced widths so full email & actions fit without clipping) */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-3 pr-2 whitespace-nowrap w-10">#</th>
                <th className="py-3 px-2.5 whitespace-nowrap">{t.colName}</th>
                <th className="py-3 px-2.5 whitespace-nowrap">
                  {t.colWorkplace}
                </th>
                <th className="py-3 px-2 whitespace-nowrap text-center w-12">
                  {t.colBlood}
                </th>
                <th className="py-3 px-2.5 whitespace-nowrap">
                  {t.colPhoneWhatsapp}
                </th>
                <th className="py-3 px-2.5 whitespace-nowrap">{t.colEmail}</th>
                <th className="py-3 pl-2 pr-3 whitespace-nowrap text-right">
                  {t.colActions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {friends.map((friend) => {
                const isSelected = selectedId === friend.id;

                return (
                  <tr
                    key={friend.id}
                    tabIndex={0}
                    onClick={() => onSelectFriend(friend)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectFriend(friend);
                      }
                    }}
                    className={`transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <td className="py-3 pl-3 pr-2 font-mono text-xs text-slate-400 tabular-nums align-top">
                      {String(friend.serial).padStart(2, '0')}
                    </td>

                    <td className="py-3 px-2.5 align-top min-w-[165px]">
                      <div className="flex items-start gap-2">
                        <Avatar
                          name={friend.name}
                          initials={friend.initials}
                          photoUrl={friend.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 text-xs sm:text-sm leading-snug">
                            {friend.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-teal-800 font-medium whitespace-nowrap">
                            <span>{friend.batchLabel}</span>
                            {friend.facebookUrl && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <a
                                  href={friend.facebookUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-blue-700 hover:underline inline-flex items-center gap-0.5"
                                >
                                  <span>FB</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-2.5 align-top min-w-[130px] max-w-[180px]">
                      <div className="text-slate-800 text-xs line-clamp-2 leading-snug">
                        {friend.workplaceFull}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                        {friend.sector}
                      </div>
                    </td>

                    <td className="py-3 px-2 align-top text-center">
                      <span className="font-mono text-xs font-bold text-red-700 tabular-nums whitespace-nowrap">
                        {friend.bloodGroup}
                      </span>
                    </td>

                    <td
                      className="py-3 px-2.5 align-top min-w-[185px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-1.5">
                        {friend.phones.map((phone, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1 flex-wrap"
                          >
                            <span className="font-mono text-xs text-slate-900 tabular-nums mr-0.5">
                              {phone.display}
                            </span>
                            {!phone.isIncomplete && phone.tel && (
                              <a
                                href={`tel:${phone.tel}`}
                                title={`${t.call}: ${phone.display}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded transition-colors whitespace-nowrap"
                              >
                                <Phone className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'bn' ? 'কল' : 'Call'}</span>
                              </a>
                            )}
                            {!phone.isIncomplete && phone.whatsappDigits && (
                              <a
                                href={`https://wa.me/${phone.whatsappDigits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.whatsapp}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors whitespace-nowrap"
                              >
                                <MessageCircle
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                <span>WA</span>
                              </a>
                            )}
                            <button
                              type="button"
                              title={t.copyMobile}
                              onClick={() =>
                                onCopy(
                                  phone.display,
                                  `tbl-mob-${friend.id}-${idx}`,
                                  t.mobileLabel
                                )
                              }
                              className="p-1 text-slate-400 hover:text-teal-700 rounded transition-colors cursor-pointer"
                            >
                              {copiedKey === `tbl-mob-${friend.id}-${idx}` ? (
                                <Check className="w-3.5 h-3.5 text-teal-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {idx === 0 && (
                              <button
                                type="button"
                                title={t.saveVcf}
                                onClick={() => onSaveSingleVcf(friend)}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <UserPlus className="w-3 h-3" />
                                <span>{t.savePhoneShort}</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>

                    <td
                      className="py-3 px-2.5 align-top min-w-[175px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {friend.email ? (
                        <div className="flex items-start gap-1">
                          <a
                            href={`mailto:${friend.email}`}
                            className="font-mono text-xs text-slate-700 hover:text-teal-700 break-all leading-snug"
                          >
                            {friend.email}
                          </a>
                          <button
                            type="button"
                            title={t.copyEmail}
                            onClick={() =>
                              onCopy(
                                friend.email,
                                `tbl-email-${friend.id}`,
                                t.emailLabel
                              )
                            }
                            className="p-0.5 text-slate-400 hover:text-teal-700 rounded transition-colors shrink-0 cursor-pointer"
                          >
                            {copiedKey === `tbl-email-${friend.id}` ? (
                              <Check className="w-3.5 h-3.5 text-teal-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    <td
                      className="py-3 pl-2 pr-3 align-top text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title={t.editProfile}
                          onClick={() => onRequestEdit(friend)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>
                            {lang === 'bn' ? 'আপডেট' : 'Edit'}
                          </span>
                        </button>

                        <button
                          type="button"
                          title={t.copyAll}
                          onClick={() =>
                            onCopy(
                              formatFriendForClipboard(friend),
                              `tbl-all-${friend.id}`,
                              friend.name
                            )
                          }
                          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          {copiedKey === `tbl-all-${friend.id}` ? (
                            <Check className="w-3.5 h-3.5 text-teal-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
