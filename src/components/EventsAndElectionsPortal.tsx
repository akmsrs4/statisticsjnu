import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Loader2,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
  Vote,
  X,
} from 'lucide-react';
import {
  adminDeleteElection,
  adminDeleteEvent,
  adminSaveElection,
  adminSaveEvent,
  castElectionVote,
  generateEventCode,
  isEventManagerForEvent,
  lookupEventRegistrationStatus,
  subscribeElectionVotes,
  subscribeEventRsvps,
  subscribePublicEventAttendees,
} from '../services/directoryService';
import {
  BatchElectionDoc,
  BatchEventDoc,
  ElectionCandidate,
  ElectionVoteDoc,
  EventRsvpDoc,
  EventStatusCheckDoc,
  FriendContact,
  LanguageMode,
  PaymentStatus,
  PublicEventAttendeeDoc,
  UserAccountDoc,
} from '../types/contact';
import { EventManagementConsole } from './EventManagementConsole';
import { EventRegistrationModal } from './EventRegistrationModal';

interface EventsAndElectionsPortalProps {
  user: User | null;
  isAdmin: boolean;
  events: BatchEventDoc[];
  elections: BatchElectionDoc[];
  contacts: FriendContact[];
  registeredUsers?: UserAccountDoc[];
  deepLinkedEventId?: string | null;
  onClearDeepLink?: () => void;
  lang: LanguageMode;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}

export function EventsAndElectionsPortal({
  user,
  isAdmin,
  events,
  elections,
  contacts,
  registeredUsers = [],
  deepLinkedEventId = null,
  onClearDeepLink,
  lang,
  onSignIn,
  onNotify,
}: EventsAndElectionsPortalProps) {
  const [subTab, setSubTab] = useState<'events' | 'elections'>('events');
  const [portalView, setPortalView] = useState<'public' | 'manage'>('public');
  const [eventFilter, setEventFilter] = useState<'all' | 'open' | 'closed'>('all');

  // Public non-PII attendees map (readable without login)
  const [publicAttendeesMap, setPublicAttendeesMap] = useState<
    Record<string, PublicEventAttendeeDoc[]>
  >({});

  // Private RSVPs map (own RSVP for members; full list for Admin / assigned Event Manager)
  const [rsvpMap, setRsvpMap] = useState<Record<string, EventRsvpDoc[]>>({});

  // Registration modal state
  const [regModalEventId, setRegModalEventId] = useState<string | null>(null);
  const [regInitialStatus, setRegInitialStatus] = useState<
    'going' | 'maybe' | 'not_going' | undefined
  >(undefined);
  const [selectedManagedEventId, setSelectedManagedEventId] = useState<
    string | null
  >(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Registration Status Check bar state
  const [checkCode, setCheckCode] = useState('');
  const [checkMobile, setCheckMobile] = useState('');
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<EventStatusCheckDoc | null>(null);
  const [checkSearched, setCheckSearched] = useState(false);

  // Event Form Modal (Admin Create/Edit & Manager Edit)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<BatchEventDoc | null>(null);
  const [evCode, setEvCode] = useState('');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evFee, setEvFee] = useState('0');
  const [evFeeNote, setEvFeeNote] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evStatus, setEvStatus] = useState<'open' | 'closed'>('open');
  const [evIsPublic, setEvIsPublic] = useState(true);
  const [evManagerName, setEvManagerName] = useState('');
  const [evManagerEmail, setEvManagerEmail] = useState('');
  const [evManagerUid, setEvManagerUid] = useState('');
  const [evSaving, setEvSaving] = useState(false);

  // Election state & Form Modal
  const [selectedElectionId, setSelectedElectionId] = useState<string | null>(
    null
  );
  const [votes, setVotes] = useState<ElectionVoteDoc[]>([]);
  const [electionModalOpen, setElectionModalOpen] = useState(false);
  const [editingElection, setEditingElection] =
    useState<BatchElectionDoc | null>(null);
  const [elTitle, setElTitle] = useState('');
  const [elDesc, setElDesc] = useState('');
  const [elStatus, setElStatus] = useState<'open' | 'closed'>('open');
  const [elCandidates, setElCandidates] = useState<ElectionCandidate[]>([
    { id: 'cand_1', name: '', info: '' },
    { id: 'cand_2', name: '', info: '' },
  ]);
  const [elSaving, setElSaving] = useState(false);
  const [votingBusy, setVotingBusy] = useState(false);

  // Inline delete confirmations
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<
    string | null
  >(null);
  const [confirmDeleteElectionId, setConfirmDeleteElectionId] = useState<
    string | null
  >(null);

  const managedEvents = useMemo(
    () =>
      events.filter((ev) => isAdmin || isEventManagerForEvent(user, ev)),
    [events, isAdmin, user]
  );

  const canAccessConsole = Boolean(
    user && user.emailVerified && managedEvents.length > 0
  );

  // Keep portalView valid if user logs out or loses management rights
  useEffect(() => {
    if (!canAccessConsole && portalView === 'manage') {
      setPortalView('public');
    }
  }, [canAccessConsole, portalView]);

  // Open deep-linked event registration modal automatically
  useEffect(() => {
    if (!deepLinkedEventId) return;
    const exists = events.some((ev) => ev.eventId === deepLinkedEventId);
    if (exists) {
      setSubTab('events');
      setPortalView('public');
      setRegInitialStatus(undefined);
      setRegModalEventId(deepLinkedEventId);
      onClearDeepLink?.();
    }
  }, [deepLinkedEventId, events, onClearDeepLink]);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return events;
    return events.filter((e) => e.status === eventFilter);
  }, [events, eventFilter]);

  const modalEvent = useMemo(
    () => events.find((e) => e.eventId === regModalEventId) ?? null,
    [events, regModalEventId]
  );

  const activeManagedEvent = useMemo(() => {
    if (managedEvents.length === 0) return null;
    return (
      managedEvents.find((e) => e.eventId === selectedManagedEventId) ??
      managedEvents[0]
    );
  }, [managedEvents, selectedManagedEventId]);

  const activeElection = useMemo(() => {
    if (elections.length === 0) return null;
    return (
      elections.find((e) => e.electionId === selectedElectionId) ?? elections[0]
    );
  }, [elections, selectedElectionId]);

  // Subscribe to public non-PII attendees for all events (even when logged out)
  useEffect(() => {
    if (events.length === 0) {
      setPublicAttendeesMap({});
      return;
    }

    const unsubs = events.slice(0, 25).map((ev) =>
      subscribePublicEventAttendees(ev.eventId, (list) => {
        setPublicAttendeesMap((prev) => ({
          ...prev,
          [ev.eventId]: list,
        }));
      })
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [events]);

  // Subscribe to private RSVPs (Admin / Assigned Event Manager gets all; regular member gets own RSVP)
  useEffect(() => {
    if (!user || !user.emailVerified || events.length === 0) {
      setRsvpMap({});
      return;
    }

    const unsubs = events.slice(0, 25).map((ev) => {
      const canManage = isAdmin || isEventManagerForEvent(user, ev);
      return subscribeEventRsvps(
        ev.eventId,
        user,
        canManage,
        (list) => {
          setRsvpMap((prev) => ({
            ...prev,
            [ev.eventId]: list,
          }));
        },
        () => {
          onNotify(
            lang === 'bn'
              ? 'অংশগ্রহণকারীদের তথ্য লোড করতে সাময়িক সমস্যা হয়েছে।'
              : 'Could not load event attendees right now.'
          );
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [user, isAdmin, events, lang, onNotify]);

  // Subscribe to active election votes (requires verified Gmail)
  useEffect(() => {
    if (!user || !user.emailVerified || !activeElection) {
      setVotes([]);
      return;
    }
    return subscribeElectionVotes(
      activeElection.electionId,
      setVotes,
      () => {
        onNotify(
          lang === 'bn'
            ? 'ভোটের ফলাফল লোড করতে সাময়িক সমস্যা হয়েছে।'
            : 'Could not load election votes right now.'
        );
      }
    );
  }, [user, activeElection, lang, onNotify]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
      onNotify(
        lang === 'bn'
          ? `নিবন্ধন কোড ${code} কপি হয়েছে`
          : `Copied code ${code}`
      );
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyRegistrationLink = async (ev: BatchEventDoc) => {
    const shareUrl = `${window.location.origin}/#event=${ev.eventId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify(
        lang === 'bn'
          ? `${ev.title}-এর নিবন্ধন লিংক কপি হয়েছে`
          : `Copied registration link for ${ev.title}`
      );
    } catch {
      onNotify(shareUrl);
    }
  };

  const handleStatusLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkCode.trim() || !checkMobile.trim()) {
      onNotify(
        lang === 'bn'
          ? 'নিবন্ধন কোড ও মোবাইল নম্বর দিন'
          : 'Enter both registration code and mobile number'
      );
      return;
    }
    setCheckLoading(true);
    setCheckSearched(true);
    try {
      const result = await lookupEventRegistrationStatus(
        checkCode,
        checkMobile
      );
      setCheckResult(result);
    } catch {
      setCheckResult(null);
      onNotify(
        lang === 'bn'
          ? 'নিবন্ধনের অবস্থা যাচাই করতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
          : 'Could not verify registration status. Please try again.'
      );
    } finally {
      setCheckLoading(false);
    }
  };

  const openCreateEvent = () => {
    if (!isAdmin) return;
    setEditingEvent(null);
    setEvCode(generateEventCode(events.length + 1));
    setEvTitle('');
    setEvDate('');
    setEvVenue('');
    setEvFee('0');
    setEvFeeNote('');
    setEvDesc('');
    setEvStatus('open');
    setEvIsPublic(true);
    setEvManagerName('');
    setEvManagerEmail('');
    setEvManagerUid('');
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: BatchEventDoc, index = 0) => {
    setEditingEvent(ev);
    setEvCode(ev.eventCode || generateEventCode(index + 1));
    setEvTitle(ev.title);
    setEvDate(ev.eventDate);
    setEvVenue(ev.venue);
    setEvFee(String(ev.feeAmount));
    setEvFeeNote(ev.feeNote);
    setEvDesc(ev.description);
    setEvStatus(ev.status);
    setEvIsPublic(ev.isPublic ?? true);
    setEvManagerName(ev.managerName || '');
    setEvManagerEmail(ev.managerEmail || '');
    setEvManagerUid(ev.managerUid || '');
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    if (!evTitle.trim() || !evDate.trim() || !evVenue.trim()) {
      onNotify(
        lang === 'bn'
          ? 'অনুষ্ঠানের নাম, তারিখ ও স্থান লেখা আবশ্যক।'
          : 'Title, date, and venue are required.'
      );
      return;
    }

    const cleanEmail = evManagerEmail.trim().toLowerCase();
    const matchedRegUser = cleanEmail
      ? registeredUsers.find((u) => u.email.toLowerCase() === cleanEmail)
      : undefined;
    const resolvedManagerUid =
      evManagerUid || matchedRegUser?.uid || '';

    const numericFee = Number(evFee) || 0;
    const nextCategories = editingEvent?.categories
      ? editingEvent.categories
      : [
          {
            id: 'cat_member',
            label: lang === 'bn' ? 'ব্যাচের বন্ধু (সদস্য)' : 'Batch Member',
            fee: numericFee,
          },
          {
            id: 'cat_guest',
            label: lang === 'bn' ? 'পরিবার / অতিথি' : 'Family / Guest',
            fee: numericFee,
          },
        ];

    setEvSaving(true);
    try {
      await adminSaveEvent(
        user,
        {
          eventCode: evCode,
          title: evTitle,
          description: evDesc,
          eventDate: evDate,
          venue: evVenue,
          feeAmount: numericFee,
          feeNote: evFeeNote,
          status: evStatus,
          isPublic: evIsPublic,
          managerUid: resolvedManagerUid,
          managerEmail: cleanEmail,
          managerName: evManagerName,
          categories: nextCategories,
        },
        editingEvent,
        events.length + 1,
        isAdmin
      );
      setEventModalOpen(false);
      onNotify(
        lang === 'bn' ? 'অনুষ্ঠানের তথ্য সেভ হয়েছে' : 'Event saved successfully'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'অনুষ্ঠানের তথ্য সেভ করতে সমস্যা হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not save event. Please check your inputs and try again.'
      );
    } finally {
      setEvSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!isAdmin) return;
    try {
      await adminDeleteEvent(eventId);
      setConfirmDeleteEventId(null);
      if (regModalEventId === eventId) setRegModalEventId(null);
      if (selectedManagedEventId === eventId) setSelectedManagedEventId(null);
      onNotify(lang === 'bn' ? 'অনুষ্ঠান মুছে ফেলা হয়েছে' : 'Event deleted');
    } catch {
      onNotify(
        lang === 'bn'
          ? 'অনুষ্ঠান মুছতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
          : 'Could not delete event. Please try again.'
      );
    }
  };

  // Election handlers
  const openCreateElection = () => {
    if (!isAdmin) return;
    setEditingElection(null);
    setElTitle('');
    setElDesc('');
    setElStatus('open');
    setElCandidates([
      { id: `cand_${Date.now()}_1`, name: '', info: '' },
      { id: `cand_${Date.now()}_2`, name: '', info: '' },
    ]);
    setElectionModalOpen(true);
  };

  const openEditElection = (el: BatchElectionDoc) => {
    if (!isAdmin) return;
    setEditingElection(el);
    setElTitle(el.title);
    setElDesc(el.description);
    setElStatus(el.status);
    setElCandidates(
      el.candidates.length >= 2
        ? el.candidates
        : [
            ...el.candidates,
            { id: `cand_${Date.now()}_extra`, name: '', info: '' },
          ]
    );
    setElectionModalOpen(true);
  };

  const handleSaveElection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const validCandidates = elCandidates.filter((c) => c.name.trim());
    if (!elTitle.trim() || validCandidates.length < 2) {
      onNotify(
        lang === 'bn'
          ? 'নির্বাচনের নাম ও কমপক্ষে ২ জন প্রার্থীর নাম দিন'
          : 'Provide a title and at least 2 candidates'
      );
      return;
    }
    setElSaving(true);
    try {
      await adminSaveElection(
        user,
        {
          title: elTitle,
          description: elDesc,
          candidates: validCandidates,
          status: elStatus,
        },
        editingElection
      );
      setElectionModalOpen(false);
      onNotify(
        lang === 'bn' ? 'নির্বাচন সেভ হয়েছে' : 'Election saved successfully'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'নির্বাচন সেভ করতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
          : 'Could not save election. Please try again.'
      );
    } finally {
      setElSaving(false);
    }
  };

  const handleDeleteElection = async (electionId: string) => {
    if (!isAdmin) return;
    try {
      await adminDeleteElection(electionId);
      setConfirmDeleteElectionId(null);
      if (selectedElectionId === electionId) setSelectedElectionId(null);
      onNotify(lang === 'bn' ? 'নির্বাচন মুছে ফেলা হয়েছে' : 'Election deleted');
    } catch {
      onNotify(
        lang === 'bn'
          ? 'নির্বাচন মুছতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
          : 'Could not delete election. Please try again.'
      );
    }
  };

  const handleVote = async (candidateId: string) => {
    if (!user || !user.emailVerified) {
      onSignIn();
      return;
    }
    if (!activeElection || activeElection.status !== 'open') return;
    setVotingBusy(true);
    try {
      await castElectionVote(user, activeElection.electionId, candidateId);
      onNotify(
        lang === 'bn'
          ? 'আপনার ভোট সফলভাবে গৃহীত হয়েছে!'
          : 'Your vote has been recorded!'
      );
    } catch {
      onNotify(
        lang === 'bn'
          ? 'ভোট জমা দিতে সমস্যা হয়েছে বা আপনি ইতিমধ্যে ভোট দিয়েছেন।'
          : 'Could not record vote, or you have already voted.'
      );
    } finally {
      setVotingBusy(false);
    }
  };

  const myVote = user ? votes.find((v) => v.voterUid === user.uid) : undefined;

  const renderPaymentLabel = (status?: PaymentStatus, feeAmount = 0) => {
    if (status === 'free' || (feeAmount === 0 && status !== 'paid')) {
      return lang === 'bn' ? 'ফ্রি (Free)' : 'Free';
    }
    if (status === 'paid') {
      return lang === 'bn' ? 'পরিশোধিত (Paid)' : 'Paid';
    }
    if (status === 'refunded') {
      return lang === 'bn' ? 'রিফান্ড (Refunded)' : 'Refunded';
    }
    return lang === 'bn' ? 'বাকি (Pending)' : 'Pending';
  };

  const contactsWithEmail = useMemo(
    () => contacts.filter((c) => c.email && c.email.includes('@')),
    [contacts]
  );

  return (
    <section className="space-y-6">
      {/* Sub-tab Switcher (Events & Reunion vs Elections) + Coordinator Console Switch */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-md text-xs font-semibold text-emerald-800">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {subTab === 'events'
                ? lang === 'bn'
                  ? 'অনুষ্ঠান, পুনর্মিলনী ও উপস্থিতি'
                  : 'Events, Reunion & Participation'
                : lang === 'bn'
                  ? 'কমিটি ও প্রতিনিধি নির্বাচন'
                  : 'Committee & Representative Elections'}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {subTab === 'events'
              ? portalView === 'manage'
                ? lang === 'bn'
                  ? 'অনুষ্ঠান পরিচালনা ও ফান্ড প্যানেল'
                  : 'Event Coordination & Fund Console'
                : lang === 'bn'
                  ? 'অনুষ্ঠান ও আয়োজনসমূহ'
                  : 'Events & Gatherings'
              : lang === 'bn'
                ? 'নির্বাচন ও ভোটিং প্যানেল'
                : 'Batch Elections & Voting'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {subTab === 'events'
              ? portalView === 'manage'
                ? lang === 'bn'
                  ? 'দায়িত্বপ্রাপ্ত অনুষ্ঠানের আবেদন অনুমোদন, স্পট এন্ট্রি, ক্যাটাগরি ফি, আলাদা অনুষ্ঠান ফান্ড ও রিপোর্ট পরিচালনা করুন।'
                  : 'Manage attendance approvals, spot entries, categories, isolated event fund ledger, and reports.'
                : lang === 'bn'
                  ? 'STAT 2nd Batch-এর আসন্ন পুনর্মিলনী, ইফতার মাহফিল, বনভোজন ও মিলনমেলার বিস্তারিত দেখুন এবং লগইন ছাড়াই (অথবা জিমেইল অটো-ফিলসহ) উপস্থিতি নিবন্ধন করুন।'
                  : 'Explore upcoming reunions, iftar gatherings, and picnics, and register online with or without Google sign-in.'
              : lang === 'bn'
                ? 'কমিটি, অ্যালামনাই বা প্রতিনিধি নির্বাচনের জন্য প্রতিটি ভেরিফায়েড জিমেইল অ্যাকাউন্ট থেকে ১টি করে ভোট প্রদান করুন।'
                : 'Cast 1 verified Gmail ballot per member for batch committee or alumni representative elections.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0 flex-wrap">
          {/* Primary Portal Switch: Events vs Elections */}
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSubTab('events')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'events'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `অনুষ্ঠান ও পুনর্মিলনী (${events.length})`
                  : `Events (${events.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('elections');
                setPortalView('public');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'elections'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Vote className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `নির্বাচন ও ভোটিং (${elections.length})`
                  : `Elections (${elections.length})`}
              </span>
            </button>
          </div>

          {/* Public vs Coordinator Management Console toggle */}
          {subTab === 'events' && canAccessConsole && (
            <div className="inline-flex items-center p-1 bg-emerald-900/10 border border-emerald-200 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setPortalView('public')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  portalView === 'public'
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-emerald-900/70 hover:text-emerald-950'
                }`}
              >
                {lang === 'bn' ? 'পাবলিক ভিউ' : 'Public View'}
              </button>
              <button
                type="button"
                onClick={() => setPortalView('manage')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  portalView === 'manage'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-emerald-900 hover:bg-emerald-800/10'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? `পরিচালনা প্যানেল (${managedEvents.length})`
                    : `Manage (${managedEvents.length})`}
                </span>
              </button>
            </div>
          )}

          {subTab === 'events' && portalView === 'public' && (
            <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: 'all', bn: 'সবগুলো', en: 'All' },
                  { id: 'open', bn: 'চলমান ও আসন্ন', en: 'Upcoming' },
                  { id: 'closed', bn: 'সম্পন্ন অনুষ্ঠান', en: 'Completed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEventFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    eventFilter === tab.id
                      ? 'bg-emerald-800 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* EVENTS VIEW */}
      {subTab === 'events' ? (
        portalView === 'manage' && canAccessConsole && user ? (
          <EventManagementConsole
            user={user}
            isAdmin={isAdmin}
            managedEvents={managedEvents}
            selectedEventId={activeManagedEvent?.eventId ?? null}
            onSelectEventId={setSelectedManagedEventId}
            rsvps={
              activeManagedEvent
                ? rsvpMap[activeManagedEvent.eventId] ?? []
                : []
            }
            lang={lang}
            onCreateNewEvent={openCreateEvent}
            onEditEvent={(ev) => openEditEvent(ev)}
            onDeleteEvent={handleDeleteEvent}
            onCopyRegistrationLink={handleCopyRegistrationLink}
            onNotify={onNotify}
          />
        ) : (
          <div className="space-y-6">
            {/* Status Check Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900">
                    <Search
                      className="w-4 h-4 text-emerald-800 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'bn'
                        ? 'নিবন্ধনের অবস্থা যাচাই করুন'
                        : 'Check Registration Status'}
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'আবেদনের সময় প্রাপ্ত কোড (যেমন: EVT-2026-123456) ও নিবন্ধিত মোবাইল নম্বর দিয়ে আপনার অনুমোদন, উপস্থিতি ও পেমেন্টের অবস্থা জানুন।'
                      : 'Enter your registration code (e.g. EVT-2026-123456) and registered mobile number to check approval & payment status.'}
                  </p>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={openCreateEvent}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {lang === 'bn'
                        ? 'নতুন অনুষ্ঠান যোগ করুন'
                        : 'Create New Event'}
                    </span>
                  </button>
                )}
              </div>

              <form
                onSubmit={handleStatusLookup}
                className="grid grid-cols-1 md:grid-cols-[1fr_1fr_210px] gap-3"
              >
                <input
                  type="text"
                  value={checkCode}
                  onChange={(e) => setCheckCode(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'নিবন্ধন কোড (যেমন: EVT-2026-XXXXXX)'
                      : 'Registration Code (e.g. EVT-2026-XXXXXX)'
                  }
                  aria-label="Registration code"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700"
                />
                <input
                  type="text"
                  value={checkMobile}
                  onChange={(e) => setCheckMobile(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'নিবন্ধিত মোবাইল নম্বর'
                      : 'Registered mobile number'
                  }
                  aria-label="Registered mobile number"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700"
                />
                <button
                  type="submit"
                  disabled={checkLoading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {checkLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {lang === 'bn' ? 'অবস্থা দেখুন' : 'Check Status'}
                  </span>
                </button>
              </form>

              {checkSearched && !checkLoading && (
                <div className="pt-2">
                  {checkResult ? (
                    <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 text-sm">
                          {checkResult.eventTitle}{' '}
                          <span className="font-mono text-xs text-slate-500 font-medium">
                            ({checkResult.eventCode})
                          </span>
                        </p>
                        <p className="text-slate-700">
                          <strong>
                            {lang === 'bn' ? 'অংশগ্রহণকারী:' : 'Attendee:'}
                          </strong>{' '}
                          {checkResult.attendeeName} ·{' '}
                          <strong>
                            {lang === 'bn' ? 'সংখ্যা:' : 'Guests:'}
                          </strong>{' '}
                          <span className="font-mono">{checkResult.guests}</span>{' '}
                          ·{' '}
                          <strong>
                            {lang === 'bn' ? 'কোড:' : 'Code:'}
                          </strong>{' '}
                          <span className="font-mono font-bold text-emerald-900">
                            {checkResult.registrationCode}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0 font-semibold">
                        <span
                          className={
                            checkResult.approvalStatus === 'approved'
                              ? 'text-emerald-800'
                              : checkResult.approvalStatus === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }
                        >
                          {checkResult.approvalStatus === 'approved'
                            ? lang === 'bn'
                              ? 'অনুমোদিত'
                              : 'Approved'
                            : checkResult.approvalStatus === 'rejected'
                              ? lang === 'bn'
                                ? 'বাতিল'
                                : 'Rejected'
                              : lang === 'bn'
                                ? 'অনুমোদন অপেক্ষমাণ'
                                : 'Approval Pending'}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span
                          className={
                            checkResult.status === 'going'
                              ? 'text-emerald-800'
                              : checkResult.status === 'maybe'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }
                        >
                          {checkResult.status === 'going'
                            ? lang === 'bn'
                              ? 'উপস্থিত হবেন'
                              : 'Going'
                            : checkResult.status === 'maybe'
                              ? lang === 'bn'
                                ? 'সম্ভাব্য'
                                : 'Maybe'
                              : lang === 'bn'
                                ? 'যাবেন না'
                                : 'Not Going'}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span
                          className={
                            checkResult.paymentStatus === 'paid' ||
                            checkResult.paymentStatus === 'free'
                              ? 'text-emerald-800'
                              : 'text-amber-700'
                          }
                        >
                          {lang === 'bn' ? 'পেমেন্ট: ' : 'Payment: '}
                          {renderPaymentLabel(
                            checkResult.paymentStatus,
                            checkResult.totalFee ?? checkResult.feeAmount
                          )}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                      {lang === 'bn'
                        ? 'প্রদত্ত নিবন্ধন কোড ও মোবাইল নম্বরের সাথে কোনো নিবন্ধন পাওয়া যায়নি। সঠিক কোড ও নম্বর যাচাই করে আবার চেষ্টা করুন।'
                        : 'No registration matched that code and mobile number. Please check both fields and try again.'}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 2-Column Event Cards Grid */}
            {filteredEvents.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  {lang === 'bn'
                    ? 'এই বিভাগে এখনো কোনো অনুষ্ঠান নেই।'
                    : 'No events found in this filter.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={openCreateEvent}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                  >
                    {lang === 'bn'
                      ? 'প্রথম অনুষ্ঠান তৈরি করুন'
                      : 'Create First Event'}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredEvents.map((ev, index) => {
                  const pubAttendees = publicAttendeesMap[ev.eventId] ?? [];
                  const goingCount = pubAttendees
                    .filter(
                      (a) =>
                        a.status === 'going' && a.approvalStatus !== 'rejected'
                    )
                    .reduce((sum, a) => sum + (a.guests || 1), 0);

                  const evRsvps = rsvpMap[ev.eventId] ?? [];
                  const myRsvp = user
                    ? evRsvps.find((r) => r.attendeeUid === user.uid) ?? null
                    : null;

                  const canManageThis =
                    isAdmin || isEventManagerForEvent(user, ev);
                  const displayCode =
                    ev.eventCode || generateEventCode(index + 1);
                  const isConfirmingDelete = confirmDeleteEventId === ev.eventId;

                  return (
                    <article
                      key={ev.eventId}
                      className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
                    >
                      <div className="space-y-4">
                        {/* Top Row: Event Code · Confirmed Count + Status */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="px-2.5 py-1 text-xs font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-md">
                            {displayCode}
                          </span>

                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md font-mono tabular-nums">
                              <Users
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {lang === 'bn'
                                  ? `নিবন্ধিত: ${goingCount} জন`
                                  : `Registered: ${goingCount}`}
                              </span>
                            </span>

                            <span
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                                ev.status === 'open'
                                  ? 'bg-emerald-800 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {ev.status === 'open'
                                ? lang === 'bn'
                                  ? 'আসন্ন'
                                  : 'Upcoming'
                                : lang === 'bn'
                                  ? 'সম্পন্ন'
                                  : 'Completed'}
                            </span>
                          </div>
                        </div>

                        {/* Title & Description */}
                        <div className="space-y-1.5">
                          <h3 className="text-xl font-bold text-slate-900 leading-snug">
                            {ev.title}
                          </h3>
                          {ev.description && (
                            <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                              {ev.description}
                            </p>
                          )}
                        </div>

                        {/* Date, Venue & Coordinator Info */}
                        <div className="space-y-2 text-xs sm:text-sm text-slate-700">
                          <p className="flex items-center gap-2">
                            <Clock
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              <strong className="font-semibold">
                                {lang === 'bn'
                                  ? 'তারিখ ও সময়:'
                                  : 'Date & Time:'}
                              </strong>{' '}
                              {ev.eventDate}
                            </span>
                          </p>
                          <p className="flex items-center gap-2">
                            <MapPin
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              <strong className="font-semibold">
                                {lang === 'bn' ? 'স্থান:' : 'Venue:'}
                              </strong>{' '}
                              {ev.venue}
                            </span>
                          </p>
                          {ev.managerName && (
                            <p className="flex items-center gap-2">
                              <ShieldCheck
                                className="w-4 h-4 text-emerald-700 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                <strong className="font-semibold">
                                  {lang === 'bn'
                                    ? 'দায়িত্বপ্রাপ্ত পরিচালক:'
                                    : 'Event Coordinator:'}
                                </strong>{' '}
                                {ev.managerName}
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Categories / Fee & My Code Strip */}
                        <div className="flex flex-wrap items-center gap-2">
                          {ev.categories && ev.categories.length > 0 ? (
                            ev.categories.map((cat) => (
                              <span
                                key={cat.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700"
                              >
                                <span>{cat.label}:</span>
                                <strong className="font-mono text-emerald-800">
                                  {cat.fee === 0
                                    ? lang === 'bn'
                                      ? 'ফ্রি'
                                      : 'Free'
                                    : `৳${cat.fee.toLocaleString()}`}
                                </strong>
                              </span>
                            ))
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                              <Coins
                                className="w-3.5 h-3.5 text-emerald-700"
                                aria-hidden="true"
                              />
                              <span>
                                {lang === 'bn' ? 'অংশগ্রহণ ফি:' : 'Fee:'}
                              </span>
                              <span className="font-mono font-bold text-emerald-800">
                                {ev.feeAmount === 0
                                  ? lang === 'bn'
                                    ? 'ফ্রি'
                                    : 'Free'
                                  : `৳ ${ev.feeAmount.toLocaleString()}`}
                              </span>
                              {ev.feeNote && (
                                <span className="text-slate-500">
                                  · {ev.feeNote}
                                </span>
                              )}
                            </div>
                          )}

                          {myRsvp?.registrationCode && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyCode(myRsvp.registrationCode!)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-md text-xs font-mono font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                              title="Copy your registration code"
                            >
                              <span>
                                {lang === 'bn' ? 'আমার কোড:' : 'My Code:'}{' '}
                                {myRsvp.registrationCode}
                              </span>
                              {copiedCode === myRsvp.registrationCode ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>

                        {/* Manager / Admin Quick Bar */}
                        {canManageThis && (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedManagedEventId(ev.eventId);
                                setPortalView('manage');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer"
                            >
                              <Settings2 className="w-3 h-3" />
                              <span>
                                {lang === 'bn' ? 'পরিচালনা' : 'Manage'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyRegistrationLink(ev)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'লিংক' : 'Link'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditEvent(ev, index)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                            </button>

                            {isAdmin &&
                              (isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteEvent(ev.eventId)
                                    }
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                                  >
                                    {lang === 'bn'
                                      ? 'নিশ্চিত ডিলিট'
                                      : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteEventId(null)
                                    }
                                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'না' : 'No'}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteEventId(ev.eventId)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>
                                    {lang === 'bn' ? 'ডিলিট' : 'Delete'}
                                  </span>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-slate-500">
                          {lang === 'bn'
                            ? 'লগইন ছাড়াও নিবন্ধন করতে পারবেন (জিমেইল লগইন করলে নাম অটো-ফিল হবে)'
                            : 'Register with or without Google sign-in'}
                        </p>

                        {ev.status === 'open' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRegInitialStatus(undefined);
                              setRegModalEventId(ev.eventId);
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <CheckCircle2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {myRsvp
                                ? lang === 'bn'
                                  ? 'তথ্য আপডেট ও তালিকা'
                                  : 'Update & Attendees'
                                : lang === 'bn'
                                  ? 'অংশগ্রহণ নিবন্ধন'
                                  : 'Register Now'}
                            </span>
                            <ArrowRight
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRegInitialStatus(undefined);
                              setRegModalEventId(ev.eventId);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <span>
                              {lang === 'bn'
                                ? 'নিবন্ধন বন্ধ রয়েছে · তালিকা'
                                : 'Registration Closed · List'}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : /* ELECTIONS TAB (Strictly requires verified Gmail for 1-person-1-vote) */
      !user || !user.emailVerified ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto space-y-4">
          <Vote className="w-9 h-9 text-emerald-800 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900">
            {lang === 'bn'
              ? 'নির্বাচনে ভোট দিতে গুগল দিয়ে লগইন করুন'
              : 'Sign In to Vote in Batch Elections'}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'bn'
              ? 'প্রতিটি ভেরিফায়েড জিমেইল অ্যাকাউন্ট থেকে মাত্র ১টি করে ভোট নিশ্চিত করতে নির্বাচন প্যানেলে গুগল লগইন আবশ্যক।'
              : 'To guarantee strictly 1 ballot per verified member, Google sign-in is required for batch elections.'}
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {lang === 'bn' ? 'গুগল দিয়ে লগইন করুন' : 'Sign in with Google'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={openCreateElection}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'নতুন নির্বাচন তৈরি করুন'
                    : 'Create New Election'}
                </span>
              </button>
            </div>
          )}

          {elections.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                {lang === 'bn'
                  ? 'এখনো কোনো নির্বাচন বা ভোট প্যানেল তৈরি করা হয়নি।'
                  : 'No elections have been created yet.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateElection}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                >
                  {lang === 'bn'
                    ? 'প্রথম নির্বাচন তৈরি করুন'
                    : 'Create First Election'}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
              {/* Election List */}
              <div className="space-y-3">
                {elections.map((el) => {
                  const isActive = activeElection?.electionId === el.electionId;
                  const isConfirmingDelete =
                    confirmDeleteElectionId === el.electionId;

                  return (
                    <div
                      key={el.electionId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedElectionId(el.electionId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedElectionId(el.electionId);
                        }
                      }}
                      className={`bg-white border rounded-xl p-4 cursor-pointer transition-colors space-y-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${
                        isActive
                          ? 'border-emerald-800 ring-1 ring-emerald-800/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {el.title}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            el.status === 'open'
                              ? 'text-emerald-800'
                              : 'text-slate-500'
                          }`}
                        >
                          {el.status === 'open'
                            ? lang === 'bn'
                              ? 'ভোট চলছে'
                              : 'Voting Open'
                            : lang === 'bn'
                              ? 'ভোট শেষ'
                              : 'Closed'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2">
                        {el.description ||
                          `${el.candidates.length} candidates`}
                      </p>

                      {isAdmin && (
                        <div
                          className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditElection(el)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                          </button>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteElection(el.electionId)
                                }
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                              >
                                {lang === 'bn' ? 'নিশ্চিত ডিলিট' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteElectionId(null)}
                                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                {lang === 'bn' ? 'না' : 'No'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteElectionId(el.electionId)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'ডিলিট' : 'Delete'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Election Ballot & Results */}
              {activeElection && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">
                        {activeElection.title}
                      </h3>
                      {activeElection.description && (
                        <p className="mt-1.5 text-sm text-slate-600">
                          {activeElection.description}
                        </p>
                      )}
                    </div>
                    <div className="text-xs font-mono font-semibold text-slate-700 shrink-0 tabular-nums">
                      {lang === 'bn'
                        ? `মোট ভোট: ${votes.length}`
                        : `Total Votes: ${votes.length}`}
                    </div>
                  </div>

                  {myVote && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
                      <span>
                        {lang === 'bn'
                          ? 'আপনার জিমেইল অ্যাকাউন্ট থেকে ভোট সম্পন্ন হয়েছে (প্রতি জনে ১টি ভোট)।'
                          : 'Your Gmail ballot has been cast (1 vote per member).'}
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    {activeElection.candidates.map((cand) => {
                      const count = votes.filter(
                        (v) => v.candidateId === cand.id
                      ).length;
                      const pct =
                        votes.length > 0
                          ? Math.round((count / votes.length) * 100)
                          : 0;
                      const isMyChoice = myVote?.candidateId === cand.id;
                      const canVote =
                        activeElection.status === 'open' && !myVote && !votingBusy;

                      return (
                        <div
                          key={cand.id}
                          className={`p-4 border rounded-xl space-y-2.5 ${
                            isMyChoice
                              ? 'border-emerald-800 bg-emerald-50/40'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h4 className="text-sm font-bold text-slate-900">
                                {cand.name}
                                {isMyChoice && (
                                  <span className="ml-2 text-xs font-semibold text-emerald-800">
                                    ✓ {lang === 'bn' ? 'আপনার ভোট' : 'Your Vote'}
                                  </span>
                                )}
                              </h4>
                              {cand.info && (
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {cand.info}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                                {count} {lang === 'bn' ? 'ভোট' : 'votes'} ({pct}
                                %)
                              </span>

                              {canVote && (
                                <button
                                  type="button"
                                  onClick={() => handleVote(cand.id)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Vote className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'bn' ? 'ভোট দিন' : 'Vote'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-800 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {votes.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-500 mb-1.5">
                        {lang === 'bn'
                          ? 'অংশগ্রহণকারী ভোটারদের তালিকা:'
                          : 'Voters Participated:'}
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {votes.map((v) => v.voterName).join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PUBLIC / GMAIL EVENT PARTICIPATION REGISTRATION MODAL */}
      {modalEvent && (
        <EventRegistrationModal
          event={modalEvent}
          user={user}
          contacts={contacts}
          existingRsvp={
            user
              ? (rsvpMap[modalEvent.eventId] ?? []).find(
                  (r) => r.attendeeUid === user.uid
                ) ?? null
              : null
          }
          publicAttendees={publicAttendeesMap[modalEvent.eventId] ?? []}
          initialStatus={regInitialStatus}
          lang={lang}
          onSignIn={onSignIn}
          onNotify={onNotify}
          onRegistered={(code, mobile) => {
            setCheckCode(code);
            setCheckMobile(mobile);
          }}
          onClose={() => setRegModalEventId(null)}
        />
      )}

      {/* CREATE / EDIT EVENT MODAL (Admin & Event Manager) */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setEventModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingEvent
                  ? lang === 'bn'
                    ? 'অনুষ্ঠান এডিট ও পরিচালক সেটিংস'
                    : 'Edit Event & Coordinator Settings'
                  : lang === 'bn'
                    ? 'নতুন অনুষ্ঠান তৈরি করুন'
                    : 'Create New Event'}
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEvent}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'ইভেন্ট কোড *' : 'Event Code *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={evCode}
                    onChange={(e) => setEvCode(e.target.value)}
                    placeholder="EVT-2026-001"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'অনুষ্ঠানের নাম *' : 'Event Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="e.g., STAT 2nd Batch Grand Reunion 2027"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'তারিখ ও সময় *' : 'Date & Time *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    placeholder="e.g., 15 Jan 2027, 10:00 AM"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'অবস্থা (Status)' : 'Status'}
                  </label>
                  <select
                    value={evStatus}
                    onChange={(e) =>
                      setEvStatus(e.target.value as 'open' | 'closed')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  >
                    <option value="open">
                      {lang === 'bn' ? 'চলমান ও আসন্ন (Open)' : 'Upcoming / Open'}
                    </option>
                    <option value="closed">
                      {lang === 'bn'
                        ? 'সম্পন্ন / বন্ধ (Closed)'
                        : 'Completed / Closed'}
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'স্থান (Venue) *' : 'Venue *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={evVenue}
                  onChange={(e) => setEvVenue(e.target.value)}
                  placeholder="e.g., Jagannath University Campus / Resort"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'সাধারণ ফি (০ দিলে ফ্রি)'
                      : 'Base Fee (0 = Free)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={evFee}
                    onChange={(e) => setEvFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'ফি সংক্রান্ত নোট (ঐচ্ছিক)'
                      : 'Fee Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={evFeeNote}
                    onChange={(e) => setEvFeeNote(e.target.value)}
                    placeholder="e.g., Per person / bKash 017..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              {/* Per-Event Assigned Coordinator / Manager (Admin & Super Admin only) */}
              {isAdmin && (
                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-emerald-950">
                      {lang === 'bn'
                        ? 'দায়িত্বপ্রাপ্ত পরিচালক (Event Coordinator)'
                        : 'Assigned Event Coordinator'}
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        if (val.startsWith('u:')) {
                          const found = registeredUsers.find(
                            (u) => u.uid === val.slice(2)
                          );
                          if (found) {
                            setEvManagerUid(found.uid);
                            setEvManagerEmail(found.email.toLowerCase());
                            setEvManagerName(found.displayName);
                          }
                        } else if (val.startsWith('c:')) {
                          const found = contactsWithEmail.find(
                            (c) => c.id === val.slice(2)
                          );
                          if (found) {
                            const matchedUser = registeredUsers.find(
                              (u) =>
                                u.email.toLowerCase() ===
                                found.email.toLowerCase()
                            );
                            setEvManagerUid(matchedUser?.uid || '');
                            setEvManagerEmail(found.email.toLowerCase());
                            setEvManagerName(found.name);
                          }
                        }
                        e.target.value = '';
                      }}
                      className="px-2 py-1 text-[11px] bg-white border border-emerald-200 rounded-md max-w-[210px]"
                    >
                      <option value="">
                        {lang === 'bn'
                          ? '+ বন্ধু বা ইউজার নির্বাচন করুন'
                          : '+ Pick Batchmate / User'}
                      </option>
                      {registeredUsers.length > 0 && (
                        <optgroup
                          label={
                            lang === 'bn'
                              ? 'লগইনকৃত বন্ধুরা'
                              : 'Signed-in Members'
                          }
                        >
                          {registeredUsers.map((u) => (
                            <option key={u.uid} value={`u:${u.uid}`}>
                              {u.displayName} ({u.email})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {contactsWithEmail.length > 0 && (
                        <optgroup
                          label={
                            lang === 'bn'
                              ? 'ডিরেক্টরি থেকে বন্ধু'
                              : 'From Directory'
                          }
                        >
                          {contactsWithEmail.map((c) => (
                            <option key={c.id} value={`c:${c.id}`}>
                              {c.name} ({c.email})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={120}
                      value={evManagerName}
                      onChange={(e) => setEvManagerName(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'পরিচালকের নাম (যেমন: রফিক)'
                          : 'Coordinator Name'
                      }
                      className="w-full px-3 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg"
                    />
                    <input
                      type="email"
                      maxLength={150}
                      value={evManagerEmail}
                      onChange={(e) => {
                        setEvManagerEmail(e.target.value);
                        setEvManagerUid('');
                      }}
                      placeholder={
                        lang === 'bn'
                          ? 'পরিচালকের জিমেইল (abc@gmail.com)'
                          : 'Coordinator Gmail'
                      }
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-emerald-200 rounded-lg"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-900/80 leading-snug">
                    {lang === 'bn'
                      ? 'যাঁকে দায়িত্ব দেবেন তাঁর নাম ও জিমেইল দিন। তিনি এই জিমেইল দিয়ে লগইন করলেই শুধু এই অনুষ্ঠানের পরিচালনা প্যানেল পাবেন।'
                      : 'When the assigned friend signs in with this Gmail, they unlock the coordinator console for this event.'}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'বিস্তারিত বিবরণ' : 'Description'}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={evIsPublic}
                  onChange={(e) => setEvIsPublic(e.target.checked)}
                />
                <span>
                  {lang === 'bn'
                    ? 'পাবলিক সাইটে দৃশ্যমান (লগইন ছাড়াই সবাই দেখতে ও নিবন্ধন করতে পারবেন)'
                    : 'Visible publicly (allow no-login viewing & registration)'}
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={evSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {evSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'bn' ? 'সেভ করুন' : 'Save Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT ELECTION MODAL */}
      {electionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setElectionModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingElection
                  ? lang === 'bn'
                    ? 'নির্বাচন এডিট করুন'
                    : 'Edit Election'
                  : lang === 'bn'
                    ? 'নতুন নির্বাচন তৈরি করুন'
                    : 'Create New Election'}
              </h3>
              <button
                type="button"
                onClick={() => setElectionModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveElection}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'নির্বাচনের নাম / বিষয় *'
                      : 'Election Title / Topic *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={elTitle}
                    onChange={(e) => setElTitle(e.target.value)}
                    placeholder="e.g., Alumni Representative Election"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'অবস্থা' : 'Status'}
                  </label>
                  <select
                    value={elStatus}
                    onChange={(e) =>
                      setElStatus(e.target.value as 'open' | 'closed')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  >
                    <option value="open">
                      {lang === 'bn' ? 'ভোট চলছে' : 'Open'}
                    </option>
                    <option value="closed">
                      {lang === 'bn' ? 'বন্ধ' : 'Closed'}
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'নির্বাচনের বিবরণ' : 'Description'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={elDesc}
                  onChange={(e) => setElDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {lang === 'bn'
                      ? 'প্রার্থীদের তালিকা (কমপক্ষে ২ জন) *'
                      : 'Candidates (Min 2) *'}
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const chosen = contacts.find(
                          (c) => c.id === e.target.value
                        );
                        if (!chosen) return;
                        setElCandidates((prev) => [
                          ...prev,
                          {
                            id: `cand_${Date.now()}_${prev.length + 1}`,
                            name: chosen.name,
                            info: chosen.workplaceSummary,
                          },
                        ]);
                        e.target.value = '';
                      }}
                      className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-slate-50 max-w-[170px]"
                    >
                      <option value="">
                        {lang === 'bn'
                          ? '+ তালিকা থেকে বন্ধু যোগ'
                          : '+ Pick from Batch'}
                      </option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        setElCandidates((prev) => [
                          ...prev,
                          {
                            id: `cand_${Date.now()}_${prev.length + 1}`,
                            name: '',
                            info: '',
                          },
                        ])
                      }
                      className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer"
                    >
                      + {lang === 'bn' ? 'প্রার্থী' : 'Add'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {elCandidates.map((cand, idx) => (
                    <div
                      key={cand.id}
                      className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        maxLength={100}
                        value={cand.name}
                        onChange={(e) =>
                          setElCandidates((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        placeholder={`${lang === 'bn' ? 'প্রার্থীর নাম' : 'Candidate'} #${idx + 1}`}
                        className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        maxLength={160}
                        value={cand.info}
                        onChange={(e) =>
                          setElCandidates((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, info: e.target.value } : item
                            )
                          )
                        }
                        placeholder={
                          lang === 'bn'
                            ? 'পদবি / কর্মস্থল (ঐচ্ছিক)'
                            : 'Role / Info (optional)'
                        }
                        className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                      {elCandidates.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setElCandidates((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label="Remove candidate"
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setElectionModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={elSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {elSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {lang === 'bn' ? 'নির্বাচন সেভ করুন' : 'Save Election'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
