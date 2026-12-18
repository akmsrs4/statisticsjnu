export type SectorCategory =
  | 'All'
  | 'Banking & Finance'
  | 'Govt. & Civil Service'
  | 'Education & Research'
  | 'Corporate & Industry'
  | 'Abroad'
  | 'Other & Location';

export type BloodGroup =
  | 'All'
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-';

export interface NormalizedPhone {
  raw: string;
  display: string;
  tel: string;
  whatsappDigits: string;
  whatsappDisplay: string;
  isIncomplete: boolean;
  countryLabel: string;
}

export interface FriendContact {
  id: string;
  serial: number;
  name: string;
  batchLabel: string;
  email: string;
  rawPhone: string;
  phones: NormalizedPhone[];
  workplaceFull: string;
  workplaceLines: string[];
  workplaceSummary: string;
  bloodGroup: string;
  sector: Exclude<SectorCategory, 'All'>;
  isAbroad: boolean;
  initials: string;
  photoUrl: string;
  facebookUrl: string;
  hasApprovedOverride?: boolean;
}

export interface ApprovedContactDoc {
  contactId: string;
  serial: number;
  name: string;
  batchLabel: string;
  email: string;
  rawPhone: string;
  workplaceFull: string;
  bloodGroup: string;
  photoUrl: string;
  facebookUrl: string;
  isApproved: boolean;
  updatedByUid: string;
  approvedByUid: string;
  updatedAt?: unknown;
}

export type EditRequestType = 'update' | 'new_member';
export type EditRequestStatus = 'pending' | 'approved' | 'rejected';

export interface EditRequestDoc {
  id: string;
  requestType: EditRequestType;
  contactId: string;
  contactName: string;
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  proposedName: string;
  proposedPhone: string;
  proposedEmail: string;
  proposedWorkplace: string;
  proposedBloodGroup: string;
  proposedPhotoUrl: string;
  proposedFacebookUrl: string;
  note: string;
  status: EditRequestStatus;
  reviewedByUid: string;
  reviewNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUserDoc {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  createdAt?: unknown;
}

export interface UserAccountDoc {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  linkedContactId: string;
  updatedAt?: unknown;
}

export interface EventCategoryOption {
  id: string;
  label: string;
  fee: number;
}

export interface EventCategorySelection {
  id: string;
  label: string;
  fee: number;
  count: number;
}

export interface BatchEventDoc {
  eventId: string;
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
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentStatus = 'free' | 'pending' | 'paid' | 'refunded';
export type RsvpApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface EventRsvpDoc {
  rsvpId?: string;
  eventId: string;
  attendeeUid: string;
  authMode?: 'gmail' | 'guest';
  attendeeName: string;
  attendeeMobile?: string;
  attendeeEmail?: string;
  attendeeWorkplace?: string;
  memberId?: string;
  status: 'going' | 'maybe' | 'not_going';
  approvalStatus?: RsvpApprovalStatus;
  checkedIn?: boolean;
  guests: number;
  categorySelections?: EventCategorySelection[];
  totalFee?: number;
  note: string;
  registrationCode?: string;
  paymentStatus?: PaymentStatus;
  lookupKey?: string;
  updatedAt?: unknown;
}

export interface PublicEventAttendeeDoc {
  rsvpId: string;
  eventId: string;
  attendeeName: string;
  status: 'going' | 'maybe' | 'not_going';
  approvalStatus: RsvpApprovalStatus;
  guests: number;
  updatedAt?: unknown;
}

export interface EventStatusCheckDoc {
  lookupKey: string;
  eventId: string;
  eventCode: string;
  eventTitle: string;
  registrationCode: string;
  attendeeUid: string;
  attendeeName: string;
  status: 'going' | 'maybe' | 'not_going';
  approvalStatus?: RsvpApprovalStatus;
  paymentStatus: PaymentStatus;
  guests: number;
  feeAmount: number;
  totalFee?: number;
  updatedAt?: unknown;
}

export interface EventLedgerEntryDoc {
  entryId: string;
  eventId: string;
  type: 'donation' | 'expense';
  title: string;
  amount: number;
  note: string;
  entryDate: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
}

export interface EventAuditLogDoc {
  logId: string;
  eventId: string;
  action: string;
  details: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface ElectionCandidate {
  id: string;
  name: string;
  info: string;
}

export interface BatchElectionDoc {
  electionId: string;
  title: string;
  description: string;
  candidateIds: string[];
  candidates: ElectionCandidate[];
  status: 'open' | 'closed';
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ElectionVoteDoc {
  electionId: string;
  voterUid: string;
  voterName: string;
  candidateId: string;
  createdAt?: unknown;
}

export type DirectoryVisibility = 'public' | 'login_required';

export interface PortalSettingsDoc {
  settingId: string;
  directoryVisibility: DirectoryVisibility;
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface DirectoryListOverrideDoc {
  listId: string;
  csvContent: string;
  contactCount: number;
  updatedByUid: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export type LanguageMode = 'bn' | 'en';
export type ActiveTab = 'directory' | 'blood' | 'portal' | 'approvals' | 'export';
export type ViewMode = 'table' | 'cards' | 'workplaces';
