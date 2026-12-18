import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  Globe,
  LayoutGrid,
  List,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { DetailInspector } from './components/DetailInspector';
import { DirectoryViews } from './components/DirectoryViews';
import { Header } from './components/Header';
import {
  OfflineIndicator,
  PWAInstallBanner,
} from './components/PWAInstallBanner';

const ApprovalPanel = lazy(() =>
  import('./components/ApprovalPanel').then((m) => ({
    default: m.ApprovalPanel,
  }))
);
const EditProfileModal = lazy(() =>
  import('./components/EditProfileModal').then((m) => ({
    default: m.EditProfileModal,
  }))
);
const EventRegistrationModal = lazy(() =>
  import('./components/EventRegistrationModal').then((m) => ({
    default: m.EventRegistrationModal,
  }))
);
const EventsAndElectionsPortal = lazy(() =>
  import('./components/EventsAndElectionsPortal').then((m) => ({
    default: m.EventsAndElectionsPortal,
  }))
);
const UserGuideModal = lazy(() =>
  import('./components/UserGuideModal').then((m) => ({
    default: m.UserGuideModal,
  }))
);
const BloodBankView = lazy(() =>
  import('./components/SecondaryTabs').then((m) => ({
    default: m.BloodBankView,
  }))
);
const WorkplacesView = lazy(() =>
  import('./components/SecondaryTabs').then((m) => ({
    default: m.WorkplacesView,
  }))
);
const ExportView = lazy(() =>
  import('./components/SecondaryTabs').then((m) => ({
    default: m.ExportView,
  }))
);
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  adminApproveEditRequest,
  adminRejectEditRequest,
  adminResetDirectoryBaseList,
  adminSaveContactDirectly,
  adminUploadDirectoryBaseList,
  checkAdminStatus,
  isSuperAdminUser,
  ProfileEditInput,
  submitEditRequest,
  subscribeAdmins,
  subscribeApprovedContacts,
  subscribeDirectoryBaseList,
  subscribeEditRequests,
  subscribeElections,
  subscribeEventRsvps,
  subscribeEvents,
  subscribePortalSettings,
  subscribePublicEventAttendees,
  subscribeRegisteredUsers,
  superAdminGrantAdmin,
  superAdminRevokeAdmin,
  superAdminSetDirectoryVisibility,
  syncUserAccount,
} from './services/directoryService';
import {
  ActiveTab,
  AdminUserDoc,
  ApprovedContactDoc,
  BatchElectionDoc,
  BatchEventDoc,
  BloodGroup,
  DirectoryVisibility,
  EditRequestDoc,
  EditRequestType,
  EventRsvpDoc,
  FriendContact,
  LanguageMode,
  PublicEventAttendeeDoc,
  SectorCategory,
  UserAccountDoc,
  ViewMode,
} from './types/contact';
import {
  buildContactsFromCsv,
  CSV_ASSET_PATH,
  DEPARTMENT_WEBSITE_URL,
  downloadTextFile,
  generateVCardStringWithPhotos,
  mergeApprovedContacts,
  normalizeSafeUrl,
} from './utils/contacts';
import { COPY } from './utils/i18n';
import { getGuideContent } from './utils/guideContent';

const LEGACY_CUSTOM_CSV_STORAGE_KEY = 'stat2_jnu_custom_csv_v1';
const DEFAULT_CSV_CACHE_KEY = 'stat2_jnu_default_csv_cache_v1';
const VISIBILITY_CACHE_KEY = 'stat2_portal_visibility_v1';
const ADMIN_CACHE_PREFIX = 'stat2_admin_uid_';
const SESSION_SYNC_PREFIX = 'stat2_synced_uid_';

function readCachedVisibility(): DirectoryVisibility {
  try {
    const val = localStorage.getItem(VISIBILITY_CACHE_KEY);
    return val === 'login_required' ? 'login_required' : 'public';
  } catch {
    return 'public';
  }
}

function readCachedAdminFlag(uid: string): boolean {
  try {
    return localStorage.getItem(`${ADMIN_CACHE_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

function getInitialCsvSnapshot(): {
  contacts: FriendContact[];
  rawCsv: string;
  hasCustom: boolean;
} {
  try {
    localStorage.removeItem(LEGACY_CUSTOM_CSV_STORAGE_KEY);
    const cachedDefault = localStorage.getItem(DEFAULT_CSV_CACHE_KEY);
    if (cachedDefault) {
      const parsed = buildContactsFromCsv(cachedDefault);
      if (parsed.length > 0) {
        return { contacts: parsed, rawCsv: cachedDefault, hasCustom: false };
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return { contacts: [], rawCsv: '', hasCustom: false };
}

const SECTOR_OPTIONS: SectorCategory[] = [
  'All',
  'Banking & Finance',
  'Govt. & Civil Service',
  'Education & Research',
  'Corporate & Industry',
  'Abroad',
  'Other & Location',
];

const BLOOD_OPTIONS: BloodGroup[] = [
  'All',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

export default function App() {
  const initialVisibility = useMemo(() => readCachedVisibility(), []);
  const initialCsv = useMemo(
    () =>
      initialVisibility === 'public'
        ? getInitialCsvSnapshot()
        : { contacts: [], rawCsv: '', hasCustom: false },
    [initialVisibility]
  );

  const [lang, setLang] = useState<LanguageMode>('bn');
  const [activeTab, setActiveTab] = useState<ActiveTab>('directory');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Firebase Auth & Role state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [admins, setAdmins] = useState<AdminUserDoc[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserAccountDoc[]>([]);
  const [approvedOverrides, setApprovedOverrides] = useState<
    ApprovedContactDoc[]
  >([]);
  const [editRequests, setEditRequests] = useState<EditRequestDoc[]>([]);
  const [events, setEvents] = useState<BatchEventDoc[]>([]);
  const [elections, setElections] = useState<BatchElectionDoc[]>([]);
  const [directoryVisibility, setDirectoryVisibility] =
    useState<DirectoryVisibility>(initialVisibility);
  const [portalSettingsLoaded, setPortalSettingsLoaded] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  // Base CSV contacts (hydrated instantaneously from cache if available)
  const [baseContacts, setBaseContacts] = useState<FriendContact[]>(
    initialCsv.contacts
  );
  const [rawCsv, setRawCsv] = useState<string>(initialCsv.rawCsv);
  const [hasCustomCsv, setHasCustomCsv] = useState<boolean>(
    initialCsv.hasCustom
  );
  const [loading, setLoading] = useState<boolean>(
    initialVisibility === 'public' && initialCsv.contacts.length === 0
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters & Selection
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSector, setSelectedSector] = useState<SectorCategory>('All');
  const [selectedBlood, setSelectedBlood] = useState<BloodGroup>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  // Edit / New Member modal state
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [editingFriend, setEditingFriend] = useState<FriendContact | null>(null);
  const [isAddingNewFriend, setIsAddingNewFriend] = useState<boolean>(false);

  // Feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Homepage quick event participation & deep-link state
  const [homeEventModalOpen, setHomeEventModalOpen] = useState(false);
  const [homeEventInitialStatus, setHomeEventInitialStatus] = useState<
    'going' | 'maybe' | 'not_going' | undefined
  >(undefined);
  const [homePublicAttendees, setHomePublicAttendees] = useState<
    PublicEventAttendeeDoc[]
  >([]);
  const [homeMyRsvp, setHomeMyRsvp] = useState<EventRsvpDoc | null>(null);
  const [deepLinkedEventId, setDeepLinkedEventId] = useState<string | null>(
    null
  );
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [printingGuide, setPrintingGuide] = useState(false);

  const t = COPY[lang];

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handlePrintGuide = useCallback(() => {
    setPrintingGuide(true);
    const cleanup = () => {
      setPrintingGuide(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 80);
  }, []);

  // Support #event=<eventId> shared links
  useEffect(() => {
    const parseHash = () => {
      const match = window.location.hash.match(/^#event=([a-zA-Z0-9_-]+)$/);
      if (match && match[1]) {
        setDeepLinkedEventId(match[1]);
        setActiveTab('portal');
      }
    };
    parseHash();
    window.addEventListener('hashchange', parseHash);
    return () => window.removeEventListener('hashchange', parseHash);
  }, []);

  // Non-blocking Auth Readiness Gate (instant local role check + parallel background sync)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser && firebaseUser.emailVerified) {
        const superFlag = isSuperAdminUser(firebaseUser);
        const cachedAdmin = superFlag || readCachedAdminFlag(firebaseUser.uid);
        setIsSuperAdmin(superFlag);
        setIsAdmin(cachedAdmin);
        setFirestoreError(null);
        setAuthReady(true);

        // Background account sync (once per browser session)
        try {
          const syncedKey = `${SESSION_SYNC_PREFIX}${firebaseUser.uid}`;
          if (!sessionStorage.getItem(syncedKey)) {
            syncUserAccount(firebaseUser)
              .then(() => {
                try {
                  sessionStorage.setItem(syncedKey, '1');
                } catch {
                  // Ignore session storage errors
                }
              })
              .catch(() => {
                // Keep UI responsive even if background profile sync retries later
              });
          }
        } catch {
          syncUserAccount(firebaseUser).catch(() => {});
        }

        // Background admin verification in parallel
        if (!superFlag) {
          checkAdminStatus(firebaseUser)
            .then((verifiedAdmin) => {
              setIsAdmin(verifiedAdmin);
              try {
                if (verifiedAdmin) {
                  localStorage.setItem(
                    `${ADMIN_CACHE_PREFIX}${firebaseUser.uid}`,
                    '1'
                  );
                } else {
                  localStorage.removeItem(
                    `${ADMIN_CACHE_PREFIX}${firebaseUser.uid}`
                  );
                }
              } catch {
                // Ignore storage errors
              }
            })
            .catch(() => {});
        }
      } else {
        setIsSuperAdmin(false);
        setIsAdmin(false);
        setAdmins([]);
        setRegisteredUsers([]);
        setApprovedOverrides([]);
        setEditRequests([]);
        setElections([]);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Public vs Login-Only visibility switch subscription (persisted in localStorage for instant boot)
  useEffect(() => {
    const unsubscribe = subscribePortalSettings(
      (vis) => {
        setDirectoryVisibility(vis);
        setPortalSettingsLoaded(true);
        try {
          localStorage.setItem(VISIBILITY_CACHE_KEY, vis);
        } catch {
          // Ignore storage errors
        }
      },
      () => {
        setPortalSettingsLoaded(true);
      }
    );
    return unsubscribe;
  }, []);

  // Public Events subscription (works with or without login)
  useEffect(() => {
    if (!authReady) return;
    return subscribeEvents(user, isAdmin, setEvents, () => {
      setFirestoreError(
        'তথ্য আপডেট লোড করতে সাময়িক সমস্যা হচ্ছে, অনুগ্রহ করে পেজটি রিফ্রেশ করুন।'
      );
    });
  }, [authReady, user, isAdmin]);

  const canViewDirectory =
    directoryVisibility === 'public' || Boolean(user && user.emailVerified);

  // Verified-member Firestore subscriptions
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const onSubError = () => {
      setFirestoreError(
        'তথ্য আপডেট লোড করতে সাময়িক সমস্যা হচ্ছে, অনুগ্রহ করে পেজটি রিফ্রেশ করুন।'
      );
    };

    let unsubContacts = () => {};
    let unsubRequests = () => {};
    let unsubElections = () => {};
    let unsubAdmins = () => {};
    let unsubUsers = () => {};

    try {
      unsubContacts = subscribeApprovedContacts(
        setApprovedOverrides,
        onSubError
      );
      unsubRequests = subscribeEditRequests(
        user,
        isAdmin,
        setEditRequests,
        onSubError
      );
      unsubElections = subscribeElections(setElections, onSubError);
      if (isAdmin) {
        unsubAdmins = subscribeAdmins(setAdmins, onSubError);
        unsubUsers = subscribeRegisteredUsers(setRegisteredUsers, onSubError);
      }
    } catch {
      onSubError();
    }

    return () => {
      unsubContacts();
      unsubRequests();
      unsubElections();
      unsubAdmins();
      unsubUsers();
    };
  }, [authReady, user, isAdmin]);

  const loadDefaultCsv = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const response = await fetch(CSV_ASSET_PATH);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const csvText = await response.text();
      const parsed = buildContactsFromCsv(csvText);
      setBaseContacts(parsed);
      setRawCsv(csvText);
      setHasCustomCsv(false);
      setSelectedId((prev) => prev ?? (parsed[0]?.id ?? null));
      try {
        localStorage.setItem(DEFAULT_CSV_CACHE_KEY, csvText);
      } catch {
        // Ignore storage quota errors
      }
    } catch {
      if (!silent) {
        setLoadError(
          'Could not load batch directory. Please refresh and try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!portalSettingsLoaded) return;
    if (!canViewDirectory) {
      setBaseContacts([]);
      setRawCsv('');
      setHasCustomCsv(false);
      setSelectedId(null);
      setLoading(false);
      setLoadError(null);
      return;
    }

    let isUsingDbList = false;
    const unsubscribe = subscribeDirectoryBaseList(
      (dbCsv) => {
        if (dbCsv) {
          const parsed = buildContactsFromCsv(dbCsv);
          if (parsed.length > 0) {
            isUsingDbList = true;
            setBaseContacts(parsed);
            setRawCsv(dbCsv);
            setHasCustomCsv(true);
            setSelectedId((prev) => prev ?? parsed[0].id);
            setLoading(false);
            setLoadError(null);
            try {
              localStorage.setItem(DEFAULT_CSV_CACHE_KEY, dbCsv);
            } catch {
              // Ignore storage quota errors
            }
            return;
          }
        }
        isUsingDbList = false;
        loadDefaultCsv(baseContacts.length > 0);
      },
      () => {
        if (!isUsingDbList) {
          loadDefaultCsv(baseContacts.length > 0);
        }
      }
    );

    if (baseContacts.length === 0) {
      loadDefaultCsv(false);
    }

    return unsubscribe;
  }, [portalSettingsLoaded, canViewDirectory, loadDefaultCsv]);

  const contacts = useMemo(() => {
    const merged = mergeApprovedContacts(baseContacts, approvedOverrides);
    const gmailPhotoByEmail = new Map<string, string>();
    if (user?.email && user.photoURL) {
      gmailPhotoByEmail.set(
        user.email.toLowerCase(),
        normalizeSafeUrl(user.photoURL)
      );
    }
    for (const u of registeredUsers) {
      if (u.email && u.photoUrl) {
        gmailPhotoByEmail.set(
          u.email.toLowerCase(),
          normalizeSafeUrl(u.photoUrl)
        );
      }
    }
    if (gmailPhotoByEmail.size === 0) return merged;
    return merged.map((c) => {
      if (c.photoUrl || !c.email) return c;
      const gmailPhoto = gmailPhotoByEmail.get(c.email.toLowerCase());
      return gmailPhoto ? { ...c, photoUrl: gmailPhoto } : c;
    });
  }, [baseContacts, approvedOverrides, user, registeredUsers]);

  const pendingCount = useMemo(
    () => editRequests.filter((r) => r.status === 'pending').length,
    [editRequests]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!copiedKey) return;
    const timer = setTimeout(() => setCopiedKey(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedKey]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast(
        lang === 'bn' ? 'সফলভাবে লগইন হয়েছে' : 'Signed in successfully'
      );
    } catch {
      showToast(
        lang === 'bn'
          ? 'গুগল লগইন সম্পন্ন হয়নি।'
          : 'Google sign-in was cancelled.'
      );
    }
  }, [lang, showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    showToast(lang === 'bn' ? 'লগআউট সম্পন্ন হয়েছে' : 'Signed out');
  }, [lang, showToast]);

  const handleRequestEdit = useCallback(
    async (friend: FriendContact) => {
      if (!user) {
        try {
          const cred = await signInWithGoogle();
          if (cred.user) {
            setEditingFriend(friend);
            setIsAddingNewFriend(false);
            setEditModalOpen(true);
          }
        } catch {
          showToast(
            lang === 'bn'
              ? 'তথ্য আপডেট করতে আগে গুগল দিয়ে লগইন করুন'
              : 'Please sign in with Google to submit updates'
          );
        }
        return;
      }
      setEditingFriend(friend);
      setIsAddingNewFriend(false);
      setEditModalOpen(true);
    },
    [user, lang, showToast]
  );

  const handleOpenAddFriend = useCallback(async () => {
    if (!user) {
      try {
        const cred = await signInWithGoogle();
        if (cred.user) {
          setEditingFriend(null);
          setIsAddingNewFriend(true);
          setEditModalOpen(true);
        }
      } catch {
        showToast(
          lang === 'bn'
            ? 'নতুন সদস্য এন্ট্রি করতে গুগল দিয়ে লগইন করুন'
            : 'Sign in with Google to add a new member'
        );
      }
      return;
    }
    setEditingFriend(null);
    setIsAddingNewFriend(true);
    setEditModalOpen(true);
  }, [user, lang, showToast]);

  const handleSubmitProfileEdit = useCallback(
    async (input: ProfileEditInput, requestType: EditRequestType) => {
      if (!user) return;
      if (isAdmin) {
        await adminSaveContactDirectly(user, input);
        showToast(
          lang === 'bn'
            ? `${input.name}-এর তথ্য সেভ ও প্রকাশ হয়েছে`
            : `Updated and published ${input.name}`
        );
      } else {
        await submitEditRequest(user, input, requestType);
        showToast(
          lang === 'bn'
            ? 'আপনার আবেদন অ্যাডমিন/সুপার অ্যাডমিন অ্যাপ্রুভালের জন্য পাঠানো হয়েছে'
            : 'Submitted for Admin approval'
        );
      }
    },
    [user, isAdmin, lang, showToast]
  );

  const handleApproveRequest = useCallback(
    async (req: EditRequestDoc, reviewNote: string) => {
      if (!user || !isAdmin) return;
      try {
        const existing = contacts.find((c) => c.id === req.contactId);
        const maxSerial = contacts.reduce(
          (max, c) => Math.max(max, c.serial),
          0
        );
        const serial = existing?.serial ?? maxSerial + 1;
        await adminApproveEditRequest(user, req, serial, reviewNote);
        showToast(
          lang === 'bn'
            ? `${req.proposedName}-এর আবেদন অ্যাপ্রুভ ও প্রকাশিত হয়েছে`
            : `Approved ${req.proposedName}`
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'আবেদন অ্যাপ্রুভ করতে সমস্যা হয়েছে, আবার চেষ্টা করুন'
            : 'Failed to approve request'
        );
      }
    },
    [user, isAdmin, contacts, lang, showToast]
  );

  const handleRejectRequest = useCallback(
    async (reqId: string, reviewNote: string) => {
      if (!user || !isAdmin) return;
      try {
        await adminRejectEditRequest(user, reqId, reviewNote);
        showToast(
          lang === 'bn' ? 'আবেদনটি বাতিল করা হয়েছে' : 'Request rejected'
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'আবেদন বাতিল করতে সমস্যা হয়েছে, আবার চেষ্টা করুন'
            : 'Failed to reject request'
        );
      }
    },
    [user, isAdmin, lang, showToast]
  );

  const handleGrantAdmin = useCallback(
    async (targetUser: UserAccountDoc) => {
      if (!user || !isSuperAdmin) return;
      try {
        await superAdminGrantAdmin(user, targetUser);
        showToast(
          lang === 'bn'
            ? `${targetUser.displayName}-কে অ্যাডমিন করা হয়েছে`
            : `Granted Admin role to ${targetUser.displayName}`
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'অ্যাডমিন দায়িত্ব প্রদান করা যায়নি'
            : 'Failed to grant Admin role'
        );
      }
    },
    [user, isSuperAdmin, lang, showToast]
  );

  const handleRevokeAdmin = useCallback(
    async (uid: string) => {
      if (!user || !isSuperAdmin) return;
      try {
        await superAdminRevokeAdmin(uid);
        showToast(
          lang === 'bn' ? 'অ্যাডমিন দায়িত্ব সরানো হয়েছে' : 'Removed Admin role'
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'অ্যাডমিন দায়িত্ব সরানো যায়নি'
            : 'Failed to remove Admin role'
        );
      }
    },
    [user, isSuperAdmin, lang, showToast]
  );

  const handleChangeDirectoryVisibility = useCallback(
    async (visibility: DirectoryVisibility) => {
      if (!user || !isSuperAdmin) return;
      try {
        await superAdminSetDirectoryVisibility(user, visibility);
        showToast(
          visibility === 'public'
            ? lang === 'bn'
              ? 'মূল তালিকা এখন সবার জন্য উন্মুক্ত (পাবলিক ভিউ)'
              : 'Directory switched to Public View'
            : lang === 'bn'
              ? 'মূল তালিকা এখন শুধু লগইন করা বন্ধুদের জন্য সংরক্ষিত'
              : 'Directory switched to Login-Only View'
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'দৃশ্যমানতা পরিবর্তন করা যায়নি, আবার চেষ্টা করুন'
            : 'Failed to update directory visibility'
        );
      }
    },
    [user, isSuperAdmin, lang, showToast]
  );

  const handleCopy = useCallback(
    async (text: string, key: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        showToast(`${label} — ${t.copiedToast}`);
      } catch {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopiedKey(key);
        showToast(`${label} — ${t.copiedToast}`);
      }
    },
    [showToast, t.copiedToast]
  );

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (selectedSector === 'Abroad') {
        if (!c.isAbroad) return false;
      } else if (selectedSector !== 'All' && c.sector !== selectedSector) {
        return false;
      }

      if (selectedBlood !== 'All' && c.bloodGroup !== selectedBlood) {
        return false;
      }

      if (!q) return true;

      return (
        c.name.toLowerCase().includes(q) ||
        c.workplaceFull.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.rawPhone.toLowerCase().includes(q) ||
        c.phones.some(
          (p) =>
            p.display.toLowerCase().includes(q) ||
            p.whatsappDisplay.toLowerCase().includes(q)
        ) ||
        c.bloodGroup.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [contacts, searchQuery, selectedSector, selectedBlood]);

  const selectedFriend = useMemo(() => {
    if (filteredContacts.length === 0) return null;
    return (
      filteredContacts.find((c) => c.id === selectedId) ??
      contacts.find((c) => c.id === selectedId) ??
      filteredContacts[0]
    );
  }, [filteredContacts, contacts, selectedId]);

  const handleSelectFriend = useCallback((friend: FriendContact) => {
    setSelectedId(friend.id);
    if (window.innerWidth < 1280) {
      setMobileDrawerOpen(true);
    }
  }, []);

  const handleSaveAllVcf = useCallback(async () => {
    if (contacts.length === 0) return;
    const vcf = await generateVCardStringWithPhotos(contacts);
    downloadTextFile(
      vcf,
      'STAT_2nd_Batch_JnU_All_Contacts.vcf',
      'text/vcard;charset=utf-8'
    );
    showToast(
      lang === 'bn'
        ? `${contacts.length} জন বন্ধুর কন্টাক্ট (ছবি ও STAT 2nd Batch ট্যাগসহ) ডাউনলোড হয়েছে`
        : `Downloaded ${contacts.length} contacts with photos & STAT 2nd Batch tag`
    );
  }, [contacts, lang, showToast]);

  const handleSaveFilteredVcf = useCallback(async () => {
    if (filteredContacts.length === 0) return;
    const vcf = await generateVCardStringWithPhotos(filteredContacts);
    downloadTextFile(
      vcf,
      'STAT_2nd_Batch_JnU_Filtered_Contacts.vcf',
      'text/vcard;charset=utf-8'
    );
    showToast(
      lang === 'bn'
        ? `${filteredContacts.length} জন বন্ধুর কন্টাক্ট (ছবি ও STAT 2nd Batch ট্যাগসহ) ডাউনলোড হয়েছে`
        : `Downloaded ${filteredContacts.length} filtered contacts`
    );
  }, [filteredContacts, lang, showToast]);

  const handleSaveSingleVcf = useCallback(
    async (friend: FriendContact) => {
      const vcf = await generateVCardStringWithPhotos([friend]);
      const safeName = friend.name
        .replace(/[^a-z0-9]+/gi, '_')
        .replace(/^_|_$/g, '');
      downloadTextFile(
        vcf,
        `${safeName || 'friend'}_STAT_2nd_Batch.vcf`,
        'text/vcard;charset=utf-8'
      );
      showToast(
        lang === 'bn'
          ? `${friend.name}-এর কন্টাক্ট (ছবি ও STAT 2nd Batch ট্যাগসহ) মোবাইলে সেভ ফাইল ডাউনলোড হয়েছে`
          : `Saved contact with photo & STAT 2nd Batch tag for ${friend.name}`
      );
    },
    [lang, showToast]
  );

  const handleDownloadCsv = useCallback(() => {
    if (!rawCsv) return;
    downloadTextFile(
      rawCsv,
      'STAT_2nd_Batch_JnU_Directory.csv',
      'text/csv;charset=utf-8'
    );
  }, [rawCsv]);

  const handleUploadCsv = useCallback(
    async (csvText: string) => {
      if (!user || !isAdmin) {
        showToast(
          lang === 'bn'
            ? 'শুধুমাত্র অ্যাডমিন ও সুপার অ্যাডমিন নতুন তালিকা আপলোড করতে পারবেন'
            : 'Only Admin and Super Admin can upload directory lists'
        );
        return;
      }
      if (csvText.trim().length > 200000) {
        showToast(
          lang === 'bn'
            ? 'ফাইলটি অনেক বড় (সর্বোচ্চ ২০০ কেবি অনুমোদিত)'
            : 'Uploaded file is too large'
        );
        return;
      }
      const parsed = buildContactsFromCsv(csvText);
      if (parsed.length === 0) {
        showToast(
          lang === 'bn'
            ? 'সঠিক ফরম্যাটের তালিকা পাওয়া যায়নি'
            : 'No valid contact rows found in the uploaded file'
        );
        return;
      }
      try {
        await adminUploadDirectoryBaseList(user, csvText, parsed.length);
        setBaseContacts(parsed);
        setRawCsv(csvText);
        setHasCustomCsv(true);
        setSelectedId(parsed[0].id);
        setActiveTab('directory');
        try {
          localStorage.setItem(DEFAULT_CSV_CACHE_KEY, csvText);
        } catch {
          // Ignore storage quota errors
        }
        showToast(
          lang === 'bn'
            ? `${parsed.length} জন বন্ধুর তথ্য ডাটাবেজে আপলোড ও সবার জন্য হালনাগাদ হয়েছে`
            : `Uploaded ${parsed.length} contacts to the database for everyone`
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'তালিকা আপলোড করা যায়নি — শুধুমাত্র অ্যাডমিন ও সুপার অ্যাডমিনের অনুমতি রয়েছে'
            : 'Upload blocked: Admin or Super Admin authorization required'
        );
      }
    },
    [user, isAdmin, lang, showToast]
  );

  const handleResetCsv = useCallback(async () => {
    if (!user || !isAdmin) {
      showToast(
        lang === 'bn'
          ? 'শুধুমাত্র অ্যাডমিন ও সুপার অ্যাডমিন তালিকা রিসেট করতে পারবেন'
          : 'Only Admin and Super Admin can restore the original list'
      );
      return;
    }
    try {
      await adminResetDirectoryBaseList();
      await loadDefaultCsv(false);
      showToast(
        lang === 'bn'
          ? 'মূল তালিকা সবার জন্য পুনরুদ্ধার হয়েছে'
          : 'Restored original batch directory for everyone'
      );
    } catch {
      showToast(
        lang === 'bn'
          ? 'তালিকা পুনরুদ্ধার করা যায়নি'
          : 'Failed to restore original directory'
      );
    }
  }, [user, isAdmin, loadDefaultCsv, lang, showToast]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedSector('All');
    setSelectedBlood('All');
  }, []);

  const uniqueBloodCount = useMemo(
    () =>
      new Set(
        contacts.map((c) => c.bloodGroup).filter((b) => b && b !== 'N/A')
      ).size,
    [contacts]
  );
  const abroadCount = useMemo(
    () => contacts.filter((c) => c.isAbroad).length,
    [contacts]
  );
  const verifiedEmailCount = useMemo(
    () => contacts.filter((c) => c.email.includes('@')).length,
    [contacts]
  );

  const openEvents = useMemo(
    () => events.filter((ev) => ev.status === 'open'),
    [events]
  );
  const featuredOpenEvent = openEvents[0] ?? null;

  // Live attendee count & user's own RSVP for homepage featured event
  useEffect(() => {
    if (!featuredOpenEvent) {
      setHomePublicAttendees([]);
      setHomeMyRsvp(null);
      return;
    }
    const unsubPub = subscribePublicEventAttendees(
      featuredOpenEvent.eventId,
      setHomePublicAttendees
    );
    let unsubOwn = () => {};
    if (user && user.emailVerified) {
      unsubOwn = subscribeEventRsvps(
        featuredOpenEvent.eventId,
        user,
        false,
        (list) => {
          setHomeMyRsvp(
            list.find((r) => r.attendeeUid === user.uid) ?? null
          );
        }
      );
    } else {
      setHomeMyRsvp(null);
    }
    return () => {
      unsubPub();
      unsubOwn();
    };
  }, [featuredOpenEvent, user]);

  const featuredGoingCount = useMemo(
    () =>
      homePublicAttendees
        .filter((a) => a.status === 'going' && a.approvalStatus !== 'rejected')
        .reduce((sum, a) => sum + (a.guests || 1), 0),
    [homePublicAttendees]
  );

  const printableGuide = useMemo(() => getGuideContent(lang), [lang]);

  return (
    <>
      <div
        className={`min-h-screen flex flex-col bg-slate-50 text-slate-900 ${
          printingGuide ? 'print:hidden' : ''
        }`}
      >
        <PWAInstallBanner lang={lang} onNotify={showToast} />
        <Header
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setMobileDrawerOpen(false);
          }}
          onSaveAllContacts={handleSaveAllVcf}
          onOpenGuide={() => setGuideModalOpen(true)}
          lang={lang}
          totalContacts={canViewDirectory ? contacts.length : 0}
          pendingCount={pendingCount}
          isAdmin={isAdmin}
        />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Masthead & Language Switch */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {t.mastheadTitle}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              {t.mastheadSubtitle}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <a
                href={DEPARTMENT_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-teal-800 hover:text-teal-950 hover:underline break-all"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t.deptWebsiteLabel}: {DEPARTMENT_WEBSITE_URL}
                </span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div
            className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto shrink-0"
            role="group"
            aria-label="Language switch"
          >
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English
            </button>
          </div>
        </section>

        {/* Account, Super Admin & New Member Bar */}
        <section className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                {isSuperAdmin ? (
                  <Crown
                    className="w-5 h-5 text-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    className={`w-5 h-5 shrink-0 ${
                      isAdmin ? 'text-teal-700' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 text-xs sm:text-sm">
                  <span className="font-semibold text-slate-900">
                    {user.displayName || user.email}
                  </span>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={
                      isSuperAdmin
                        ? 'font-semibold text-amber-700'
                        : isAdmin
                          ? 'font-semibold text-teal-800'
                          : 'text-slate-600'
                    }
                  >
                    {isSuperAdmin
                      ? lang === 'bn'
                        ? 'সুপার অ্যাডমিন (Super Admin)'
                        : 'Super Admin'
                      : isAdmin
                        ? lang === 'bn'
                          ? 'অ্যাডমিন (Admin)'
                          : 'Admin'
                        : lang === 'bn'
                          ? 'ব্যাচের বন্ধু (Member)'
                          : 'Batch Member'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setGuideModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? 'ব্যবহার নির্দেশিকা (PDF)'
                      : 'User Guide (PDF)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddFriend}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn' ? 'নতুন সদস্য এন্ট্রি' : 'New Member Entry'}
                  </span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('approvals')}
                    className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {lang === 'bn'
                      ? `অ্যাপ্রুভাল (${pendingCount})`
                      : `Approvals (${pendingCount})`}
                  </button>
                )}

                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('approvals')}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {lang === 'bn'
                      ? `আমার আবেদন (${editRequests.length})`
                      : `My Requests (${editRequests.length})`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লগআউট' : 'Sign out'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs sm:text-sm text-slate-700">
                {lang === 'bn'
                  ? 'নতুন সদস্য এন্ট্রি, পাসপোর্ট ছবি আপলোড, অনুষ্ঠান ও নির্বাচনে ভোট দিতে গুগল দিয়ে লগইন করুন।'
                  : 'Sign in with Google to add new members, upload passport photos, RSVP to events, and vote in elections.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setGuideModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? 'ব্যবহার নির্দেশিকা (PDF)'
                      : 'User Guide (PDF)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddFriend}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn' ? 'নতুন সদস্য এন্ট্রি' : 'New Member'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'গুগল দিয়ে লগইন করুন'
                      : 'Sign in with Google'}
                  </span>
                </button>
              </div>
            </>
          )}
        </section>

        {firestoreError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs">
            {firestoreError}
          </div>
        )}

        {/* 4-column Summary KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">
              {t.statTotalFriends}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {loading || !canViewDirectory ? '—' : contacts.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">
              {t.statBloodGroups}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-red-700 tabular-nums">
              {loading || !canViewDirectory ? '—' : uniqueBloodCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">{t.statAbroad}</p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {loading || !canViewDirectory ? '—' : abroadCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">{t.statEmails}</p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {loading || !canViewDirectory ? '—' : verifiedEmailCount}
            </p>
          </div>
        </section>

        {!canViewDirectory &&
        (activeTab === 'directory' ||
          activeTab === 'blood' ||
          activeTab === 'export') ? (
          <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4">
            <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-teal-700" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {lang === 'bn'
                ? 'সদস্যদের তালিকা দেখতে লগইন করুন'
                : 'Sign In Required to View Directory'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'ব্যাচের বন্ধুদের গোপনীয়তা রক্ষার্থে সুপার অ্যাডমিন এই মুহূর্তে তালিকাটি লগইন-সংরক্ষিত রেখেছেন। সকল বন্ধুদের নাম্বার, কর্মস্থল ও ব্লাড ব্যাংক দেখতে আপনার গুগল অ্যাকাউন্ট দিয়ে লগইন করুন।'
                : 'To protect batchmate privacy, the Super Admin has set the directory to Login-Only mode. Sign in with your verified Google account to access contacts, blood bank, and export tools.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? 'গুগল দিয়ে লগইন করুন' : 'Sign in with Google'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setGuideModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'ব্যবহার নির্দেশিকা (PDF)'
                    : 'User Guide (PDF)'}
                </span>
              </button>
            </div>
          </section>
        ) : loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="h-11 bg-slate-100 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => loadDefaultCsv(false)}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : activeTab === 'directory' ? (
          <section className="space-y-4">
            {/* Homepage Upcoming Event Quick Participation Banner (No Login Required) */}
            {featuredOpenEvent && (
              <div className="bg-white border border-emerald-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'bn' ? 'আসন্ন অনুষ্ঠান' : 'Upcoming Event'}
                      </span>
                    </span>
                    <span className="font-mono text-slate-500 font-semibold">
                      {featuredOpenEvent.eventCode || 'EVT-2026'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-800 tabular-nums">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'bn'
                          ? `নিবন্ধিত: ${featuredGoingCount} জন`
                          : `Registered: ${featuredGoingCount}`}
                      </span>
                    </span>
                  </div>

                  <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {featuredOpenEvent.title}
                  </h2>

                  <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      <strong>{lang === 'bn' ? 'তারিখ:' : 'Date:'}</strong>{' '}
                      {featuredOpenEvent.eventDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-700" />
                      <span>{featuredOpenEvent.venue}</span>
                    </span>
                    {featuredOpenEvent.managerName && (
                      <span>
                        <strong>
                          {lang === 'bn' ? 'পরিচালক:' : 'Coordinator:'}
                        </strong>{' '}
                        {featuredOpenEvent.managerName}
                      </span>
                    )}
                    {openEvents.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('portal')}
                        className="font-semibold text-emerald-800 hover:underline cursor-pointer"
                      >
                        {lang === 'bn'
                          ? `আরও ${openEvents.length - 1}টি অনুষ্ঠান দেখুন`
                          : `+${openEvents.length - 1} more events`}
                      </button>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setHomeEventInitialStatus('going');
                      setHomeEventModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lang === 'bn' ? 'হ্যাঁ, উপস্থিত হব' : 'Yes, Going'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHomeEventInitialStatus('not_going');
                      setHomeEventModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lang === 'bn' ? 'উপস্থিত হব না' : 'Not Going'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('portal')}
                    className="px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'সব অনুষ্ঠান' : 'All Events'}
                  </button>
                </div>
              </div>
            )}

            {/* Search & Filter Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    aria-label={t.searchPlaceholder}
                    className="w-full pl-10 pr-9 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="p-1 text-slate-400 hover:text-slate-700 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                  <select
                    value={selectedBlood}
                    onChange={(e) =>
                      setSelectedBlood(e.target.value as BloodGroup)
                    }
                    aria-label={t.bloodLabel}
                    className="px-3 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
                  >
                    {BLOOD_OPTIONS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg === 'All' ? t.allBlood : `${t.bloodLabel}: ${bg}`}
                      </option>
                    ))}
                  </select>

                  <div
                    className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                    role="group"
                    aria-label="View mode"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === 'table'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.tableView}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === 'cards'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.cardsView}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('workplaces')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        viewMode === 'workplaces'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'কর্মস্থল' : 'Workplaces'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {viewMode !== 'workplaces' && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SECTOR_OPTIONS.map((sector) => {
                      const isActive = selectedSector === sector;
                      return (
                        <button
                          key={sector}
                          type="button"
                          onClick={() => setSelectedSector(sector)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {sector === 'All' ? t.allSectors : sector}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
                    <span className="font-mono tabular-nums">
                      {t.showingCount}: {filteredContacts.length}/{contacts.length}
                    </span>
                    {(searchQuery ||
                      selectedSector !== 'All' ||
                      selectedBlood !== 'All') && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="text-teal-700 hover:text-teal-900 font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {t.resetFilters}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {viewMode === 'workplaces' ? (
              <Suspense
                fallback={
                  <div className="bg-white border border-slate-200 rounded-xl p-6 h-48 animate-pulse" />
                }
              >
                <WorkplacesView
                  contacts={contacts}
                  lang={lang}
                  onJumpToSector={(sector, query) => {
                    setSelectedSector(sector);
                    setSearchQuery(query ?? '');
                    setSelectedBlood('All');
                    setViewMode('table');
                  }}
                />
              </Suspense>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_348px] gap-5 items-start">
                <div className="min-w-0">
                  <DirectoryViews
                    friends={filteredContacts}
                    viewMode={viewMode}
                    selectedId={selectedFriend?.id ?? null}
                    onSelectFriend={handleSelectFriend}
                    onRequestEdit={handleRequestEdit}
                    lang={lang}
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    onSaveSingleVcf={handleSaveSingleVcf}
                    onResetFilters={handleResetFilters}
                  />
                </div>

                <aside className="hidden xl:block sticky top-24">
                  <DetailInspector
                    friend={selectedFriend}
                    lang={lang}
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    onSaveSingleVcf={handleSaveSingleVcf}
                    onRequestEdit={handleRequestEdit}
                  />
                </aside>
              </div>
            )}
          </section>
        ) : (
          <Suspense
            fallback={
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                {[...Array(4)].map((_, idx) => (
                  <div
                    key={idx}
                    className="h-12 bg-slate-100 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            }
          >
            {activeTab === 'blood' ? (
              <BloodBankView
                contacts={contacts}
                selectedBlood={selectedBlood}
                onSelectBlood={setSelectedBlood}
                onSelectFriend={(friend) => {
                  setSelectedId(friend.id);
                  setActiveTab('directory');
                  setViewMode('table');
                  if (window.innerWidth < 1280) {
                    setMobileDrawerOpen(true);
                  }
                }}
                lang={lang}
                copiedKey={copiedKey}
                onCopy={handleCopy}
              />
            ) : activeTab === 'portal' ? (
              <EventsAndElectionsPortal
                user={user}
                isAdmin={isAdmin}
                events={events}
                elections={elections}
                contacts={contacts}
                registeredUsers={registeredUsers}
                deepLinkedEventId={deepLinkedEventId}
                onClearDeepLink={() => setDeepLinkedEventId(null)}
                lang={lang}
                onSignIn={handleSignIn}
                onNotify={showToast}
              />
            ) : activeTab === 'approvals' ? (
              <ApprovalPanel
                user={user}
                isAdmin={isAdmin}
                isSuperAdmin={isSuperAdmin}
                requests={editRequests}
                contacts={contacts}
                admins={admins}
                registeredUsers={registeredUsers}
                lang={lang}
                onSignIn={handleSignIn}
                onApprove={handleApproveRequest}
                onReject={handleRejectRequest}
                onOpenAddFriend={handleOpenAddFriend}
                onGrantAdmin={handleGrantAdmin}
                onRevokeAdmin={handleRevokeAdmin}
                directoryVisibility={directoryVisibility}
                onChangeDirectoryVisibility={handleChangeDirectoryVisibility}
              />
            ) : (
              <ExportView
                allContacts={contacts}
                filteredContacts={filteredContacts}
                isAdmin={isAdmin}
                lang={lang}
                copiedKey={copiedKey}
                onCopy={handleCopy}
                onSaveAllVcf={handleSaveAllVcf}
                onSaveFilteredVcf={handleSaveFilteredVcf}
                onDownloadCsv={handleDownloadCsv}
                onUploadCsv={handleUploadCsv}
                hasCustomCsv={hasCustomCsv}
                onResetCsv={handleResetCsv}
              />
            )}
          </Suspense>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left: University & Department Info + Copyright */}
          <div className="space-y-2.5 text-xs text-slate-600">
            <p className="text-sm font-bold text-slate-900">
              Department of Statistics (STAT 2nd Batch) · Jagannath University
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href={DEPARTMENT_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-teal-800 hover:text-teal-950 hover:underline break-all"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{DEPARTMENT_WEBSITE_URL}</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {canViewDirectory
                  ? `${contacts.length} Batchmates Directory`
                  : 'Members Directory'}
              </span>
            </div>
            <p className="text-slate-500 pt-1">
              © 2026 NextBD All Rights Reserved.
            </p>
          </div>

          {/* Right: Technical Support & Developer Branding */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-teal-800">
                  {lang === 'bn'
                    ? 'কারিগরি সহযোগিতায়'
                    : 'Technical Support & Development'}
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  Developed by A K M Saidur Rahman
                </p>
                <p className="text-xs text-slate-600">
                  Assistant Programmer, DSHE, Rangpur Zone
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700 self-start sm:self-center">
                NextBD
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
              <a
                href="tel:+8801717850780"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? 'সাপোর্ট হটলাইন:' : 'Hotline:'} 01717850780
                </span>
              </a>

              <a
                href={`https://wa.me/8801717850780?text=${encodeURIComponent(
                  'আসসালামু আলাইকুম, আপনার সেবা সম্পর্কে বিস্তারিত জানতে চাই।'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ চ্যাট' : 'WhatsApp'}</span>
              </a>

              <a
                href="https://www.facebook.com/akmsrs"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Facebook</span>
              </a>

              <a
                href="https://m.me/akmsrs"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Messenger</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile / Tablet Profile Drawer */}
      {mobileDrawerOpen && selectedFriend && (
        <div
          className="xl:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <DetailInspector
              friend={selectedFriend}
              lang={lang}
              copiedKey={copiedKey}
              onCopy={handleCopy}
              onSaveSingleVcf={handleSaveSingleVcf}
              onRequestEdit={handleRequestEdit}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              isDrawer
            />
          </div>
        </div>
      )}

      {/* Profile Update / New Member Modal */}
      {editModalOpen && (
        <Suspense fallback={null}>
          <EditProfileModal
            isOpen={editModalOpen}
            friend={editingFriend}
            isNewFriend={isAddingNewFriend}
            nextSerial={contacts.length + 1}
            user={user}
            isAdmin={isAdmin}
            lang={lang}
            onClose={() => setEditModalOpen(false)}
            onSubmit={handleSubmitProfileEdit}
          />
        </Suspense>
      )}

      {/* Homepage Quick Event Registration Modal */}
      {homeEventModalOpen && featuredOpenEvent && (
        <Suspense fallback={null}>
          <EventRegistrationModal
            event={featuredOpenEvent}
            user={user}
            contacts={contacts}
            existingRsvp={homeMyRsvp}
            publicAttendees={homePublicAttendees}
            initialStatus={homeEventInitialStatus}
            lang={lang}
            onSignIn={handleSignIn}
            onNotify={showToast}
            onClose={() => setHomeEventModalOpen(false)}
          />
        </Suspense>
      )}

      {guideModalOpen && (
        <Suspense fallback={null}>
          <UserGuideModal
            isOpen={guideModalOpen}
            lang={lang}
            onClose={() => setGuideModalOpen(false)}
            onNotify={showToast}
            onPrintGuide={handlePrintGuide}
          />
        </Suspense>
      )}

      <OfflineIndicator lang={lang} />

      {/* Copy / Download / Status Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg"
        >
          <Check className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>

    {/* Dedicated Print-Only Clean User & Admin Guide */}
    {printingGuide && (
      <div className="hidden print:block p-8 bg-white text-slate-900 space-y-6">
        <div className="border-b border-slate-300 pb-4">
          <p className="text-xs font-bold text-teal-800">
            STAT 2nd Batch · Jagannath University
          </p>
          <h1 className="text-2xl font-bold mt-1">{printableGuide.title}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {printableGuide.subtitle}
          </p>
        </div>

        {printableGuide.sections.map((section) => (
          <div key={section.id} className="space-y-3">
            <div className="bg-slate-100 px-4 py-2.5 rounded-lg">
              <p className="text-xs font-semibold text-teal-800">
                {section.badge}
              </p>
              <h2 className="text-lg font-bold">{section.heading}</h2>
              <p className="text-xs text-slate-600 mt-0.5">{section.intro}</p>
            </div>
            <div className="space-y-2.5">
              {section.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded-lg p-3 break-inside-avoid"
                >
                  <h3 className="text-sm font-bold">{step.title}</h3>
                  <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )}
    </>
  );
}
