import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EditRequestType, FriendContact, LanguageMode } from '../types/contact';
import {
  compressPassportPhoto,
  getInitials,
  normalizeSafeUrl,
} from '../utils/contacts';
import { Avatar } from './Avatar';

interface EditProfileModalProps {
  isOpen: boolean;
  friend: FriendContact | null;
  isNewFriend?: boolean;
  nextSerial?: number;
  user: User | null;
  isAdmin: boolean;
  lang: LanguageMode;
  onClose: () => void;
  onSubmit: (
    data: {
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
    },
    requestType: EditRequestType
  ) => Promise<void>;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'N/A'];

export function EditProfileModal({
  isOpen,
  friend,
  isNewFriend = false,
  nextSerial = 99,
  user,
  isAdmin,
  lang,
  onClose,
  onSubmit,
}: EditProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [rawPhone, setRawPhone] = useState('');
  const [email, setEmail] = useState('');
  const [workplaceFull, setWorkplaceFull] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoKbInfo, setPhotoKbInfo] = useState<string | null>(null);
  const [facebookUrl, setFacebookUrl] = useState('');
  const [note, setNote] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setPhotoKbInfo(null);
    if (isNewFriend || !friend) {
      setName('');
      setRawPhone('');
      setEmail('');
      setWorkplaceFull('');
      setBloodGroup('O+');
      setPhotoUrl('');
      setFacebookUrl('');
      setNote('');
    } else {
      setName(friend.name);
      setRawPhone(friend.rawPhone);
      setEmail(friend.email);
      setWorkplaceFull(friend.workplaceFull);
      setBloodGroup(friend.bloodGroup || 'N/A');
      const autoGmailPhoto =
        !friend.photoUrl &&
        user?.email &&
        friend.email &&
        friend.email.toLowerCase() === user.email.toLowerCase() &&
        user.photoURL
          ? user.photoURL
          : '';
      setPhotoUrl(friend.photoUrl || autoGmailPhoto);
      setFacebookUrl(friend.facebookUrl || '');
      setNote('');
    }
  }, [isOpen, friend, isNewFriend, user]);

  if (!isOpen || !user) return null;

  const previewPhoto = normalizeSafeUrl(photoUrl);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const { dataUrl } = await compressPassportPhoto(file);
      setPhotoUrl(dataUrl);
      setPhotoKbInfo(lang === 'bn' ? 'ছবি যুক্ত হয়েছে' : 'Photo ready');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ছবিটি যুক্ত করতে সমস্যা হয়েছে, অন্য একটি ছবি চেষ্টা করুন।'
            : 'Could not process the selected photo. Please try another image.'
      );
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg(lang === 'bn' ? 'নাম লেখা বাধ্যতামূলক।' : 'Name is required.');
      return;
    }
    if (!rawPhone.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'মোবাইল নাম্বার লেখা বাধ্যতামূলক।'
          : 'Mobile number is required.'
      );
      return;
    }
    if (rawPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক মোবাইল নাম্বার লিখুন (কমপক্ষে ৭টি সংখ্যা)।'
          : 'Please enter a valid mobile number (at least 7 digits).'
      );
      return;
    }

    if (photoUrl.trim() && !normalizeSafeUrl(photoUrl)) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ছবির লিংক দিন অথবা পাসপোর্ট ছবি আপলোড করুন।'
          : 'Please provide a valid photo link or upload a passport photo.'
      );
      return;
    }

    if (facebookUrl.trim() && !normalizeSafeUrl(facebookUrl)) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ফেসবুক প্রোফাইল লিংক দিন (https://facebook.com/...)'
          : 'Please enter a valid Facebook URL.'
      );
      return;
    }

    setSaving(true);
    try {
      const contactId =
        isNewFriend || !friend
          ? `stat2-custom-${Date.now()}`
          : friend.id;

      await onSubmit(
        {
          contactId,
          contactName: friend?.name || name.trim(),
          serial: friend?.serial || nextSerial,
          name: name.trim(),
          rawPhone: rawPhone.trim(),
          email: email.trim(),
          workplaceFull: workplaceFull.trim() || 'Not specified',
          bloodGroup: bloodGroup.trim() || 'N/A',
          photoUrl: photoUrl.trim(),
          facebookUrl: facebookUrl.trim(),
          note: note.trim(),
        },
        isNewFriend ? 'new_member' : 'update'
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'সেভ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
            : 'Failed to submit update.'
      );
    } finally {
      setSaving(false);
    }
  };

  const isDataPhoto = photoUrl.startsWith('data:image/');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isNewFriend
                ? lang === 'bn'
                  ? 'নতুন সদস্য এন্ট্রি (New Member)'
                  : 'New Batch Member Entry'
                : lang === 'bn'
                  ? 'তথ্য আপডেট, পাসপোর্ট ছবি ও ফেসবুক লিংক'
                  : 'Update Profile, Passport Photo & Facebook'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {friend ? `${friend.name} · STAT 2nd Batch` : 'STAT 2nd Batch · JnU'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div
            className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
              isAdmin
                ? 'bg-teal-50 border-teal-200 text-teal-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <ShieldCheck
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isAdmin ? 'text-teal-700' : 'text-slate-500'
              }`}
            />
            <span>
              {isAdmin
                ? lang === 'bn'
                  ? 'আপনি অ্যাডমিন/সুপার অ্যাডমিন হিসেবে লগইন আছেন — সেভ করার সাথে সাথেই এটি ডিরেক্টরিতে প্রকাশ হয়ে যাবে।'
                  : 'Logged in as Admin — saving publishes immediately to the directory.'
                : lang === 'bn'
                  ? 'আপনি সাবমিট করলে অ্যাডমিন বা সুপার অ্যাডমিন অ্যাপ্রুভ করার পরই ডিরেক্টরিতে সবার জন্য দৃশ্যমান হবে।'
                  : 'Your entry will appear in the directory once approved by an Admin or Super Admin.'}
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Passport Photo Upload + URL */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-start gap-4">
              <Avatar
                name={name || 'Friend'}
                initials={getInitials(name || 'S2')}
                photoUrl={previewPhoto}
                size="lg"
              />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    {lang === 'bn'
                      ? 'পাসপোর্ট সাইজ ছবি আপলোড অথবা ছবির লিংক'
                      : 'Upload Passport Photo or Paste Link'}
                  </span>
                  {photoKbInfo && (
                    <span className="text-[11px] font-mono font-semibold text-teal-800">
                      {photoKbInfo}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={compressing}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {compressing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {lang === 'bn'
                        ? 'ছবি নির্বাচন করুন'
                        : 'Choose Photo'}
                    </span>
                  </button>

                  {user?.photoURL && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl(user.photoURL || '');
                        setPhotoKbInfo(
                          lang === 'bn' ? 'জিমেইল ছবি' : 'Gmail Photo'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'bn'
                          ? 'জিমেইল ছবি ব্যবহার করুন'
                          : 'Use Gmail Photo'}
                      </span>
                    </button>
                  )}

                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl('');
                        setPhotoKbInfo(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ছবি মুছুন' : 'Remove'}</span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <ImageIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={
                      isDataPhoto
                        ? lang === 'bn'
                          ? '(আপলোডকৃত পাসপোর্ট ছবি যুক্ত হয়েছে)'
                          : '(Uploaded passport photo attached)'
                        : photoUrl
                    }
                    readOnly={isDataPhoto}
                    onChange={(e) => {
                      setPhotoKbInfo(null);
                      setPhotoUrl(e.target.value);
                    }}
                    placeholder={
                      lang === 'bn'
                        ? 'https://... (অথবা উপরের বাটন থেকে ছবি আপলোড করুন)'
                        : 'https://... (or upload a photo above)'
                    }
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn'
                  ? 'মোবাইল ও হোয়াটসঅ্যাপ নাম্বার *'
                  : 'Mobile & WhatsApp Number *'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={rawPhone}
                onChange={(e) => setRawPhone(e.target.value)}
                placeholder="017XXXXXXXX or 017.../018..."
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn'
                  ? 'ফেসবুক প্রোফাইল লিংক (Facebook Link)'
                  : 'Facebook Profile Link'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={facebookUrl}
                onChange={(e) => setFacebookUrl(e.target.value)}
                placeholder="https://facebook.com/your.username"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'ইমেইল অ্যাড্রেস' : 'Email Address'}
              </label>
              <input
                type="email"
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'বর্তমান কর্মস্থল ও পদবি *' : 'Workplace & Role *'}
              </label>
              <input
                type="text"
                required
                maxLength={300}
                value={workplaceFull}
                onChange={(e) => setWorkplaceFull(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'রক্তের গ্রুপ' : 'Blood Group'}
              </label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn'
                  ? 'অ্যাডমিনের জন্য নোট (ঐচ্ছিক)'
                  : 'Note for Admin (Optional)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: নতুন সদস্য এন্ট্রি বা নতুন নাম্বার আপডেট'
                    : 'e.g., New member entry or phone number update'
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isAdmin
                  ? lang === 'bn'
                    ? 'সেভ ও প্রকাশ করুন'
                    : 'Save & Publish'
                  : lang === 'bn'
                    ? 'অ্যাপ্রুভালের জন্য পাঠান'
                    : 'Submit for Approval'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
