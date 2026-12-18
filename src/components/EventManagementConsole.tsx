import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  Settings2,
  Trash2,
  UserCheck,
  UserPlus,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  adminSaveEvent,
  managerAddLedgerEntry,
  managerDeleteLedgerEntry,
  managerUpdateRsvp,
  submitEventRsvp,
  subscribeEventAuditLogs,
  subscribeEventLedger,
} from '../services/directoryService';
import {
  BatchEventDoc,
  EventAuditLogDoc,
  EventCategoryOption,
  EventLedgerEntryDoc,
  EventRsvpDoc,
  LanguageMode,
  PaymentStatus,
  RsvpApprovalStatus,
} from '../types/contact';
import { downloadTextFile, normalizePhones } from '../utils/contacts';

interface EventManagementConsoleProps {
  user: User;
  isAdmin: boolean;
  managedEvents: BatchEventDoc[];
  selectedEventId: string | null;
  onSelectEventId: (id: string) => void;
  rsvps: EventRsvpDoc[];
  lang: LanguageMode;
  onCreateNewEvent: () => void;
  onEditEvent: (ev: BatchEventDoc) => void;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onCopyRegistrationLink: (ev: BatchEventDoc) => void;
  onNotify: (msg: string) => void;
}

type ConsoleSubTab =
  | 'dashboard'
  | 'applications'
  | 'categories'
  | 'fund'
  | 'reports'
  | 'audit';

export function EventManagementConsole({
  user,
  isAdmin,
  managedEvents,
  selectedEventId,
  onSelectEventId,
  rsvps,
  lang,
  onCreateNewEvent,
  onEditEvent,
  onDeleteEvent,
  onCopyRegistrationLink,
  onNotify,
}: EventManagementConsoleProps) {
  const [subTab, setSubTab] = useState<ConsoleSubTab>('dashboard');
  const [ledger, setLedger] = useState<EventLedgerEntryDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<EventAuditLogDoc[]>([]);

  // Applications filter & Spot entry form
  const [appFilter, setAppFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected' | 'not_going'
  >('all');
  const [appSearch, setAppSearch] = useState('');
  const [spotOpen, setSpotOpen] = useState(false);
  const [spotName, setSpotName] = useState('');
  const [spotMobile, setSpotMobile] = useState('');
  const [spotGuests, setSpotGuests] = useState(1);
  const [spotPaid, setSpotPaid] = useState(true);
  const [spotNote, setSpotNote] = useState('');
  const [spotBusy, setSpotBusy] = useState(false);
  const [busyRsvpId, setBusyRsvpId] = useState<string | null>(null);

  // Categories inline editor
  const [catsDraft, setCatsDraft] = useState<EventCategoryOption[]>([]);
  const [catsSaving, setCatsSaving] = useState(false);

  // Fund ledger form
  const [ledgerType, setLedgerType] = useState<'donation' | 'expense'>('expense');
  const [ledgerTitle, setLedgerTitle] = useState('');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDate, setLedgerDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [ledgerNote, setLedgerNote] = useState('');
  const [ledgerSaving, setLedgerSaving] = useState(false);

  // Delete event confirm
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeEvent = useMemo(() => {
    if (managedEvents.length === 0) return null;
    return (
      managedEvents.find((e) => e.eventId === selectedEventId) ??
      managedEvents[0]
    );
  }, [managedEvents, selectedEventId]);

  useEffect(() => {
    if (!activeEvent) {
      setLedger([]);
      setAuditLogs([]);
      return;
    }
    const unsubLedger = subscribeEventLedger(activeEvent.eventId, setLedger);
    const unsubAudit = subscribeEventAuditLogs(
      activeEvent.eventId,
      setAuditLogs
    );
    return () => {
      unsubLedger();
      unsubAudit();
    };
  }, [activeEvent]);

  useEffect(() => {
    if (!activeEvent) return;
    setCatsDraft(
      activeEvent.categories && activeEvent.categories.length > 0
        ? activeEvent.categories
        : [
            {
              id: 'cat_member',
              label: 'ব্যাচের বন্ধু (সদস্য)',
              fee: activeEvent.feeAmount || 0,
            },
            {
              id: 'cat_guest',
              label: 'পরিবার / অতিথি',
              fee: activeEvent.feeAmount || 0,
            },
          ]
    );
    setConfirmDelete(false);
  }, [activeEvent]);

  const metrics = useMemo(() => {
    const activeGoingOrMaybe = rsvps.filter((r) => r.status !== 'not_going');
    const totalApps = rsvps.length;
    const approvedApps = rsvps.filter(
      (r) => (r.approvalStatus || 'pending') === 'approved'
    );
    const pendingApps = rsvps.filter(
      (r) => (r.approvalStatus || 'pending') === 'pending'
    );
    const rejectedApps = rsvps.filter((r) => r.approvalStatus === 'rejected');

    const totalRegisteredPeople = activeGoingOrMaybe.reduce(
      (sum, r) => sum + (r.guests || 0),
      0
    );
    const approvedPeople = approvedApps
      .filter((r) => r.status !== 'not_going')
      .reduce((sum, r) => sum + (r.guests || 0), 0);

    const getRsvpFee = (r: EventRsvpDoc) =>
      r.totalFee !== undefined
        ? r.totalFee
        : (activeEvent?.feeAmount || 0) * (r.guests || 0);

    const expectedTotalFee = activeGoingOrMaybe
      .filter((r) => r.approvalStatus !== 'rejected')
      .reduce((sum, r) => sum + getRsvpFee(r), 0);

    const pendingPayApps = activeGoingOrMaybe.filter(
      (r) => r.paymentStatus === 'pending' && getRsvpFee(r) > 0
    );
    const paidApps = activeGoingOrMaybe.filter(
      (r) => r.paymentStatus === 'paid'
    );
    const refundedApps = rsvps.filter((r) => r.paymentStatus === 'refunded');

    const totalVerifiedCollection = paidApps.reduce(
      (sum, r) => sum + getRsvpFee(r),
      0
    );
    const totalRefundAmount = refundedApps.reduce(
      (sum, r) => sum + getRsvpFee(r),
      0
    );
    const totalDonations = ledger
      .filter((l) => l.type === 'donation')
      .reduce((sum, l) => sum + (l.amount || 0), 0);
    const totalExpenses = ledger
      .filter((l) => l.type === 'expense')
      .reduce((sum, l) => sum + (l.amount || 0), 0);

    const netEventFund =
      totalVerifiedCollection + totalDonations - totalRefundAmount - totalExpenses;

    return {
      totalApps,
      approvedAppsCount: approvedApps.length,
      pendingAppsCount: pendingApps.length,
      rejectedAppsCount: rejectedApps.length,
      totalRegisteredPeople,
      approvedPeople,
      expectedTotalFee,
      dueCount: pendingPayApps.length,
      pendingVerifyCount: pendingPayApps.filter((r) => r.note.trim().length > 0)
        .length,
      paidCount: paidApps.length,
      totalVerifiedCollection,
      refundCount: refundedApps.length,
      totalRefundAmount,
      totalDonations,
      totalExpenses,
      netEventFund,
    };
  }, [rsvps, ledger, activeEvent]);

  const filteredRsvps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return rsvps.filter((r) => {
      if (appFilter === 'not_going') {
        if (r.status !== 'not_going') return false;
      } else if (appFilter !== 'all') {
        if ((r.approvalStatus || 'pending') !== appFilter) return false;
      }
      if (!q) return true;
      return (
        r.attendeeName.toLowerCase().includes(q) ||
        (r.attendeeMobile || '').toLowerCase().includes(q) ||
        (r.registrationCode || '').toLowerCase().includes(q) ||
        (r.attendeeWorkplace || '').toLowerCase().includes(q)
      );
    });
  }, [rsvps, appFilter, appSearch]);

  if (!activeEvent) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
        <p className="text-sm text-slate-600">
          {lang === 'bn'
            ? 'পরিচালনার জন্য এখনো কোনো অনুষ্ঠান পাওয়া যায়নি।'
            : 'No events available to manage yet.'}
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={onCreateNewEvent}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {lang === 'bn' ? 'নতুন অনুষ্ঠান তৈরি করুন' : 'Create New Event'}
            </span>
          </button>
        )}
      </div>
    );
  }

  const handleRsvpUpdate = async (
    rsvp: EventRsvpDoc,
    updates: {
      approvalStatus?: RsvpApprovalStatus;
      paymentStatus?: PaymentStatus;
      checkedIn?: boolean;
    },
    actionLabel: string
  ) => {
    const id = rsvp.rsvpId || rsvp.attendeeUid;
    setBusyRsvpId(id);
    try {
      await managerUpdateRsvp(
        user,
        activeEvent,
        rsvp,
        updates,
        actionLabel,
        `${rsvp.attendeeName} (${rsvp.registrationCode || ''})`
      );
      onNotify(
        lang === 'bn'
          ? `${rsvp.attendeeName}-এর তথ্য আপডেট হয়েছে`
          : `Updated ${rsvp.attendeeName}`
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'তথ্য আপডেট করতে সমস্যা হয়েছে।'
          : 'Could not update application.'
      );
    } finally {
      setBusyRsvpId(null);
    }
  };

  const handleAddSpotEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spotName.trim() || spotMobile.replace(/\D/g, '').length < 7) {
      onNotify(
        lang === 'bn'
          ? 'সঠিক নাম ও মোবাইল নম্বর দিন।'
          : 'Provide a valid name and mobile number.'
      );
      return;
    }
    setSpotBusy(true);
    try {
      const fee = (activeEvent.feeAmount || 0) * Math.max(1, spotGuests);
      await submitEventRsvp(user, {
        event: activeEvent,
        attendeeName: spotName,
        mobileNumber: spotMobile,
        status: 'going',
        guests: Math.max(1, spotGuests),
        totalFee: fee,
        note: spotNote || 'Spot Entry',
        isSpotEntry: true,
        spotPaid,
      });
      setSpotName('');
      setSpotMobile('');
      setSpotGuests(1);
      setSpotNote('');
      setSpotOpen(false);
      onNotify(
        lang === 'bn' ? 'স্পট এন্ট্রি যুক্ত হয়েছে' : 'Spot entry added'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'স্পট এন্ট্রি সেভ করা যায়নি।'
          : 'Could not add spot entry.'
      );
    } finally {
      setSpotBusy(false);
    }
  };

  const handleSaveCategories = async () => {
    const valid = catsDraft.filter((c) => c.label.trim().length > 0);
    if (valid.length === 0) {
      onNotify(
        lang === 'bn'
          ? 'কমপক্ষে ১টি ক্যাটাগরি রাখুন।'
          : 'Keep at least 1 category.'
      );
      return;
    }
    setCatsSaving(true);
    try {
      await adminSaveEvent(
        user,
        {
          eventCode: activeEvent.eventCode,
          title: activeEvent.title,
          description: activeEvent.description,
          eventDate: activeEvent.eventDate,
          venue: activeEvent.venue,
          feeAmount: activeEvent.feeAmount,
          feeNote: activeEvent.feeNote,
          status: activeEvent.status,
          isPublic: activeEvent.isPublic ?? true,
          managerUid: activeEvent.managerUid,
          managerEmail: activeEvent.managerEmail,
          managerName: activeEvent.managerName,
          categories: valid,
        },
        activeEvent,
        1,
        isAdmin
      );
      onNotify(
        lang === 'bn' ? 'ক্যাটাগরি ও ফি সেভ হয়েছে' : 'Categories & fees saved'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'ক্যাটাগরি সেভ করতে সমস্যা হয়েছে।'
          : 'Could not save categories.'
      );
    } finally {
      setCatsSaving(false);
    }
  };

  const handleAddLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerTitle.trim() || Number(ledgerAmount) <= 0) {
      onNotify(
        lang === 'bn'
          ? 'শিরোনাম ও সঠিক টাকার পরিমাণ দিন।'
          : 'Enter title and valid amount.'
      );
      return;
    }
    setLedgerSaving(true);
    try {
      await managerAddLedgerEntry(user, activeEvent.eventId, {
        type: ledgerType,
        title: ledgerTitle,
        amount: Number(ledgerAmount),
        note: ledgerNote,
        entryDate: ledgerDate,
      });
      setLedgerTitle('');
      setLedgerAmount('');
      setLedgerNote('');
      onNotify(
        lang === 'bn' ? 'ফান্ড হিসাব যুক্ত হয়েছে' : 'Ledger entry recorded'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'ফান্ড হিসাব যুক্ত করা যায়নি।'
          : 'Could not save ledger entry.'
      );
    } finally {
      setLedgerSaving(false);
    }
  };

  const handleDownloadAttendeesCsv = () => {
    const header = [
      'Code',
      'Name',
      'Mobile',
      'Workplace',
      'Attendance',
      'Approval',
      'Guests',
      'TotalFee',
      'PaymentStatus',
      'CheckedIn',
      'Note',
    ];
    const escape = (v: unknown) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = rsvps.map((r) => [
      r.registrationCode || '',
      r.attendeeName,
      r.attendeeMobile || '',
      r.attendeeWorkplace || '',
      r.status,
      r.approvalStatus || 'pending',
      r.guests,
      r.totalFee ?? 0,
      r.paymentStatus || 'pending',
      r.checkedIn ? 'Yes' : 'No',
      r.note || '',
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escape).join(','))
      .join('\n');
    downloadTextFile(
      '\uFEFF' + csv,
      `${activeEvent.eventCode || 'event'}_attendees.csv`,
      'text/csv;charset=utf-8'
    );
    onNotify(lang === 'bn' ? 'তালিকা ডাউনলোড হয়েছে' : 'CSV downloaded');
  };

  const handleDownloadLedgerCsv = () => {
    const header = ['Date', 'Type', 'Title', 'Amount', 'Note', 'RecordedBy'];
    const escape = (v: unknown) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ledger.map((l) => [
      l.entryDate,
      l.type,
      l.title,
      l.amount,
      l.note,
      l.recordedByName,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escape).join(','))
      .join('\n');
    downloadTextFile(
      '\uFEFF' + csv,
      `${activeEvent.eventCode || 'event'}_fund_ledger.csv`,
      'text/csv;charset=utf-8'
    );
    onNotify(lang === 'bn' ? 'ফান্ড রিপোর্ট ডাউনলোড হয়েছে' : 'Ledger CSV downloaded');
  };

  return (
    <div className="space-y-5">
      {/* Top Management Header matching Screenshot 1 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="inline-flex items-center gap-2 text-lg sm:text-xl font-bold text-slate-900">
              <Calendar
                className="w-5 h-5 text-emerald-800 shrink-0"
                aria-hidden="true"
              />
              <span>
                {lang === 'bn'
                  ? 'অনুষ্ঠান ও আয়োজন ব্যবস্থাপনা'
                  : 'Event & Participation Management'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn'
                ? 'উপস্থিতি-ভিত্তিক নিবন্ধন, স্পট এন্ট্রি, দায়িত্বপ্রাপ্ত পরিচালক ও আলাদা অনুষ্ঠান ফান্ড।'
                : 'Attendance registration, spot entries, event coordinator controls, and isolated event fund.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={onCreateNewEvent}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? '+ নতুন অনুষ্ঠান তৈরি করুন'
                    : 'Create New Event'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Event Selector + Coordinator + Quick Event Controls */}
        <div className="pt-3 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-semibold text-slate-600">
              {lang === 'bn' ? 'নির্বাচিত অনুষ্ঠান:' : 'Selected Event:'}
            </label>
            <select
              value={activeEvent.eventId}
              onChange={(e) => onSelectEventId(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 max-w-full"
            >
              {managedEvents.map((ev) => (
                <option key={ev.eventId} value={ev.eventId}>
                  [{ev.eventCode || 'EVT'}] {ev.title} —{' '}
                  {ev.status === 'open'
                    ? lang === 'bn'
                      ? 'আসন্ন'
                      : 'Upcoming'
                    : lang === 'bn'
                      ? 'সম্পন্ন'
                      : 'Closed'}
                </option>
              ))}
            </select>

            <span
              className={`text-xs font-semibold ${
                activeEvent.isPublic !== false
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {activeEvent.isPublic !== false
                ? lang === 'bn'
                  ? '· পাবলিক সাইটে দৃশ্যমান'
                  : '· Visible Publicly'
                : lang === 'bn'
                  ? '· শুধুমাত্র পরিচালকের জন্য'
                  : '· Hidden'}
            </span>

            {activeEvent.managerName && (
              <span className="text-xs text-slate-600">
                · {lang === 'bn' ? 'দায়িত্বপ্রাপ্ত:' : 'Coordinator:'}{' '}
                <strong className="text-slate-900">
                  {activeEvent.managerName}
                </strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyRegistrationLink(activeEvent)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'নিবন্ধন লিংক কপি' : 'Copy Link'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onEditEvent(activeEvent)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'সম্পাদনা / সেটিংস' : 'Edit / Settings'}
              </span>
            </button>
            {isAdmin &&
              (confirmDelete ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(activeEvent.eventId)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1.5 text-xs text-slate-600 cursor-pointer"
                  >
                    {lang === 'bn' ? 'না' : 'No'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* 6 Sub-Tabs Bar matching Screenshot 1 */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {(
          [
            {
              id: 'dashboard',
              icon: ClipboardList,
              bn: 'ড্যাশবোর্ড ও পরিসংখ্যান',
              en: 'Dashboard',
            },
            {
              id: 'applications',
              icon: UserCheck,
              bn: `আবেদন ও উপস্থিতি (${rsvps.length})`,
              en: `Applications (${rsvps.length})`,
            },
            {
              id: 'categories',
              icon: Settings2,
              bn: `ক্যাটাগরি ও ফি (${catsDraft.length})`,
              en: `Categories (${catsDraft.length})`,
            },
            {
              id: 'fund',
              icon: Wallet,
              bn: `আলাদা অনুষ্ঠান ফান্ড (${ledger.length})`,
              en: `Event Fund (${ledger.length})`,
            },
            {
              id: 'reports',
              icon: FileSpreadsheet,
              bn: 'রিপোর্ট (PDF/CSV)',
              en: 'Reports',
            },
            {
              id: 'audit',
              icon: History,
              bn: `অডিট লগ (${auditLogs.length})`,
              en: `Audit Log (${auditLogs.length})`,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-emerald-800 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DASHBOARD & STATS (6 Attendance Cards + 10 Fund Cards) */}
      {subTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Section A: Attendance & Application Stats (6 cards) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">
              {lang === 'bn'
                ? 'উপস্থিতি ও আবেদন পরিসংখ্যান'
                : 'Attendance & Application Statistics'}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-medium text-slate-500">
                  {lang === 'bn' ? '১. মোট আবেদন' : '1. Total Entries'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {metrics.totalApps}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <p className="text-[11px] font-medium text-emerald-800">
                  {lang === 'bn' ? '২. অনুমোদিত আবেদন' : '2. Approved'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-emerald-900 tabular-nums">
                  {metrics.approvedAppsCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <p className="text-[11px] font-medium text-amber-800">
                  {lang === 'bn' ? '৩. অপেক্ষমাণ আবেদন' : '3. Pending'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-amber-900 tabular-nums">
                  {metrics.pendingAppsCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200">
                <p className="text-[11px] font-medium text-red-700">
                  {lang === 'bn' ? '৪. বাতিল/প্রত্যাখ্যাত' : '4. Rejected'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono text-red-800 tabular-nums">
                  {metrics.rejectedAppsCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-900 text-white">
                <p className="text-[11px] font-medium text-emerald-100">
                  {lang === 'bn'
                    ? '৫. মোট নিবন্ধিত জনসংখ্যা'
                    : '5. Total Registered People'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                  {metrics.totalRegisteredPeople}{' '}
                  {lang === 'bn' ? 'জন' : 'ppl'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-teal-900 text-white">
                <p className="text-[11px] font-medium text-teal-100">
                  {lang === 'bn'
                    ? '৬. অনুমোদিত উপস্থিতি'
                    : '6. Approved Attendees'}
                </p>
                <p className="mt-1.5 text-xl font-bold font-mono tabular-nums">
                  {metrics.approvedPeople} {lang === 'bn' ? 'জন' : 'ppl'}
                </p>
              </div>
            </div>
          </div>

          {/* Section B: Isolated Event Fund Metrics (10 cards) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900">
                {lang === 'bn'
                  ? 'আলাদা অনুষ্ঠান ফান্ড ও সংগ্রহ (১০টি আর্থিক মেট্রিক)'
                  : 'Isolated Event Fund & Collection (10 Metrics)'}
              </h4>
              <span className="text-xs font-semibold text-emerald-800">
                {lang === 'bn'
                  ? 'প্রতিটি অনুষ্ঠানের হিসাব আলাদা'
                  : 'Per-Event Isolated Accounting'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn' ? '৭. প্রত্যাশিত মোট ফি' : '7. Expected Fees'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
                  ৳{metrics.expectedTotalFee.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-200">
                <p className="text-[11px] text-orange-800">
                  {lang === 'bn' ? '৮. পরে পরিশোধ/বকেয়া' : '8. Due / Unpaid'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-orange-900 tabular-nums">
                  {metrics.dueCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <p className="text-[11px] text-amber-800">
                  {lang === 'bn'
                    ? '৯. পেমেন্ট যাচাই অপেক্ষমাণ'
                    : '9. Verify Pending'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-amber-900 tabular-nums">
                  {metrics.pendingVerifyCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <p className="text-[11px] text-emerald-800">
                  {lang === 'bn' ? '১০. যাচাইকৃত পেমেন্ট' : '10. Verified Paid'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-emerald-900 tabular-nums">
                  {metrics.paidCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] text-emerald-800">
                  {lang === 'bn'
                    ? '১১. মোট ভেরিফায়েড সংগ্রহ'
                    : '11. Verified Collection'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-emerald-900 tabular-nums">
                  ৳{metrics.totalVerifiedCollection.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200">
                <p className="text-[11px] text-red-700">
                  {lang === 'bn' ? '১২. রিফান্ড সংখ্যা' : '12. Refunds'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-red-800 tabular-nums">
                  {metrics.refundCount}
                  {lang === 'bn' ? 'টি' : ''}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200">
                <p className="text-[11px] text-red-700">
                  {lang === 'bn' ? '১৩. মোট রিফান্ড পরিমাণ' : '13. Refund Amount'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-red-800 tabular-nums">
                  -৳{metrics.totalRefundAmount.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <p className="text-[11px] text-emerald-800">
                  {lang === 'bn' ? '১৪. ডোনার ও স্পট অনুদান' : '14. Donations'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-emerald-900 tabular-nums">
                  +৳{metrics.totalDonations.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200">
                <p className="text-[11px] text-red-700">
                  {lang === 'bn' ? '১৫. অনুষ্ঠানের মোট ব্যয়' : '15. Total Expenses'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono text-red-800 tabular-nums">
                  -৳{metrics.totalExpenses.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 text-white">
                <p className="text-[11px] text-slate-300">
                  {lang === 'bn' ? '১৬. নিট অনুষ্ঠান ফান্ড' : '16. Net Event Fund'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                  ৳{metrics.netEventFund.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPLICATIONS, APPROVALS, CHECK-IN & SPOT ENTRY */}
      {subTab === 'applications' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', bn: 'সবগুলো', en: 'All' },
                  { id: 'pending', bn: 'অপেক্ষমাণ', en: 'Pending' },
                  { id: 'approved', bn: 'অনুমোদিত', en: 'Approved' },
                  { id: 'rejected', bn: 'বাতিল', en: 'Rejected' },
                  { id: 'not_going', bn: 'যাবেন না', en: 'Not Going' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAppFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    appFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lang === 'bn' ? f.bn : f.en}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'নাম, মোবাইল বা কোড দিয়ে খুঁজুন...'
                    : 'Search name, mobile, code...'
                }
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
              />
              <button
                type="button"
                onClick={() => setSpotOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? '+ স্পট এন্ট্রি যোগ' : '+ Spot Entry'}
                </span>
              </button>
            </div>
          </div>

          {spotOpen && (
            <form
              onSubmit={handleAddSpotEntry}
              className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'অতিথির নাম *' : 'Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={spotName}
                  onChange={(e) => setSpotName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'মোবাইল *' : 'Mobile *'}
                </label>
                <input
                  type="text"
                  required
                  value={spotMobile}
                  onChange={(e) => setSpotMobile(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'জনসংখ্যা' : 'Count'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={spotGuests}
                  onChange={(e) => setSpotGuests(Number(e.target.value) || 1)}
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'মন্তব্য / নোট' : 'Note'}
                </label>
                <input
                  type="text"
                  value={spotNote}
                  onChange={(e) => setSpotNote(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-center gap-2">
                {activeEvent.feeAmount > 0 && (
                  <label className="inline-flex items-center gap-1 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={spotPaid}
                      onChange={(e) => setSpotPaid(e.target.checked)}
                    />
                    <span>{lang === 'bn' ? 'নগদ পেইড' : 'Paid'}</span>
                  </label>
                )}
                <button
                  type="submit"
                  disabled={spotBusy}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {spotBusy ? '...' : lang === 'bn' ? 'সেভ' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {filteredRsvps.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {lang === 'bn'
                ? 'এই ফিল্টারে কোনো আবেদন পাওয়া যায়নি।'
                : 'No applications found.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {filteredRsvps.map((r) => {
                const id = r.rsvpId || r.attendeeUid;
                const isBusy = busyRsvpId === id;
                const fee =
                  r.totalFee !== undefined
                    ? r.totalFee
                    : (activeEvent.feeAmount || 0) * (r.guests || 0);

                return (
                  <div
                    key={id}
                    className="p-4 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {r.attendeeName}
                        </span>
                        {r.registrationCode && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {r.registrationCode}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-500">
                          · {r.authMode === 'gmail' ? 'Gmail' : 'Guest'}
                        </span>
                        {r.checkedIn && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            · ✓ {lang === 'bn' ? 'উপস্থিত' : 'Checked-in'}
                          </span>
                        )}
                      </div>

                      <p className="text-slate-600 flex flex-wrap items-center gap-1.5">
                        {r.attendeeMobile && (() => {
                          const parsed = normalizePhones(r.attendeeMobile)[0];
                          return (
                            <>
                              <span className="font-mono font-semibold text-slate-800">
                                {r.attendeeMobile}
                              </span>
                              {parsed && !parsed.isIncomplete && parsed.tel && (
                                <a
                                  href={`tel:${parsed.tel}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded"
                                >
                                  <Phone className="w-3 h-3" aria-hidden="true" />
                                  <span>{lang === 'bn' ? 'কল' : 'Call'}</span>
                                </a>
                              )}
                              {parsed &&
                                !parsed.isIncomplete &&
                                parsed.whatsappDigits && (
                                  <a
                                    href={`https://wa.me/${parsed.whatsappDigits}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                                  >
                                    <MessageCircle
                                      className="w-3 h-3"
                                      aria-hidden="true"
                                    />
                                    <span>WA</span>
                                  </a>
                                )}
                            </>
                          );
                        })()}
                        {r.attendeeWorkplace && (
                          <span> · {r.attendeeWorkplace}</span>
                        )}
                        {r.note && (
                          <span className="text-slate-500"> · {r.note}</span>
                        )}
                      </p>

                      <p className="text-slate-500 font-mono">
                        {r.status === 'going'
                          ? lang === 'bn'
                            ? 'সিদ্ধান্ত: উপস্থিত হব'
                            : 'Going'
                          : r.status === 'maybe'
                            ? lang === 'bn'
                              ? 'সিদ্ধান্ত: সম্ভাব্য'
                              : 'Maybe'
                            : lang === 'bn'
                              ? 'সিদ্ধান্ত: উপস্থিত হব না'
                              : 'Not Going'}{' '}
                        · {r.guests} {lang === 'bn' ? 'জন' : 'ppl'} · ৳
                        {fee.toLocaleString()} (
                        {r.paymentStatus || 'pending'})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy || r.approvalStatus === 'approved'}
                        onClick={() =>
                          handleRsvpUpdate(
                            r,
                            { approvalStatus: 'approved' },
                            'আবেদন অনুমোদন'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'অনুমোদন' : 'Approve'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy || r.approvalStatus === 'rejected'}
                        onClick={() =>
                          handleRsvpUpdate(
                            r,
                            { approvalStatus: 'rejected' },
                            'আবেদন বাতিল'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer disabled:opacity-40"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'বাতিল' : 'Reject'}</span>
                      </button>

                      {fee > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleRsvpUpdate(
                                r,
                                {
                                  paymentStatus:
                                    r.paymentStatus === 'paid'
                                      ? 'pending'
                                      : 'paid',
                                },
                                r.paymentStatus === 'paid'
                                  ? 'পেমেন্ট পেন্ডিং'
                                  : 'পেমেন্ট যাচাই'
                              )
                            }
                            className="px-2.5 py-1.5 font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer disabled:opacity-40"
                          >
                            {r.paymentStatus === 'paid'
                              ? lang === 'bn'
                                ? 'পেন্ডিং করুন'
                                : 'Set Pending'
                              : lang === 'bn'
                                ? 'পেইড যাচাই'
                                : 'Mark Paid'}
                          </button>

                          {r.paymentStatus === 'paid' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleRsvpUpdate(
                                  r,
                                  { paymentStatus: 'refunded' },
                                  'রিফান্ড'
                                )
                              }
                              className="px-2.5 py-1.5 font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md cursor-pointer disabled:opacity-40"
                            >
                              {lang === 'bn' ? 'রিফান্ড' : 'Refund'}
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleRsvpUpdate(
                            r,
                            { checkedIn: !r.checkedIn },
                            r.checkedIn ? 'চেক-ইন বাতিল' : 'উপস্থিতি চেক-ইন'
                          )
                        }
                        className={`px-2.5 py-1.5 font-semibold rounded-md cursor-pointer border ${
                          r.checkedIn
                            ? 'bg-emerald-800 text-white border-emerald-800'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {r.checkedIn
                          ? lang === 'bn'
                            ? 'উপস্থিত ✓'
                            : 'Present ✓'
                          : lang === 'bn'
                            ? 'উপস্থিত দিন'
                            : 'Check In'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CATEGORIES & FEES */}
      {subTab === 'categories' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {lang === 'bn'
                  ? 'অনুষ্ঠানের ক্যাটাগরি ও অংশগ্রহণ ফি'
                  : 'Event Categories & Fees'}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'প্রতি ক্যাটাগরিতে ০ টাকা দিলে তা বিনামূল্যে (ফ্রি) হিসেবে দেখাবে।'
                  : 'Set fee to 0 for free registration.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setCatsDraft((prev) => [
                  ...prev,
                  {
                    id: `cat_${Date.now()}`,
                    label: '',
                    fee: activeEvent.feeAmount || 0,
                  },
                ])
              }
              className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
            >
              + {lang === 'bn' ? 'নতুন ক্যাটাগরি' : 'Add Category'}
            </button>
          </div>

          <div className="space-y-2.5">
            {catsDraft.map((cat, idx) => (
              <div
                key={cat.id}
                className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-2.5 items-center"
              >
                <input
                  type="text"
                  maxLength={80}
                  value={cat.label}
                  onChange={(e) =>
                    setCatsDraft((prev) =>
                      prev.map((c, i) =>
                        i === idx ? { ...c, label: e.target.value } : c
                      )
                    )
                  }
                  placeholder={
                    lang === 'bn' ? 'যেমন: সাধারণ সদস্য' : 'Category name'
                  }
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={cat.fee}
                  onChange={(e) =>
                    setCatsDraft((prev) =>
                      prev.map((c, i) =>
                        i === idx
                          ? { ...c, fee: Math.max(0, Number(e.target.value) || 0) }
                          : c
                      )
                    )
                  }
                  className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
                {catsDraft.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCatsDraft((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="px-3 py-2 text-xs text-red-700 bg-red-50 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Remove'}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              disabled={catsSaving}
              onClick={handleSaveCategories}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
            >
              {catsSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {lang === 'bn' ? 'ক্যাটাগরি সেভ করুন' : 'Save Categories'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: SEPARATE EVENT FUND LEDGER */}
      {subTab === 'fund' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddLedger}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
          >
            <h4 className="text-sm font-bold text-slate-900">
              {lang === 'bn'
                ? 'ডোনার অনুদান বা অনুষ্ঠানের খরচ যোগ করুন'
                : 'Record Event Donation or Expense'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'bn' ? 'ধরন' : 'Type'}
                </label>
                <select
                  value={ledgerType}
                  onChange={(e) =>
                    setLedgerType(e.target.value as 'donation' | 'expense')
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="expense">
                    {lang === 'bn' ? 'অনুষ্ঠানের ব্যয় (-)' : 'Expense (-)'}
                  </option>
                  <option value="donation">
                    {lang === 'bn' ? 'ডোনার / স্পট অনুদান (+)' : 'Donation (+)'}
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'bn' ? 'বিবরণ / খাত *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={ledgerTitle}
                  onChange={(e) => setLedgerTitle(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ডিনার / ভেন্যু / স্পন্সর'
                      : 'e.g., Venue / Catering'
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'bn' ? 'টাকার পরিমাণ (৳) *' : 'Amount (৳) *'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={ledgerAmount}
                  onChange={(e) => setLedgerAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'bn' ? 'তারিখ ও নোট' : 'Date'}
                </label>
                <input
                  type="date"
                  value={ledgerDate}
                  onChange={(e) => setLedgerDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={ledgerSaving}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {ledgerSaving
                  ? '...'
                  : lang === 'bn'
                    ? 'হিসাবে যোগ করুন'
                    : 'Add Entry'}
              </button>
            </div>
            <input
              type="text"
              maxLength={240}
              value={ledgerNote}
              onChange={(e) => setLedgerNote(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'অতিরিক্ত নোট বা রসিদ নম্বর (ঐচ্ছিক)...'
                  : 'Optional note or receipt number...'
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {ledger.length === 0 ? (
              <p className="text-xs text-slate-500 p-8 text-center">
                {lang === 'bn'
                  ? 'এই অনুষ্ঠানের ফান্ডে এখনো কোনো অনুদান বা ব্যয়ের এন্ট্রি নেই।'
                  : 'No donations or expenses recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {ledger.map((item) => (
                  <div
                    key={item.entryId}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.title}{' '}
                        <span className="font-mono font-normal text-slate-400">
                          · {item.entryDate}
                        </span>
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {item.type === 'donation'
                          ? lang === 'bn'
                            ? 'অনুদান'
                            : 'Donation'
                          : lang === 'bn'
                            ? 'ব্যয়'
                            : 'Expense'}
                        {item.note && ` · ${item.note}`} ·{' '}
                        {item.recordedByName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          item.type === 'donation'
                            ? 'text-emerald-700'
                            : 'text-red-700'
                        }`}
                      >
                        {item.type === 'donation' ? '+' : '-'}৳
                        {item.amount.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          managerDeleteLedgerEntry(user, activeEvent.eventId, item)
                        }
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REPORTS (PDF / CSV) */}
      {subTab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              {lang === 'bn'
                ? 'অনুষ্ঠানের রিপোর্ট ও তালিকা ডাউনলোড (CSV / PDF)'
                : 'Event Reports & Exports (CSV / PDF)'}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              {lang === 'bn'
                ? 'অংশগ্রহণকারীদের পূর্ণ তালিকা, আলাদা ফান্ড হিসাব বা প্রিন্টযোগ্য পিডিএফ সামারি ডাউনলোড করুন।'
                : 'Download full attendees CSV, financial ledger CSV, or print summary PDF.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleDownloadAttendeesCsv}
              className="p-4 border border-slate-200 rounded-xl text-left hover:bg-slate-50 space-y-1.5 cursor-pointer"
            >
              <Download className="w-5 h-5 text-emerald-800" />
              <p className="text-sm font-bold text-slate-900">
                {lang === 'bn'
                  ? 'অংশগ্রহণকারীদের তালিকা (CSV)'
                  : 'Attendees List (CSV)'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'নাম, মোবাইল, অনুমোদন, উপস্থিতি ও পেমেন্ট স্ট্যাটাসসহ'
                  : 'Includes name, mobile, approval, check-in, and payment'}
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadLedgerCsv}
              className="p-4 border border-slate-200 rounded-xl text-left hover:bg-slate-50 space-y-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-5 h-5 text-emerald-800" />
              <p className="text-sm font-bold text-slate-900">
                {lang === 'bn'
                  ? 'আর্থিক লেজার ও ব্যয় (CSV)'
                  : 'Financial Ledger (CSV)'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'অনুদান ও ব্যয়ের সম্পূর্ণ হিসাব এক্সেলে ওপেন করার জন্য'
                  : 'All donations and expenses for spreadsheet reporting'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="p-4 border border-slate-200 rounded-xl text-left hover:bg-slate-50 space-y-1.5 cursor-pointer"
            >
              <Printer className="w-5 h-5 text-emerald-800" />
              <p className="text-sm font-bold text-slate-900">
                {lang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'ব্রাউজার থেকে সরাসরি PDF হিসেবে সংরক্ষণ করুন'
                  : 'Save printable summary directly as PDF'}
              </p>
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 p-8 text-center">
              {lang === 'bn'
                ? 'এখনো কোনো অডিট লগ তৈরি হয়নি।'
                : 'No audit events recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div
                  key={log.logId}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {log.action}{' '}
                      <span className="font-normal text-slate-600">
                        — {log.details}
                      </span>
                    </p>
                  </div>
                  <span className="text-slate-500 shrink-0">{log.actorName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
