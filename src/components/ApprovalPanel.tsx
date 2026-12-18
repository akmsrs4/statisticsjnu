import { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { ADMIN_BOOTSTRAP_EMAIL } from '../firebase';
import {
  AdminUserDoc,
  DirectoryVisibility,
  EditRequestDoc,
  EditRequestStatus,
  FriendContact,
  LanguageMode,
  UserAccountDoc,
} from '../types/contact';
import { getInitials } from '../utils/contacts';
import { Avatar } from './Avatar';

interface ApprovalPanelProps {
  user: User | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  requests: EditRequestDoc[];
  contacts: FriendContact[];
  admins: AdminUserDoc[];
  registeredUsers: UserAccountDoc[];
  lang: LanguageMode;
  onSignIn: () => void;
  onApprove: (req: EditRequestDoc, reviewNote: string) => Promise<void>;
  onReject: (reqId: string, reviewNote: string) => Promise<void>;
  onOpenAddFriend: () => void;
  onGrantAdmin: (targetUser: UserAccountDoc) => Promise<void>;
  onRevokeAdmin: (uid: string) => Promise<void>;
  directoryVisibility: DirectoryVisibility;
  onChangeDirectoryVisibility: (visibility: DirectoryVisibility) => Promise<void>;
}

export function ApprovalPanel({
  user,
  isAdmin,
  isSuperAdmin,
  requests,
  contacts,
  admins,
  registeredUsers,
  lang,
  onSignIn,
  onApprove,
  onReject,
  onOpenAddFriend,
  onGrantAdmin,
  onRevokeAdmin,
  directoryVisibility,
  onChangeDirectoryVisibility,
}: ApprovalPanelProps) {
  const [statusFilter, setStatusFilter] =
    useState<EditRequestStatus>('pending');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [roleBusyUid, setRoleBusyUid] = useState<string | null>(null);
  const [visibilityBusy, setVisibilityBusy] = useState(false);

  if (!user) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto space-y-4">
        <ShieldCheck className="w-8 h-8 text-teal-700 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">
          {lang === 'bn'
            ? 'সদস্য এন্ট্রি, আপডেট ও অ্যাপ্রুভাল'
            : 'Member Entry, Updates & Approval'}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'নতুন সদস্য হিসেবে যুক্ত হতে, মোবাইল নাম্বার বা পাসপোর্ট ছবি আপডেট করতে এবং আপনার আবেদনের অবস্থা দেখতে গুগল দিয়ে লগইন করুন।'
            : 'Sign in with Google to submit new member entries, update phone/photos, or manage Admin approvals.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>
            {lang === 'bn' ? 'গুগল দিয়ে লগইন করুন' : 'Sign in with Google'}
          </span>
        </button>
      </section>
    );
  }

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  const visibleRequests = isAdmin
    ? requests.filter((r) => r.status === statusFilter)
    : requests;

  const adminUidSet = new Set(admins.map((a) => a.uid));

  const handleAction = async (
    type: 'approve' | 'reject',
    req: EditRequestDoc
  ) => {
    setBusyId(req.id);
    try {
      const note = reviewNotes[req.id] || '';
      if (type === 'approve') {
        await onApprove(req, note);
      } else {
        await onReject(req.id, note);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleGrant = async (target: UserAccountDoc) => {
    setRoleBusyUid(target.uid);
    try {
      await onGrantAdmin(target);
    } finally {
      setRoleBusyUid(null);
    }
  };

  const handleRevoke = async (uid: string) => {
    setRoleBusyUid(uid);
    try {
      await onRevokeAdmin(uid);
    } finally {
      setRoleBusyUid(null);
    }
  };

  const handleToggleVisibility = async (next: DirectoryVisibility) => {
    if (next === directoryVisibility || visibilityBusy) return;
    setVisibilityBusy(true);
    try {
      await onChangeDirectoryVisibility(next);
    } finally {
      setVisibilityBusy(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Header & New Member Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {isSuperAdmin
              ? lang === 'bn'
                ? 'সুপার অ্যাডমিন ও অ্যাপ্রুভাল প্যানেল'
                : 'Super Admin & Approval Panel'
              : isAdmin
                ? lang === 'bn'
                  ? 'অ্যাডমিন অ্যাপ্রুভাল প্যানেল'
                  : 'Admin Approval Queue'
                : lang === 'bn'
                  ? 'আমার আবেদন ও নতুন সদস্য এন্ট্রি'
                  : 'My Requests & New Member Entry'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? lang === 'bn'
                ? 'বন্ধুদের পাঠানো তথ্য আপডেট ও নতুন সদস্য এন্ট্রি যাচাই করে এক ক্লিকে অ্যাপ্রুভ করুন।'
                : 'Review profile updates and new member entries submitted by batchmates.'
              : lang === 'bn'
                ? 'নতুন সদস্য হিসেবে তথ্য যোগ করলে বা কোনো আপডেট পাঠালে অ্যাডমিন অ্যাপ্রুভালের পর ডিরেক্টরিতে যুক্ত হবে।'
                : 'New member entries and updates go live once approved by Admin or Super Admin.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddFriend}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>
            {isAdmin
              ? lang === 'bn'
                ? 'নতুন সদস্য যোগ করুন'
                : 'Add New Member'
              : lang === 'bn'
                ? 'নতুন সদস্য এন্ট্রি করুন'
                : 'Submit New Member'}
          </span>
        </button>
      </div>

      {/* Super Admin: Directory Visibility Switch */}
      {isSuperAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-slate-900">
              <Crown className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <h3 className="text-base font-bold">
                {lang === 'bn'
                  ? 'ডিরেক্টরি দেখার নিয়ন্ত্রণ (পাবলিক / লগইন-অনলি সুইচ)'
                  : 'Directory Access Switch (Public / Login-Only)'}
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {directoryVisibility === 'public'
                ? lang === 'bn'
                  ? 'বর্তমানে «পাবলিক ভিউ» চালু আছে — লগইন না করেও সবাই ৯৮ জন বন্ধুর তালিকা দেখতে পাবেন। পরে সুরক্ষার জন্য «লগইন করার পর ভিউ» চালু করতে পারবেন।'
                  : 'Currently set to Public View — anyone can view the 98 batchmates directory without signing in. Switch to Login-Only anytime for privacy.'
                : lang === 'bn'
                  ? 'বর্তমানে «লগইন করার পর ভিউ» চালু আছে — গুগল দিয়ে লগইন না করলে কোনো বন্ধুর নম্বর, ইমেইল বা তালিকা দেখা যাবে না।'
                  : 'Currently set to Login-Only — batchmates must sign in with Google to view contacts, phone numbers, or emails.'}
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl self-start lg:self-center shrink-0"
            role="group"
            aria-label="Directory visibility switch"
          >
            <button
              type="button"
              disabled={visibilityBusy}
              onClick={() => handleToggleVisibility('public')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                directoryVisibility === 'public'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'পাবলিক ভিউ (লগইন ছাড়া)' : 'Public View'}
            </button>
            <button
              type="button"
              disabled={visibilityBusy}
              onClick={() => handleToggleVisibility('login_required')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                directoryVisibility === 'login_required'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'লগইন করার পর ভিউ' : 'Login-Only View'}
            </button>
          </div>
        </div>
      )}

      {/* Super Admin: Manage Admins */}
      {isSuperAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2 text-slate-900">
                <Crown className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <h3 className="text-base font-bold">
                  {lang === 'bn'
                    ? 'সুপার অ্যাডমিন: অ্যাডমিন নিয়োগ ও পরিচালনা'
                    : 'Super Admin: Appoint & Manage Admins'}
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {lang === 'bn'
                  ? `আপনি (${ADMIN_BOOTSTRAP_EMAIL}) সুপার অ্যাডমিন। সাইটে লগইন করা যেকোনো বন্ধুকে এক ক্লিকে অ্যাডমিন বানাতে বা সরাতে পারবেন।`
                  : `You (${ADMIN_BOOTSTRAP_EMAIL}) are Super Admin. Appoint or remove Admins from signed-in batch members in one click.`}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-teal-800 shrink-0">
              {admins.length} {lang === 'bn' ? 'জন অ্যাডমিন' : 'Admins'}
            </span>
          </div>

          {registeredUsers.length === 0 ? (
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'এখনো অন্য কোনো বন্ধু গুগল দিয়ে লগইন করেননি। বন্ধুরা লগইন করলে এখানে তাদের নাম দেখা যাবে।'
                : 'Signed-in batchmates will appear here once they log in with Google.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {registeredUsers.map((member) => {
                const isSelfSuper =
                  member.email.toLowerCase() ===
                  ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
                const isMemberAdmin = adminUidSet.has(member.uid);
                const busy = roleBusyUid === member.uid;

                return (
                  <div
                    key={member.uid}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {member.displayName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        {member.email}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold">
                        {isSelfSuper ? (
                          <span className="text-amber-700">Super Admin</span>
                        ) : isMemberAdmin ? (
                          <span className="text-teal-700">Admin</span>
                        ) : (
                          <span className="text-slate-500">Member</span>
                        )}
                      </p>
                    </div>

                    {!isSelfSuper && (
                      <div className="shrink-0">
                        {isMemberAdmin ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevoke(member.uid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>
                              {lang === 'bn' ? 'অ্যাডমিন সরান' : 'Remove'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleGrant(member)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>
                              {lang === 'bn' ? 'অ্যাডমিন বানান' : 'Make Admin'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Filter Tabs for Admin/Super Admin */}
      {isAdmin && (
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'pending'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn'
              ? `অপেক্ষমাণ (${pendingCount})`
              : `Pending (${pendingCount})`}
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('approved')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'approved'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn'
              ? `অ্যাপ্রুভড (${approvedCount})`
              : `Approved (${approvedCount})`}
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('rejected')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'rejected'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn'
              ? `বাতিল (${rejectedCount})`
              : `Rejected (${rejectedCount})`}
          </button>
        </div>
      )}

      {/* Requests List */}
      {visibleRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-500">
            {lang === 'bn'
              ? 'এই মুহূর্তে কোনো রিকোয়েস্ট নেই।'
              : 'No requests found in this list.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => {
            const existingContact = contacts.find((c) => c.id === req.contactId);
            const isBusy = busyId === req.id;
            const isNewEntry = req.requestType === 'new_member';

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={req.proposedName}
                      initials={getInitials(req.proposedName)}
                      photoUrl={req.proposedPhotoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {req.proposedName}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        <span className="font-semibold text-teal-800">
                          {isNewEntry
                            ? lang === 'bn'
                              ? 'নতুন সদস্য এন্ট্রি'
                              : 'New Member Entry'
                            : lang === 'bn'
                              ? 'তথ্য আপডেট'
                              : 'Profile Update'}
                        </span>
                        {' · '}
                        {lang === 'bn' ? 'আবেদনকারী:' : 'By:'} {req.requesterName} (
                        {req.requesterEmail})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                    {req.status === 'pending' ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'অপেক্ষমাণ (Pending)' : 'Pending'}
                      </span>
                    ) : req.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-teal-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'অ্যাপ্রুভড (Approved)' : 'Approved'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700">
                        <XCircle className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'বাতিল (Rejected)' : 'Rejected'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <p className="text-slate-500 font-medium">
                      {lang === 'bn' ? 'মোবাইল নাম্বার' : 'Mobile Number'}
                    </p>
                    {existingContact &&
                      existingContact.rawPhone !== req.proposedPhone && (
                        <p className="mt-1 font-mono text-slate-400 line-through">
                          {existingContact.rawPhone}
                        </p>
                      )}
                    <p className="mt-0.5 font-mono font-semibold text-slate-900">
                      {req.proposedPhone}
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <p className="text-slate-500 font-medium">
                      {lang === 'bn'
                        ? 'কর্মস্থল, ইমেইল ও রক্তের গ্রুপ'
                        : 'Workplace, Email & Blood'}
                    </p>
                    <p className="mt-1 text-slate-900 font-medium line-clamp-2">
                      {req.proposedWorkplace} ({req.proposedBloodGroup})
                    </p>
                    {req.proposedEmail && (
                      <p className="mt-0.5 font-mono text-slate-600 truncate">
                        {req.proposedEmail}
                      </p>
                    )}
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <p className="text-slate-500 font-medium">
                      {lang === 'bn' ? 'ফেসবুক ও পাসপোর্ট ছবি' : 'Facebook & Photo'}
                    </p>
                    <div className="mt-1 space-y-1">
                      {req.proposedFacebookUrl ? (
                        <a
                          href={req.proposedFacebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 hover:underline font-medium break-all"
                        >
                          <span>Facebook Profile</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <p className="text-slate-400">No Facebook link</p>
                      )}
                      {req.proposedPhotoUrl && (
                        <p className="text-slate-600 truncate">
                          {req.proposedPhotoUrl.startsWith('data:image/')
                            ? lang === 'bn'
                              ? '✓ পাসপোর্ট ছবি সংযুক্ত আছে'
                              : '✓ Photo attached'
                            : req.proposedPhotoUrl}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {req.note && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold">
                      {lang === 'bn' ? 'নোট:' : 'Note:'}
                    </span>{' '}
                    {req.note}
                  </p>
                )}

                {req.reviewNote && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold">
                      {lang === 'bn' ? 'অ্যাডমিন মন্তব্য:' : 'Admin Note:'}
                    </span>{' '}
                    {req.reviewNote}
                  </p>
                )}

                {isAdmin && req.status === 'pending' && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <input
                      type="text"
                      maxLength={300}
                      value={reviewNotes[req.id] || ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        lang === 'bn'
                          ? 'মন্তব্য লিখুন (ঐচ্ছিক)...'
                          : 'Optional review note...'
                      }
                      className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction('reject', req)}
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {lang === 'bn' ? 'বাতিল করুন' : 'Reject'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction('approve', req)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {lang === 'bn'
                          ? 'অ্যাপ্রুভ ও প্রকাশ করুন'
                          : 'Approve & Publish'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
