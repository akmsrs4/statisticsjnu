import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AdminUserDoc,
  ApprovedContactDoc,
  BatchElectionDoc,
  BatchEventDoc,
  DirectoryVisibility,
  EditRequestDoc,
  EditRequestType,
  ElectionCandidate,
  ElectionVoteDoc,
  EventAuditLogDoc,
  EventCategoryOption,
  EventCategorySelection,
  EventLedgerEntryDoc,
  EventRsvpDoc,
  EventStatusCheckDoc,
  PaymentStatus,
  PortalSettingsDoc,
  PublicEventAttendeeDoc,
  RsvpApprovalStatus,
  UserAccountDoc,
} from '../types/contact';
import { BATCH_LABEL, normalizeSafeUrl } from '../utils/contacts';

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function reportSnapshotError(
  error: unknown,
  operationType: OperationType,
  path: string,
  onError?: (err: unknown) => void
): void {
  try {
    handleFirestoreError(error, operationType, path);
  } catch (wrapped) {
    onError?.(wrapped);
  }
}

async function commitDeletesInChunks(refs: DocumentReference[]): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + CHUNK_SIZE)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export function isSuperAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
}

// --- Portal Visibility Settings (Super Admin Switch) ---

export function subscribePortalSettings(
  onUpdate: (visibility: DirectoryVisibility) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'settings/portal';
  return onSnapshot(
    doc(db, 'settings', 'portal'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate('public');
        return;
      }
      const data = snap.data() as Partial<PortalSettingsDoc>;
      onUpdate(
        data.directoryVisibility === 'login_required'
          ? 'login_required'
          : 'public'
      );
    },
    (error) => {
      reportSnapshotError(error, OperationType.GET, path, onError);
    }
  );
}

export async function superAdminSetDirectoryVisibility(
  superAdminUser: User,
  visibility: DirectoryVisibility
): Promise<void> {
  const path = 'settings/portal';
  try {
    await setDoc(doc(db, 'settings', 'portal'), {
      settingId: 'portal',
      directoryVisibility: visibility,
      updatedByUid: clampString(superAdminUser.uid, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeDirectoryBaseList(
  onUpdate: (csvContent: string | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'directory_lists/base';
  return onSnapshot(
    doc(db, 'directory_lists', 'base'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as { csvContent?: unknown };
      onUpdate(typeof data.csvContent === 'string' ? data.csvContent : null);
    },
    (error) => {
      reportSnapshotError(error, OperationType.GET, path, onError);
    }
  );
}

export async function adminUploadDirectoryBaseList(
  adminUser: User,
  csvContent: string,
  contactCount: number
): Promise<void> {
  const path = 'directory_lists/base';
  try {
    await setDoc(doc(db, 'directory_lists', 'base'), {
      listId: 'base',
      csvContent: csvContent.trim().slice(0, 200000),
      contactCount: Math.max(1, Math.min(5000, Math.round(contactCount))),
      updatedByUid: clampString(adminUser.uid, 128),
      updatedByName: clampString(
        adminUser.displayName || adminUser.email?.split('@')[0] || 'Admin',
        120
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminResetDirectoryBaseList(): Promise<void> {
  const path = 'directory_lists/base';
  try {
    await deleteDoc(doc(db, 'directory_lists', 'base'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncUserAccount(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const existingLinkedId = snap.exists()
      ? String(snap.data()?.linkedContactId || '')
      : '';

    await setDoc(ref, {
      uid: clampString(user.uid, 128),
      email: clampString(user.email, 150),
      displayName: clampString(user.displayName || user.email.split('@')[0], 100),
      photoUrl: clampString(user.photoURL || '', 500),
      linkedContactId: clampString(existingLinkedId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkAdminStatus(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isSuperAdminUser(user)) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeAdmins(
  onUpdate: (admins: AdminUserDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'admins';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as AdminUserDoc));
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export function subscribeRegisteredUsers(
  onUpdate: (users: UserAccountDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, path), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as UserAccountDoc);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onUpdate(list);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export async function superAdminGrantAdmin(
  superAdminUser: User,
  targetUser: UserAccountDoc
): Promise<void> {
  const path = `admins/${targetUser.uid}`;
  try {
    await setDoc(doc(db, 'admins', targetUser.uid), {
      uid: clampString(targetUser.uid, 128),
      email: clampString(targetUser.email, 150),
      displayName: clampString(targetUser.displayName, 100),
      grantedBy: clampString(superAdminUser.uid, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function superAdminRevokeAdmin(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeApprovedContacts(
  onUpdate: (docs: ApprovedContactDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'contacts';
  const q = query(
    collection(db, path),
    where('isApproved', '==', true),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: ApprovedContactDoc[] = snapshot.docs.map(
        (d) => d.data() as ApprovedContactDoc
      );
      onUpdate(rows);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export function subscribeEditRequests(
  user: User,
  isAdmin: boolean,
  onUpdate: (requests: EditRequestDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'edit_requests';
  const q = isAdmin
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    : query(
        collection(db, path),
        where('requesterUid', '==', user.uid),
        limit(50)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: EditRequestDoc[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<EditRequestDoc, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onUpdate(rows);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export interface ProfileEditInput {
  contactId: string;
  contactName: string;
  serial: number;
  name: string;
  rawPhone: string;
  email: string;
  workplaceFull: string;
  bloodGroup: string;
  photoUrl: string;
  facebookUrl: string;
  note: string;
}

export async function submitEditRequest(
  user: User,
  input: ProfileEditInput,
  requestType: EditRequestType = 'update'
): Promise<string> {
  const reqId = `req_${Date.now()}_${user.uid.slice(0, 8)}`;
  const path = `edit_requests/${reqId}`;

  const safePhotoUrl = input.photoUrl.trim()
    ? normalizeSafeUrl(input.photoUrl)
    : '';
  const safeFacebookUrl = input.facebookUrl.trim()
    ? normalizeSafeUrl(input.facebookUrl)
    : '';

  const payload = {
    requestType,
    contactId: clampString(input.contactId, 128),
    contactName: clampString(input.contactName || input.name, 120),
    requesterUid: clampString(user.uid, 128),
    requesterName: clampString(
      user.displayName || user.email?.split('@')[0] || 'Batch Member',
      120
    ),
    requesterEmail: clampString(user.email || '', 150),
    proposedName: clampString(input.name, 120),
    proposedPhone: clampString(input.rawPhone, 100),
    proposedEmail: clampString(input.email, 150),
    proposedWorkplace: clampString(input.workplaceFull || 'Not specified', 300),
    proposedBloodGroup: clampString(input.bloodGroup || 'N/A', 10),
    proposedPhotoUrl: clampString(safePhotoUrl, 35000),
    proposedFacebookUrl: clampString(safeFacebookUrl, 300),
    note: clampString(input.note, 300),
    status: 'pending',
    reviewedByUid: '',
    reviewNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'edit_requests', reqId), payload);
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminSaveContactDirectly(
  adminUser: User,
  input: ProfileEditInput
): Promise<void> {
  const contactId = clampString(input.contactId, 128);
  const path = `contacts/${contactId}`;

  const safePhotoUrl = input.photoUrl.trim()
    ? normalizeSafeUrl(input.photoUrl)
    : '';
  const safeFacebookUrl = input.facebookUrl.trim()
    ? normalizeSafeUrl(input.facebookUrl)
    : '';

  const payload: ApprovedContactDoc = {
    contactId,
    serial: Math.max(1, Math.min(10000, Math.round(input.serial || 1))),
    name: clampString(input.name, 120),
    batchLabel: BATCH_LABEL,
    email: clampString(input.email, 150),
    rawPhone: clampString(input.rawPhone, 100),
    workplaceFull: clampString(input.workplaceFull || 'Not specified', 300),
    bloodGroup: clampString(input.bloodGroup || 'N/A', 10),
    photoUrl: clampString(safePhotoUrl, 35000),
    facebookUrl: clampString(safeFacebookUrl, 300),
    isApproved: true,
    updatedByUid: clampString(adminUser.uid, 128),
    approvedByUid: clampString(adminUser.uid, 128),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'contacts', contactId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminApproveEditRequest(
  adminUser: User,
  req: EditRequestDoc,
  serialFallback: number,
  reviewNote = ''
): Promise<void> {
  const path = `edit_requests/${req.id}`;
  try {
    const batch = writeBatch(db);
    const contactRef = doc(db, 'contacts', req.contactId);
    const reqRef = doc(db, 'edit_requests', req.id);

    const approvedPayload: ApprovedContactDoc = {
      contactId: clampString(req.contactId, 128),
      serial: Math.max(1, Math.min(10000, serialFallback)),
      name: clampString(req.proposedName, 120),
      batchLabel: BATCH_LABEL,
      email: clampString(req.proposedEmail, 150),
      rawPhone: clampString(req.proposedPhone, 100),
      workplaceFull: clampString(req.proposedWorkplace || 'Not specified', 300),
      bloodGroup: clampString(req.proposedBloodGroup || 'N/A', 10),
      photoUrl: clampString(req.proposedPhotoUrl, 35000),
      facebookUrl: clampString(req.proposedFacebookUrl, 300),
      isApproved: true,
      updatedByUid: clampString(req.requesterUid, 128),
      approvedByUid: clampString(adminUser.uid, 128),
      updatedAt: serverTimestamp(),
    };

    batch.set(contactRef, approvedPayload);
    batch.update(reqRef, {
      status: 'approved',
      reviewedByUid: clampString(adminUser.uid, 128),
      reviewNote: clampString(reviewNote, 300),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRejectEditRequest(
  adminUser: User,
  reqId: string,
  reviewNote = ''
): Promise<void> {
  const path = `edit_requests/${reqId}`;
  try {
    await updateDoc(doc(db, 'edit_requests', reqId), {
      status: 'rejected',
      reviewedByUid: clampString(adminUser.uid, 128),
      reviewNote: clampString(reviewNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Events Portal ---

export function isEventManagerForEvent(
  user: User | null,
  event: BatchEventDoc | null
): boolean {
  if (!user || !user.emailVerified || !event) return false;
  if (event.managerUid && event.managerUid === user.uid) return true;
  if (
    event.managerEmail &&
    user.email &&
    event.managerEmail.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function subscribeEvents(
  user: User | null,
  isAdmin: boolean,
  onUpdate: (events: BatchEventDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'events';
  const sortEvents = (rows: BatchEventDoc[]) =>
    rows.sort((a, b) => {
      const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return tb - ta;
    });

  if (isAdmin) {
    const q = query(collection(db, path), limit(100));
    return onSnapshot(
      q,
      (snapshot) => {
        onUpdate(sortEvents(snapshot.docs.map((d) => d.data() as BatchEventDoc)));
      },
      (error) => {
        reportSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  }

  let publicRows: BatchEventDoc[] = [];
  let managedByEmailRows: BatchEventDoc[] = [];
  let managedByUidRows: BatchEventDoc[] = [];

  const emitMerged = () => {
    const merged = new Map<string, BatchEventDoc>();
    for (const ev of [...publicRows, ...managedByEmailRows, ...managedByUidRows]) {
      merged.set(ev.eventId, ev);
    }
    onUpdate(sortEvents(Array.from(merged.values())));
  };

  const unsubs: Array<() => void> = [];

  const publicQ = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(100)
  );
  unsubs.push(
    onSnapshot(
      publicQ,
      (snapshot) => {
        publicRows = snapshot.docs.map((d) => d.data() as BatchEventDoc);
        emitMerged();
      },
      (error) => {
        reportSnapshotError(error, OperationType.LIST, path, onError);
      }
    )
  );

  if (user && user.emailVerified) {
    if (user.email) {
      const emailQ = query(
        collection(db, path),
        where('managerEmail', '==', user.email.toLowerCase()),
        limit(100)
      );
      unsubs.push(
        onSnapshot(
          emailQ,
          (snapshot) => {
            managedByEmailRows = snapshot.docs.map(
              (d) => d.data() as BatchEventDoc
            );
            emitMerged();
          },
          (error) => {
            reportSnapshotError(error, OperationType.LIST, path, onError);
          }
        )
      );
    }

    const uidQ = query(
      collection(db, path),
      where('managerUid', '==', user.uid),
      limit(100)
    );
    unsubs.push(
      onSnapshot(
        uidQ,
        (snapshot) => {
          managedByUidRows = snapshot.docs.map(
            (d) => d.data() as BatchEventDoc
          );
          emitMerged();
        },
        (error) => {
          reportSnapshotError(error, OperationType.LIST, path, onError);
        }
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribePublicEventAttendees(
  eventId: string,
  onUpdate: (attendees: PublicEventAttendeeDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `events/${eventId}/public_attendees`;
  const q = query(
    collection(db, 'events', eventId, 'public_attendees'),
    where('eventId', '==', eventId),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as PublicEventAttendeeDoc));
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export function subscribeEventRsvps(
  eventId: string,
  user: User | null,
  canManageEvent: boolean,
  onUpdate: (rsvps: EventRsvpDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `events/${eventId}/rsvps`;
  if (canManageEvent) {
    const q = query(
      collection(db, 'events', eventId, 'rsvps'),
      where('eventId', '==', eventId),
      limit(500)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        onUpdate(snapshot.docs.map((d) => d.data() as EventRsvpDoc));
      },
      (error) => {
        reportSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  }

  if (user && user.emailVerified) {
    const q = query(
      collection(db, 'events', eventId, 'rsvps'),
      where('attendeeUid', '==', user.uid),
      limit(10)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        onUpdate(snapshot.docs.map((d) => d.data() as EventRsvpDoc));
      },
      (error) => {
        reportSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  }

  onUpdate([]);
  return () => {};
}

export function subscribeEventLedger(
  eventId: string,
  onUpdate: (entries: EventLedgerEntryDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `events/${eventId}/ledger`;
  const q = query(collection(db, 'events', eventId, 'ledger'), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as EventLedgerEntryDoc);
      rows.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onUpdate(rows);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export function subscribeEventAuditLogs(
  eventId: string,
  onUpdate: (logs: EventAuditLogDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `events/${eventId}/audit_logs`;
  const q = query(collection(db, 'events', eventId, 'audit_logs'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as EventAuditLogDoc);
      rows.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onUpdate(rows);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export interface EventFormInput {
  eventId?: string;
  eventCode?: string;
  title: string;
  description: string;
  eventDate: string;
  venue: string;
  feeAmount: number;
  feeNote: string;
  status: 'open' | 'closed';
  isPublic?: boolean;
  managerUid?: string;
  managerEmail?: string;
  managerName?: string;
  categories?: EventCategoryOption[];
}

export function normalizeLookupMobile(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

async function computeStatusLookupKey(
  registrationCode: string,
  mobileDigits: string
): Promise<string> {
  const raw = `${registrationCode.trim().toUpperCase()}_${mobileDigits}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `chk_${hex.slice(0, 32)}`;
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h1 ^= raw.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `chk_${(h1 >>> 0).toString(16)}_${raw.length}`;
}

export function generateEventCode(serialIndex = 1): string {
  const year = new Date().getFullYear();
  return `EVT-${year}-${String(Math.max(1, serialIndex)).padStart(3, '0')}`;
}

export function generateRegistrationCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(100000 + Math.random() * 900000);
  return `EVT-${year}-${num}`;
}

function buildAuditDoc(
  eventId: string,
  actorUser: User,
  action: string,
  details: string
): EventAuditLogDoc {
  const logId = `log_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
  return {
    logId,
    eventId,
    action: clampString(action, 80),
    details: clampString(details, 300),
    actorUid: clampString(actorUser.uid, 128),
    actorName: clampString(
      actorUser.displayName || actorUser.email?.split('@')[0] || 'Organizer',
      120
    ),
    createdAt: serverTimestamp(),
  };
}

export async function adminSaveEvent(
  actorUser: User,
  input: EventFormInput,
  existingEvent?: BatchEventDoc | null,
  nextEventNumber = 1,
  isAdminUser = true
): Promise<void> {
  const eventId = existingEvent?.eventId || input.eventId || `evt_${Date.now()}`;
  const rawCode = (
    input.eventCode ||
    existingEvent?.eventCode ||
    generateEventCode(nextEventNumber)
  )
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  const eventCode = clampString(rawCode || generateEventCode(nextEventNumber), 32);
  const cleanTitle = clampString(input.title, 140);
  const cleanFee = Math.max(0, Math.min(1000000, Number(input.feeAmount) || 0));
  const cleanIsPublic =
    input.isPublic !== undefined
      ? input.isPublic
      : existingEvent?.isPublic ?? true;

  const cleanCategories: EventCategoryOption[] = (
    input.categories ??
    existingEvent?.categories ?? [
      { id: 'cat_member', label: 'ব্যাচের বন্ধু (Member)', fee: cleanFee },
      { id: 'cat_guest', label: 'পরিবার / অতিথি (Guest)', fee: cleanFee },
    ]
  )
    .slice(0, 10)
    .map((c, idx) => ({
      id: clampString(c.id || `cat_${idx + 1}`, 40),
      label: clampString(c.label || `ক্যাটাগরি ${idx + 1}`, 80),
      fee: Math.max(0, Math.min(1000000, Number(c.fee) || 0)),
    }))
    .filter((c) => c.label.length > 0);

  // Only Admin/Super Admin can reassign manager fields; Event Manager preserves existing manager fields
  const managerUid = isAdminUser
    ? clampString(input.managerUid ?? '', 128)
    : clampString(existingEvent?.managerUid ?? '', 128);
  const managerEmail = isAdminUser
    ? clampString((input.managerEmail ?? '').toLowerCase(), 150)
    : clampString((existingEvent?.managerEmail ?? '').toLowerCase(), 150);
  const managerName = isAdminUser
    ? clampString(input.managerName ?? '', 120)
    : clampString(existingEvent?.managerName ?? '', 120);

  const path = `events/${eventId}`;

  try {
    if (existingEvent) {
      await updateDoc(doc(db, 'events', eventId), {
        eventCode,
        title: cleanTitle,
        description: clampString(input.description, 500),
        eventDate: clampString(input.eventDate, 80),
        venue: clampString(input.venue, 200),
        feeAmount: cleanFee,
        feeNote: clampString(input.feeNote, 120),
        status: input.status,
        isPublic: cleanIsPublic,
        managerUid,
        managerEmail,
        managerName,
        categories: cleanCategories,
        updatedAt: serverTimestamp(),
      });

      const audit = buildAuditDoc(
        eventId,
        actorUser,
        'অনুষ্ঠান আপডেট',
        `${cleanTitle} (${eventCode})${managerName ? ` · পরিচালক: ${managerName}` : ''}`
      );
      await setDoc(doc(db, 'events', eventId, 'audit_logs', audit.logId), audit);

      if (
        existingEvent.title !== cleanTitle ||
        existingEvent.eventCode !== eventCode ||
        existingEvent.feeAmount !== cleanFee
      ) {
        const rsvpSnap = await getDocs(
          query(collection(db, 'events', eventId, 'rsvps'), limit(500))
        );
        const docsToSync: Array<{
          ref: DocumentReference;
          nextPayment: PaymentStatus;
        }> = [];

        for (const rDoc of rsvpSnap.docs) {
          const r = rDoc.data() as EventRsvpDoc;
          if (!r.lookupKey) continue;
          const checkRef = doc(db, 'event_status_checks', r.lookupKey);
          const checkSnap = await getDoc(checkRef);
          if (checkSnap.exists()) {
            const currentPay = r.paymentStatus || 'pending';
            const nextPay: PaymentStatus =
              currentPay === 'paid' || currentPay === 'refunded'
                ? currentPay
                : cleanFee === 0
                  ? 'free'
                  : 'pending';
            docsToSync.push({ ref: checkRef, nextPayment: nextPay });
          }
        }

        const CHUNK = 400;
        for (let i = 0; i < docsToSync.length; i += CHUNK) {
          const batch = writeBatch(db);
          for (const item of docsToSync.slice(i, i + CHUNK)) {
            batch.update(item.ref, {
              eventCode,
              eventTitle: cleanTitle,
              feeAmount: cleanFee,
              paymentStatus: item.nextPayment,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      }
    } else {
      await setDoc(doc(db, 'events', eventId), {
        eventId,
        eventCode,
        title: cleanTitle,
        description: clampString(input.description, 500),
        eventDate: clampString(input.eventDate, 80),
        venue: clampString(input.venue, 200),
        feeAmount: cleanFee,
        feeNote: clampString(input.feeNote, 120),
        status: input.status,
        isPublic: cleanIsPublic,
        managerUid,
        managerEmail,
        managerName,
        categories: cleanCategories,
        createdByUid: clampString(actorUser.uid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const audit = buildAuditDoc(
        eventId,
        actorUser,
        'নতুন অনুষ্ঠান তৈরি',
        `${cleanTitle} (${eventCode})${managerName ? ` · পরিচালক: ${managerName}` : ''}`
      );
      await setDoc(doc(db, 'events', eventId, 'audit_logs', audit.logId), audit);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    const [rsvpSnap, pubSnap, ledgerSnap, auditSnap] = await Promise.all([
      getDocs(query(collection(db, 'events', eventId, 'rsvps'), limit(500))),
      getDocs(
        query(collection(db, 'events', eventId, 'public_attendees'), limit(500))
      ),
      getDocs(query(collection(db, 'events', eventId, 'ledger'), limit(500))),
      getDocs(query(collection(db, 'events', eventId, 'audit_logs'), limit(500))),
    ]);

    const refsToDelete: DocumentReference[] = [];
    for (const rDoc of rsvpSnap.docs) {
      const rData = rDoc.data() as EventRsvpDoc;
      refsToDelete.push(rDoc.ref);
      if (rData.lookupKey && /^[a-zA-Z0-9_-]{1,80}$/.test(rData.lookupKey)) {
        refsToDelete.push(doc(db, 'event_status_checks', rData.lookupKey));
      }
    }
    for (const d of pubSnap.docs) refsToDelete.push(d.ref);
    for (const d of ledgerSnap.docs) refsToDelete.push(d.ref);
    for (const d of auditSnap.docs) refsToDelete.push(d.ref);
    refsToDelete.push(doc(db, 'events', eventId));
    await commitDeletesInChunks(refsToDelete);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SubmitRsvpParams {
  event: BatchEventDoc;
  attendeeName: string;
  mobileNumber: string;
  email?: string;
  workplace?: string;
  memberId?: string;
  status: 'going' | 'maybe' | 'not_going';
  guests: number;
  categorySelections?: EventCategorySelection[];
  totalFee?: number;
  note: string;
  existingRsvp?: EventRsvpDoc | null;
  isSpotEntry?: boolean;
  spotPaid?: boolean;
}

export async function submitEventRsvp(
  user: User | null,
  params: SubmitRsvpParams
): Promise<{
  rsvpId: string;
  registrationCode: string;
  paymentStatus: PaymentStatus;
  lookupKey: string;
}> {
  const {
    event,
    attendeeName,
    mobileNumber,
    email = '',
    workplace = '',
    memberId = '',
    status,
    guests,
    categorySelections = [],
    totalFee,
    note,
    existingRsvp,
    isSpotEntry = false,
    spotPaid = false,
  } = params;

  const isGmailUser = Boolean(user && user.emailVerified && !isSpotEntry);
  const rsvpId = existingRsvp?.rsvpId
    ? existingRsvp.rsvpId
    : isSpotEntry
      ? `spot_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`
      : isGmailUser && user
        ? user.uid
        : `pub_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

  const attendeeUid = isSpotEntry
    ? 'guest'
    : isGmailUser && user
      ? clampString(user.uid, 128)
      : 'guest';
  const authMode: 'gmail' | 'guest' = isGmailUser ? 'gmail' : 'guest';

  const path = `events/${event.eventId}/rsvps/${rsvpId}`;
  const registrationCode = clampString(
    existingRsvp?.registrationCode || generateRegistrationCode(),
    32
  );
  const mobileDigits = normalizeLookupMobile(mobileNumber) || rsvpId.slice(0, 10);
  const lookupKey = clampString(
    await computeStatusLookupKey(registrationCode, mobileDigits),
    80
  );

  const cleanGuests =
    status === 'not_going'
      ? 0
      : Math.max(1, Math.min(20, Math.round(guests || 1)));

  const computedFee =
    status === 'not_going'
      ? 0
      : totalFee !== undefined
        ? Math.max(0, Math.min(5000000, Math.round(totalFee)))
        : Math.max(0, Number(event.feeAmount) || 0) * cleanGuests;

  const cleanSelections: EventCategorySelection[] = (categorySelections || [])
    .slice(0, 10)
    .map((s) => ({
      id: clampString(s.id, 40),
      label: clampString(s.label, 80),
      fee: Math.max(0, Number(s.fee) || 0),
      count: Math.max(0, Math.min(20, Math.round(s.count || 0))),
    }));

  const approvalStatus: RsvpApprovalStatus = isSpotEntry
    ? 'approved'
    : existingRsvp?.approvalStatus || 'pending';

  const paymentStatus: PaymentStatus = isSpotEntry
    ? computedFee === 0
      ? 'free'
      : spotPaid
        ? 'paid'
        : 'pending'
    : existingRsvp?.paymentStatus === 'paid' ||
        existingRsvp?.paymentStatus === 'refunded'
      ? existingRsvp.paymentStatus
      : computedFee === 0
        ? 'free'
        : 'pending';

  const cleanName = clampString(
    attendeeName || user?.displayName || user?.email?.split('@')[0] || 'Batchmate',
    120
  );

  try {
    const batch = writeBatch(db);
    const rsvpRef = doc(db, 'events', event.eventId, 'rsvps', rsvpId);
    const publicRef = doc(
      db,
      'events',
      event.eventId,
      'public_attendees',
      rsvpId
    );
    const statusCheckRef = doc(db, 'event_status_checks', lookupKey);

    if (existingRsvp?.lookupKey && existingRsvp.lookupKey !== lookupKey) {
      batch.delete(doc(db, 'event_status_checks', existingRsvp.lookupKey));
    }

    batch.set(rsvpRef, {
      rsvpId,
      eventId: event.eventId,
      attendeeUid,
      authMode,
      attendeeName: cleanName,
      attendeeMobile: clampString(mobileNumber.trim(), 40),
      attendeeEmail: clampString(email.trim(), 150),
      attendeeWorkplace: clampString(workplace.trim(), 200),
      memberId: clampString(memberId.trim(), 64),
      status,
      approvalStatus,
      checkedIn: isSpotEntry,
      guests: cleanGuests,
      categorySelections: cleanSelections,
      totalFee: computedFee,
      note: clampString(note, 200),
      registrationCode,
      paymentStatus,
      lookupKey,
      updatedAt: serverTimestamp(),
    });

    batch.set(publicRef, {
      rsvpId,
      eventId: event.eventId,
      attendeeName: cleanName,
      status,
      approvalStatus,
      guests: cleanGuests,
      updatedAt: serverTimestamp(),
    });

    batch.set(statusCheckRef, {
      lookupKey,
      eventId: event.eventId,
      eventCode: clampString(event.eventCode || 'EVT-2026', 32),
      eventTitle: clampString(event.title, 140),
      registrationCode,
      attendeeUid,
      attendeeName: cleanName,
      status,
      approvalStatus,
      paymentStatus,
      guests: cleanGuests,
      feeAmount: Math.max(0, Number(event.feeAmount) || 0),
      totalFee: computedFee,
      updatedAt: serverTimestamp(),
    });

    if (isSpotEntry && user && user.emailVerified) {
      const audit = buildAuditDoc(
        event.eventId,
        user,
        'স্পট এন্ট্রি',
        `${cleanName} (${cleanGuests} জন · ${paymentStatus})`
      );
      batch.set(doc(db, 'events', event.eventId, 'audit_logs', audit.logId), audit);
    }

    await batch.commit();
    return { rsvpId, registrationCode, paymentStatus, lookupKey };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function lookupEventRegistrationStatus(
  code: string,
  mobileNumber: string
): Promise<EventStatusCheckDoc | null> {
  const cleanCode = code.trim().toUpperCase();
  const cleanMobile = normalizeLookupMobile(mobileNumber);
  if (!cleanCode || !cleanMobile) return null;

  const hashedKey = await computeStatusLookupKey(cleanCode, cleanMobile);
  const path = `event_status_checks/${hashedKey}`;
  try {
    const snap = await getDoc(doc(db, 'event_status_checks', hashedKey));
    if (snap.exists()) {
      return snap.data() as EventStatusCheckDoc;
    }

    const legacyKey = `${cleanCode}_${cleanMobile}`;
    if (/^[a-zA-Z0-9_-]{4,80}$/.test(legacyKey)) {
      const legacySnap = await getDoc(doc(db, 'event_status_checks', legacyKey));
      if (legacySnap.exists()) {
        return legacySnap.data() as EventStatusCheckDoc;
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function managerUpdateRsvp(
  actorUser: User,
  event: BatchEventDoc,
  rsvp: EventRsvpDoc,
  updates: {
    approvalStatus?: RsvpApprovalStatus;
    paymentStatus?: PaymentStatus;
    checkedIn?: boolean;
  },
  auditAction: string,
  auditDetails: string
): Promise<void> {
  const rsvpId = rsvp.rsvpId || rsvp.attendeeUid;
  const path = `events/${event.eventId}/rsvps/${rsvpId}`;
  const registrationCode = clampString(
    rsvp.registrationCode || generateRegistrationCode(),
    32
  );
  const lookupKey = clampString(
    rsvp.lookupKey ||
      (await computeStatusLookupKey(registrationCode, rsvpId.slice(0, 8))),
    80
  );

  const nextApproval: RsvpApprovalStatus =
    updates.approvalStatus ?? rsvp.approvalStatus ?? 'pending';
  const nextPayment: PaymentStatus =
    updates.paymentStatus ?? rsvp.paymentStatus ?? 'pending';
  const nextCheckedIn =
    updates.checkedIn !== undefined
      ? updates.checkedIn
      : Boolean(rsvp.checkedIn);

  try {
    const batch = writeBatch(db);
    const rsvpRef = doc(db, 'events', event.eventId, 'rsvps', rsvpId);
    const publicRef = doc(
      db,
      'events',
      event.eventId,
      'public_attendees',
      rsvpId
    );

    batch.set(rsvpRef, {
      rsvpId,
      eventId: event.eventId,
      attendeeUid: rsvp.attendeeUid || 'guest',
      authMode: rsvp.authMode || 'guest',
      attendeeName: clampString(rsvp.attendeeName, 120),
      attendeeMobile: clampString(rsvp.attendeeMobile || '0000000', 40),
      attendeeEmail: clampString(rsvp.attendeeEmail || '', 150),
      attendeeWorkplace: clampString(rsvp.attendeeWorkplace || '', 200),
      memberId: clampString(rsvp.memberId || '', 64),
      status: rsvp.status,
      approvalStatus: nextApproval,
      checkedIn: nextCheckedIn,
      guests: Math.max(0, Math.min(20, Number(rsvp.guests) ?? 1)),
      categorySelections: rsvp.categorySelections ?? [],
      totalFee: Math.max(0, Number(rsvp.totalFee) || 0),
      note: clampString(rsvp.note || '', 200),
      registrationCode,
      paymentStatus: nextPayment,
      lookupKey,
      updatedAt: serverTimestamp(),
    });

    batch.set(publicRef, {
      rsvpId,
      eventId: event.eventId,
      attendeeName: clampString(rsvp.attendeeName, 120),
      status: rsvp.status,
      approvalStatus: nextApproval,
      guests: Math.max(0, Math.min(20, Number(rsvp.guests) ?? 1)),
      updatedAt: serverTimestamp(),
    });

    const checkRef = doc(db, 'event_status_checks', lookupKey);
    const checkSnap = await getDoc(checkRef);
    if (checkSnap.exists()) {
      batch.update(checkRef, {
        approvalStatus: nextApproval,
        paymentStatus: nextPayment,
        updatedAt: serverTimestamp(),
      });
    }

    const audit = buildAuditDoc(event.eventId, actorUser, auditAction, auditDetails);
    batch.set(doc(db, 'events', event.eventId, 'audit_logs', audit.logId), audit);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function managerAddLedgerEntry(
  actorUser: User,
  eventId: string,
  input: {
    type: 'donation' | 'expense';
    title: string;
    amount: number;
    note: string;
    entryDate: string;
  }
): Promise<void> {
  const entryId = `led_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
  const path = `events/${eventId}/ledger/${entryId}`;
  const cleanAmount = Math.max(0, Math.min(10000000, Number(input.amount) || 0));
  const cleanTitle = clampString(input.title, 140);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'events', eventId, 'ledger', entryId), {
      entryId,
      eventId,
      type: input.type,
      title: cleanTitle,
      amount: cleanAmount,
      note: clampString(input.note, 240),
      entryDate: clampString(input.entryDate || new Date().toISOString().slice(0, 10), 40),
      recordedByUid: clampString(actorUser.uid, 128),
      recordedByName: clampString(
        actorUser.displayName || actorUser.email?.split('@')[0] || 'Organizer',
        120
      ),
      createdAt: serverTimestamp(),
    });

    const audit = buildAuditDoc(
      eventId,
      actorUser,
      input.type === 'donation' ? 'অনুদান যোগ' : 'খরচ যোগ',
      `${cleanTitle} — ৳${cleanAmount}`
    );
    batch.set(doc(db, 'events', eventId, 'audit_logs', audit.logId), audit);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function managerDeleteLedgerEntry(
  actorUser: User,
  eventId: string,
  entry: EventLedgerEntryDoc
): Promise<void> {
  const path = `events/${eventId}/ledger/${entry.entryId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'events', eventId, 'ledger', entry.entryId));
    const audit = buildAuditDoc(
      eventId,
      actorUser,
      entry.type === 'donation' ? 'অনুদান মুছে ফেলা' : 'খরচ মুছে ফেলা',
      `${entry.title} — ৳${entry.amount}`
    );
    batch.set(doc(db, 'events', eventId, 'audit_logs', audit.logId), audit);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Elections & Voting Portal ---

export function subscribeElections(
  onUpdate: (elections: BatchElectionDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'elections';
  const q = query(
    collection(db, path),
    where('status', 'in', ['open', 'closed']),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as BatchElectionDoc);
      rows.sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onUpdate(rows);
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export function subscribeElectionVotes(
  electionId: string,
  onUpdate: (votes: ElectionVoteDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `elections/${electionId}/votes`;
  const q = query(
    collection(db, 'elections', electionId, 'votes'),
    where('electionId', '==', electionId),
    limit(1000)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map((d) => d.data() as ElectionVoteDoc));
    },
    (error) => {
      reportSnapshotError(error, OperationType.LIST, path, onError);
    }
  );
}

export interface ElectionFormInput {
  title: string;
  description: string;
  candidates: ElectionCandidate[];
  status: 'open' | 'closed';
}

export async function adminSaveElection(
  adminUser: User,
  input: ElectionFormInput,
  existingElection?: BatchElectionDoc | null
): Promise<void> {
  const electionId = existingElection?.electionId || `elec_${Date.now()}`;
  const path = `elections/${electionId}`;

  const cleanCandidates = input.candidates
    .map((c, idx) => ({
      id: clampString(c.id || `cand_${idx + 1}`, 64),
      name: clampString(c.name, 100),
      info: clampString(c.info, 160),
    }))
    .filter((c) => c.name.length > 0)
    .slice(0, 30);

  const candidateIds = cleanCandidates.map((c) => c.id);

  try {
    if (existingElection) {
      await updateDoc(doc(db, 'elections', electionId), {
        title: clampString(input.title, 140),
        description: clampString(input.description, 500),
        candidateIds,
        candidates: cleanCandidates,
        status: input.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId), {
        electionId,
        title: clampString(input.title, 140),
        description: clampString(input.description, 500),
        candidateIds,
        candidates: cleanCandidates,
        status: input.status,
        createdByUid: clampString(adminUser.uid, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteElection(electionId: string): Promise<void> {
  const path = `elections/${electionId}`;
  try {
    const votesSnap = await getDocs(
      query(collection(db, 'elections', electionId, 'votes'), limit(1000))
    );
    const refsToDelete: DocumentReference[] = votesSnap.docs.map((d) => d.ref);
    refsToDelete.push(doc(db, 'elections', electionId));
    await commitDeletesInChunks(refsToDelete);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function castElectionVote(
  user: User,
  electionId: string,
  candidateId: string
): Promise<void> {
  const path = `elections/${electionId}/votes/${user.uid}`;
  try {
    await setDoc(doc(db, 'elections', electionId, 'votes', user.uid), {
      electionId,
      voterUid: clampString(user.uid, 128),
      voterName: clampString(
        user.displayName || user.email?.split('@')[0] || 'Batchmate',
        120
      ),
      candidateId: clampString(candidateId, 64),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
