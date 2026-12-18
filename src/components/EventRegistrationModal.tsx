import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  LogIn,
  Minus,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { submitEventRsvp } from '../services/directoryService';
import {
  BatchEventDoc,
  EventCategoryOption,
  EventCategorySelection,
  EventRsvpDoc,
  FriendContact,
  LanguageMode,
  PublicEventAttendeeDoc,
} from '../types/contact';

interface EventRegistrationModalProps {
  event: BatchEventDoc;
  user: User | null;
  contacts: FriendContact[];
  existingRsvp: EventRsvpDoc | null;
  publicAttendees: PublicEventAttendeeDoc[];
  initialStatus?: 'going' | 'maybe' | 'not_going';
  lang: LanguageMode;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
  onRegistered?: (code: string, mobile: string) => void;
  onClose: () => void;
}

export function EventRegistrationModal({
  event,
  user,
  contacts,
  existingRsvp,
  publicAttendees,
  initialStatus,
  lang,
  onSignIn,
  onNotify,
  onRegistered,
  onClose,
}: EventRegistrationModalProps) {
  const categories: EventCategoryOption[] = useMemo(() => {
    if (event.categories && event.categories.length > 0) {
      return event.categories;
    }
    return [
      {
        id: 'cat_member',
        label: lang === 'bn' ? 'ব্যাচের বন্ধু (সদস্য)' : 'Batch Member',
        fee: event.feeAmount || 0,
      },
      {
        id: 'cat_guest',
        label: lang === 'bn' ? 'পরিবার / অতিথি' : 'Family / Guest',
        fee: event.feeAmount || 0,
      },
    ];
  }, [event.categories, event.feeAmount, lang]);

  const [rsvpStatus, setRsvpStatus] = useState<'going' | 'maybe' | 'not_going'>(
    initialStatus || existingRsvp?.status || 'going'
  );
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regWorkplace, setRegWorkplace] = useState('');
  const [regMemberId, setRegMemberId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [rsvpNote, setRsvpNote] = useState('');
  const [rsvpSaving, setRsvpSaving] = useState(false);
  const [lastIssuedCode, setLastIssuedCode] = useState<string | null>(
    existingRsvp?.registrationCode || null
  );
  const [copiedCode, setCopiedCode] = useState(false);

  // Sync counts when event or existingRsvp changes
  useEffect(() => {
    const initial: Record<string, number> = {};
    categories.forEach((cat, idx) => {
      const saved = existingRsvp?.categorySelections?.find(
        (s) => s.id === cat.id
      );
      if (saved) {
        initial[cat.id] = saved.count;
      } else if (existingRsvp && idx === 0) {
        initial[cat.id] = existingRsvp.guests || 1;
      } else {
        initial[cat.id] = idx === 0 ? 1 : 0;
      }
    });
    setCounts(initial);
  }, [categories, existingRsvp]);

  // Auto-fill from Gmail + Directory when logged in, or from existingRsvp
  useEffect(() => {
    const matchedFriend =
      user?.email && user.emailVerified
        ? contacts.find(
            (c) => c.email.toLowerCase() === user.email!.toLowerCase()
          )
        : undefined;

    const defaultPhone =
      matchedFriend?.phones.find((p) => !p.isIncomplete)?.display ||
      matchedFriend?.rawPhone ||
      '';
    const defaultMemberId = matchedFriend
      ? `STAT2-${String(matchedFriend.serial).padStart(3, '0')}`
      : '';

    if (existingRsvp) {
      setRsvpStatus(initialStatus || existingRsvp.status);
      setRegName(existingRsvp.attendeeName || matchedFriend?.name || '');
      setRegMobile(existingRsvp.attendeeMobile || defaultPhone);
      setRegWorkplace(
        existingRsvp.attendeeWorkplace || matchedFriend?.workplaceSummary || ''
      );
      setRegMemberId(existingRsvp.memberId || defaultMemberId);
      setRegEmail(existingRsvp.attendeeEmail || user?.email || '');
      setRsvpNote(existingRsvp.note || '');
      setLastIssuedCode(existingRsvp.registrationCode || null);
    } else if (user && user.emailVerified) {
      setRsvpStatus(initialStatus || 'going');
      setRegName(
        matchedFriend?.name ||
          user.displayName ||
          user.email?.split('@')[0] ||
          ''
      );
      setRegMobile(defaultPhone);
      setRegWorkplace(matchedFriend?.workplaceSummary || '');
      setRegMemberId(defaultMemberId);
      setRegEmail(user.email || '');
      setRsvpNote('');
      setLastIssuedCode(null);
    } else {
      setRsvpStatus(initialStatus || 'going');
    }
  }, [user, contacts, existingRsvp, initialStatus]);

  const totalGuests = useMemo(() => {
    if (rsvpStatus === 'not_going') return 0;
    const sum = Object.values(counts).reduce((acc, n) => acc + (n || 0), 0);
    return Math.max(1, Math.min(20, sum));
  }, [counts, rsvpStatus]);

  const totalFee = useMemo(() => {
    if (rsvpStatus === 'not_going') return 0;
    return categories.reduce(
      (sum, cat) => sum + (counts[cat.id] || 0) * (cat.fee || 0),
      0
    );
  }, [categories, counts, rsvpStatus]);

  const handleAdjustCount = (catId: string, delta: number) => {
    setCounts((prev) => {
      const current = prev[catId] || 0;
      const next = Math.max(0, Math.min(20, current + delta));
      const updated = { ...prev, [catId]: next };
      const sum = Object.values(updated).reduce((a, b) => a + b, 0);
      if (sum < 1) return prev;
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regMobile.trim()) {
      onNotify(
        lang === 'bn'
          ? 'আপনার পূর্ণ নাম এবং মোবাইল নম্বর দেওয়া আবশ্যক'
          : 'Full name and mobile number are required'
      );
      return;
    }
    if (regMobile.replace(/\D/g, '').length < 7) {
      onNotify(
        lang === 'bn'
          ? 'সঠিক মোবাইল নম্বর দিন (কমপক্ষে ৭টি সংখ্যা)।'
          : 'Please enter a valid mobile number (at least 7 digits).'
      );
      return;
    }

    const categorySelections: EventCategorySelection[] = categories.map((c) => ({
      id: c.id,
      label: c.label,
      fee: c.fee,
      count: rsvpStatus === 'not_going' ? 0 : counts[c.id] || 0,
    }));

    setRsvpSaving(true);
    try {
      const res = await submitEventRsvp(user, {
        event,
        attendeeName: regName,
        mobileNumber: regMobile,
        email: regEmail,
        workplace: regWorkplace,
        memberId: regMemberId,
        status: rsvpStatus,
        guests: totalGuests,
        categorySelections,
        totalFee,
        note: rsvpNote,
        existingRsvp,
      });
      setLastIssuedCode(res.registrationCode);
      onRegistered?.(res.registrationCode, regMobile);
      onNotify(
        lang === 'bn'
          ? `নিবন্ধন জমা হয়েছে! আপনার কোড: ${res.registrationCode}`
          : `Submitted! Your code: ${res.registrationCode}`
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'নিবন্ধন জমা দিতে সমস্যা হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not submit registration. Please try again.'
      );
    } finally {
      setRsvpSaving(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
      onNotify(
        lang === 'bn' ? `কোড ${code} কপি হয়েছে` : `Copied code ${code}`
      );
    } catch {
      // ignore clipboard errors
    }
  };

  const goingAttendees = useMemo(
    () =>
      publicAttendees.filter(
        (a) => a.status === 'going' && a.approvalStatus !== 'rejected'
      ),
    [publicAttendees]
  );

  const goingPeopleCount = useMemo(
    () => goingAttendees.reduce((sum, a) => sum + (a.guests || 1), 0),
    [goingAttendees]
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
              {lang === 'bn'
                ? 'অংশগ্রহণ ও উপস্থিতি নিবন্ধন'
                : 'Participation & Attendance Registration'}
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {event.title}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'bn' ? 'তারিখ:' : 'Date:'} {event.eventDate} ·{' '}
              {lang === 'bn' ? 'স্থান:' : 'Venue:'} {event.venue}
              {event.managerName && (
                <>
                  {' · '}
                  {lang === 'bn' ? 'পরিচালক:' : 'Coordinator:'}{' '}
                  {event.managerName}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Gmail Auto-fill notice / optional login */}
          {user && user.emailVerified ? (
            <div className="px-3.5 py-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'জিমেইল লগইন সংযুক্ত — আপনার নাম ও ডিরেক্টরির তথ্য অটোমেটিক পূরণ করা হয়েছে।'
                  : 'Signed in with Gmail — your name and directory details have been pre-filled.'}
              </span>
            </div>
          ) : (
            <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
              <span>
                {lang === 'bn'
                  ? 'লগইন ছাড়াই সরাসরি আবেদন করতে পারবেন। চাইলে জিমেইল লগইন করলে নাম ও মোবাইল অটোমেটিক চলে আসবে।'
                  : 'You can submit without signing in, or sign in with Google to auto-fill your name and mobile.'}
              </span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'গুগল দিয়ে লগইন' : 'Sign in with Google'}
                </span>
              </button>
            </div>
          )}

          {/* Issued Registration Code banner */}
          {lastIssuedCode && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-emerald-950">
                  {lang === 'bn'
                    ? 'আপনার নিবন্ধন কোড (অবস্থা যাচাইয়ের জন্য সংরক্ষণ করুন):'
                    : 'Your Registration Code (save to check approval & payment):'}
                </p>
                <p className="text-lg font-mono font-bold text-emerald-800">
                  {lastIssuedCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(lastIssuedCode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer self-start sm:self-auto"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{lang === 'bn' ? 'কোড কপি করুন' : 'Copy Code'}</span>
              </button>
            </div>
          )}

          {event.status === 'open' ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Attendance choice */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  {lang === 'bn'
                    ? 'আপনার উপস্থিতির সিদ্ধান্ত নির্বাচন করুন:'
                    : 'Will you attend this event?'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'going', bn: 'হ্যাঁ, উপস্থিত হব', en: 'Yes, Going' },
                      { id: 'maybe', bn: 'সম্ভাব্য (হতে পারে)', en: 'Maybe' },
                      {
                        id: 'not_going',
                        bn: 'উপস্থিত হব না',
                        en: 'Not Going',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRsvpStatus(opt.id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        rsvpStatus === opt.id
                          ? opt.id === 'not_going'
                            ? 'bg-slate-800 text-white border-slate-800'
                            : 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lang === 'bn' ? opt.bn : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category & Guest Counter Box matching Screenshot 2 */}
              {rsvpStatus !== 'not_going' && (
                <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900">
                      <Users
                        className="w-4 h-4 text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {lang === 'bn'
                          ? 'কতজন অংশগ্রহণ করবেন? (সংখ্যা নির্বাচন করুন)'
                          : 'How many people will attend?'}
                      </span>
                    </p>
                    <span className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md font-mono tabular-nums">
                      {lang === 'bn'
                        ? `মোট: ${totalGuests} জন`
                        : `Total: ${totalGuests}`}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {categories.map((cat) => {
                      const cnt = counts[cat.id] || 0;
                      return (
                        <div
                          key={cat.id}
                          className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-slate-900">
                              {cat.label}
                            </p>
                            <p className="text-xs font-semibold text-emerald-700 mt-0.5 font-mono">
                              {cat.fee === 0
                                ? lang === 'bn'
                                  ? 'বিনামূল্যে (৳০)'
                                  : 'Free (৳0)'
                                : `৳${cat.fee.toLocaleString()} / ${
                                    lang === 'bn' ? 'জন' : 'person'
                                  }`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAdjustCount(cat.id, -1)}
                              aria-label={`Decrease ${cat.label}`}
                              className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-9 text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
                              {cnt}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCount(cat.id, 1)}
                              aria-label={`Increase ${cat.label}`}
                              className="w-8 h-8 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 flex items-center justify-center text-emerald-800 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs sm:text-sm font-bold">
                    <span className="text-slate-800 font-mono tabular-nums">
                      {lang === 'bn'
                        ? `মোট অংশগ্রহণকারী: ${totalGuests} জন`
                        : `Total Attendees: ${totalGuests}`}
                    </span>
                    <span className="text-emerald-700 font-mono tabular-nums">
                      {totalFee === 0
                        ? lang === 'bn'
                          ? '৳০ (ফ্রি / ফি প্রযোজ্য নয়)'
                          : '৳0 (Free)'
                        : `৳${totalFee.toLocaleString()}`}
                    </span>
                  </div>
                </div>
              )}

              {/* Form Fields matching Screenshot 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'আবেদনকারীর পূর্ণ নাম *'
                      : 'Applicant Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'আপনার নাম লিখুন' : 'Enter your full name'
                    }
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'ঠিকানা / কর্মস্থল'
                      : 'Address / Workplace'}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={regWorkplace}
                    onChange={(e) => setRegWorkplace(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'কর্মস্থল বা এলাকা' : 'Workplace / City'
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'ব্যাচ / সদস্য আইডি (যদি থাকে)'
                      : 'Batch / Member ID (Optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={regMemberId}
                    onChange={(e) => setRegMemberId(e.target.value)}
                    placeholder="STAT2-001"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                  </label>
                  <input
                    type="email"
                    maxLength={150}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn'
                    ? 'বিশেষ কোনো মন্তব্য (যদি থাকে)'
                    : 'Special Note / Payment Ref (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={rsvpNote}
                  onChange={(e) => setRsvpNote(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যাতায়াত, খাবারের বিশেষ অনুরোধ বা বিকাশ/নগদ রেফারেন্স...'
                      : 'Transport, food preference, or payment reference...'
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={rsvpSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {rsvpSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {lang === 'bn'
                      ? 'উপস্থিতি নিবন্ধন জমা দিন'
                      : 'Submit Registration'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <p className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
              {lang === 'bn'
                ? 'এই অনুষ্ঠানের অনলাইন নিবন্ধন আপাতত বন্ধ রয়েছে।'
                : 'Registration for this event is currently closed.'}
            </p>
          )}

          {/* Public Non-PII Confirmed Friends Summary */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <h4 className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
              <Users className="w-4 h-4 text-emerald-800" />
              <span>
                {lang === 'bn'
                  ? `অংশগ্রহণকারী বন্ধুরা (${goingAttendees.length}টি আবেদন · মোট ${goingPeopleCount} জন)`
                  : `Registered Friends (${goingAttendees.length} entries · ${goingPeopleCount} people)`}
              </span>
            </h4>
            {goingAttendees.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'এখনো কেউ নিবন্ধন করেননি।'
                  : 'No registrations yet.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {goingAttendees.map((a) => (
                  <span
                    key={a.rsvpId}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
                  >
                    <span className="font-medium">{a.attendeeName}</span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      ({a.guests})
                    </span>
                    {a.approvalStatus === 'approved' && (
                      <CheckCircle2
                        className="w-3 h-3 text-emerald-700"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
