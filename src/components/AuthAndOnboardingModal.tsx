import { User } from 'firebase/auth';
import { ShieldCheck, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { ADMIN_BOOTSTRAP_EMAIL } from '../firebase';
import {
  AccountRole,
  SexOption,
  UserProfile,
  ValidCategory,
  ValidLocation,
} from '../types/kibaruwa';

interface AuthAndOnboardingModalProps {
  isOpen: boolean;
  firebaseUser: User | null;
  existingProfile: UserProfile | null;
  existingWorkerBio?: string;
  existingWorkerStatus?: 'Ready Today' | 'Ready Tomorrow';
  initialRoleTab?: 'employee' | 'employer' | 'admin';
  authError: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSaveProfile: (data: {
    role: AccountRole;
    fullName: string;
    phoneNumber: string;
    location: ValidLocation;
    sex: SexOption;
    adminTitle?: string;
    adminBio?: string;
    companyName?: string;
    businessBio?: string;
    primaryTrade?: ValidCategory;
    skillsLine?: string;
    expectedDailyUgx?: number;
    availableStatus?: 'Ready Today' | 'Ready Tomorrow';
    workerBio?: string;
  }) => Promise<void>;
}

const LOCATIONS: ValidLocation[] = [
  'Kampala Central',
  'Nakawa',
  'Ntinda',
  'Industrial Area',
  'Wakiso',
  'Entebbe',
];

const CATEGORIES: ValidCategory[] = [
  'Warehouse & Logistics',
  'Events & Hospitality',
  'Trades & Maintenance',
  'Delivery & Errands',
  'Retail & Merchandising',
];

export function AuthAndOnboardingModal({
  isOpen,
  firebaseUser,
  existingProfile,
  existingWorkerBio,
  existingWorkerStatus,
  initialRoleTab = 'employee',
  authError,
  isSubmitting,
  onClose,
  onGoogleSignIn,
  onSaveProfile,
}: AuthAndOnboardingModalProps) {
  const isVerifiedAdminEmail = Boolean(
    firebaseUser?.emailVerified && firebaseUser?.email === ADMIN_BOOTSTRAP_EMAIL
  );

  const [loginRoleTab, setLoginRoleTab] = useState<'employee' | 'employer'>(
    initialRoleTab === 'employer' ? 'employer' : 'employee'
  );
  const [role, setRole] = useState<AccountRole>(
    existingProfile?.role ??
      (initialRoleTab === 'admin' && isVerifiedAdminEmail
        ? 'admin'
        : initialRoleTab === 'employer'
        ? 'employer'
        : 'employee')
  );
  const [fullName, setFullName] = useState(
    existingProfile?.fullName ?? firebaseUser?.displayName ?? ''
  );
  const [phoneNumber, setPhoneNumber] = useState(existingProfile?.phoneNumber ?? '');
  const [location, setLocation] = useState<ValidLocation>(
    existingProfile?.location ?? 'Kampala Central'
  );
  const [sex, setSex] = useState<SexOption>(existingProfile?.sex ?? 'Female');
  const [adminTitle, setAdminTitle] = useState(
    existingProfile?.adminTitle ?? 'Founder & Platform Operations Admin'
  );
  const [adminBio, setAdminBio] = useState(
    existingProfile?.adminBio ??
      'Managing daily youth shift approvals, OTP arrival checks, Mobile Money payouts, and 10% commission settlement across Kampala.'
  );
  const [companyName, setCompanyName] = useState(existingProfile?.companyName ?? '');
  const [businessBio, setBusinessBio] = useState(
    existingProfile?.businessBio ??
      'Verified local employer offering clear shift hours and prompt same-day mobile payouts.'
  );
  const [primaryTrade, setPrimaryTrade] = useState<ValidCategory>(
    existingProfile?.primaryTrade ?? 'Warehouse & Logistics'
  );
  const [skillsLine, setSkillsLine] = useState(
    existingProfile?.skillsLine ?? 'Punctual · Reliable team support · Ready for morning shifts'
  );
  const [expectedDailyUgx, setExpectedDailyUgx] = useState(
    String(existingProfile?.expectedDailyUgx ?? 35000)
  );
  const [availableStatus, setAvailableStatus] = useState<'Ready Today' | 'Ready Tomorrow'>(
    existingWorkerStatus ?? 'Ready Today'
  );
  const [workerBio, setWorkerBio] = useState(
    existingWorkerBio ??
      'Reliable daily worker available for morning dispatch, punctual check-in, and full-day shifts.'
  );
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setLoginRoleTab(initialRoleTab === 'employer' ? 'employer' : 'employee');
    if (!existingProfile) {
      if (initialRoleTab === 'admin' && isVerifiedAdminEmail) {
        setRole('admin');
      } else if (initialRoleTab === 'employer') {
        setRole('employer');
      } else {
        setRole('employee');
      }
    }
  }, [initialRoleTab, existingProfile, isVerifiedAdminEmail]);

  useEffect(() => {
    if (existingProfile) {
      setRole(existingProfile.role);
      setFullName(existingProfile.fullName);
      setPhoneNumber(existingProfile.phoneNumber);
      setLocation(existingProfile.location);
      setSex(existingProfile.sex);
      setAdminTitle(existingProfile.adminTitle ?? 'Founder & Platform Operations Admin');
      setAdminBio(
        existingProfile.adminBio ??
          'Managing daily youth shift approvals, OTP arrival checks, Mobile Money payouts, and 10% commission settlement across Kampala.'
      );
      setCompanyName(existingProfile.companyName ?? '');
      setBusinessBio(
        existingProfile.businessBio ??
          'Verified local employer offering clear shift hours and prompt same-day mobile payouts.'
      );
      setPrimaryTrade(existingProfile.primaryTrade ?? 'Warehouse & Logistics');
      setSkillsLine(existingProfile.skillsLine ?? '');
      setExpectedDailyUgx(String(existingProfile.expectedDailyUgx ?? 35000));
      setAvailableStatus(existingWorkerStatus ?? 'Ready Today');
      if (existingWorkerBio) {
        setWorkerBio(existingWorkerBio);
      }
    } else if (firebaseUser) {
      setFullName((prev) => prev || firebaseUser.displayName || '');
    }
  }, [existingProfile, existingWorkerBio, existingWorkerStatus, firebaseUser]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[+\d\s-]{9,20}$/.test(phoneNumber.trim())) {
      setFormError('Please enter a valid phone number (9 to 20 digits, e.g. 0772 123 456).');
      return;
    }
    if (role === 'admin' && !isVerifiedAdminEmail) {
      setFormError(`Only ${ADMIN_BOOTSTRAP_EMAIL} can register an Admin profile.`);
      return;
    }
    if (role === 'employer' && companyName.trim().length < 2) {
      setFormError('Please enter your business or organization name.');
      return;
    }
    const wageNum = Number(expectedDailyUgx);
    if (role === 'employee' && (!Number.isFinite(wageNum) || wageNum < 10000)) {
      setFormError('Expected daily pay must be at least UGX 10,000.');
      return;
    }
    if (role === 'employee' && skillsLine.trim().length > 0 && skillsLine.trim().length < 3) {
      setFormError('Skills summary must be at least 3 characters.');
      return;
    }

    setFormError('');
    await onSaveProfile({
      role,
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      location,
      sex,
      adminTitle:
        role === 'admin' ? adminTitle.trim() || 'Platform Operations Admin' : undefined,
      adminBio:
        role === 'admin'
          ? adminBio.trim() || 'Overseeing Kibaruwa Daily operations and payouts.'
          : undefined,
      companyName: role === 'employer' ? companyName.trim() : undefined,
      businessBio: role === 'employer' ? businessBio.trim() : undefined,
      primaryTrade: role === 'employee' ? primaryTrade : undefined,
      skillsLine: role === 'employee' ? skillsLine.trim() || 'Ready for daily shifts' : undefined,
      expectedDailyUgx: role === 'employee' ? wageNum : undefined,
      availableStatus: role === 'employee' ? availableStatus : undefined,
      workerBio:
        role === 'employee'
          ? workerBio.trim() ||
            `Verified youth worker based in ${location}. Ready for same-day shifts.`
          : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {firebaseUser
                ? role === 'admin'
                  ? 'Admin Bio Data & Portal Access'
                  : 'Account & Public Profile Setup'
                : 'Kibaruwa Daily Access'}
            </p>
            <h3 id="auth-modal-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              {firebaseUser
                ? role === 'admin'
                  ? existingProfile?.role === 'admin'
                    ? 'Update Your Admin Bio Data'
                    : 'Complete Your Admin Bio Data'
                  : existingProfile
                  ? 'Update Your Personal & Public Profile'
                  : 'Complete Your Profile Details'
                : 'Sign In as Employee or Employer'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!firebaseUser ? (
          <div className="mt-5">
            <div
              role="tablist"
              aria-label="Choose sign in role"
              className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
            >
              {(['employee', 'employer'] as const).map((tab) => {
                const active = loginRoleTab === tab;
                const label = tab === 'employee' ? 'Employee (Youth)' : 'Employer';
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLoginRoleTab(tab)}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer sm:text-sm ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8F9FA] p-5">
              <h4 className="font-display text-base font-bold text-slate-900">
                {loginRoleTab === 'employee'
                  ? 'Employee Sign In (Daily Worker)'
                  : 'Employer Sign In (Hiring Businesses)'}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {loginRoleTab === 'employee'
                  ? 'Sign in with Google, create your worker profile, apply for daily shifts with full commission transparency, track OTPs, and view your earnings.'
                  : 'Sign in with Google, create your business profile, post daily shifts, hire applicants with OTP check-in, and view payment history receipts.'}
              </p>

              {authError && (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={onGoogleSignIn}
                className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {isSubmitting ? 'Connecting with Google...' : 'Continue with Google Sign-In'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isVerifiedAdminEmail && initialRoleTab === 'admin' && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
                Signed in with owner Admin Google account ({firebaseUser.email}). Save your Admin
                bio data below to manage the Standalone Admin Portal.
              </div>
            )}

            {(formError || authError) && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {formError || authError}
              </p>
            )}

            {existingProfile ? (
              <div className="rounded-lg border border-slate-200 bg-[#F8F9FA] px-4 py-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Account Role:</span>{' '}
                <span className="capitalize font-semibold text-emerald-800">
                  {existingProfile.role}
                </span>{' '}
                · Only Admin can change an account role later.
              </div>
            ) : role !== 'admin' ? (
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Are you an Employer or Employee?
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('employee')}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                      role === 'employee'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Employee
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('employer')}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                      role === 'employer'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Employer
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Hasifah Nankya"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  required
                />
              </div>

              <div>
                <label htmlFor="profile-phone" className="block text-xs font-semibold text-slate-700">
                  {role === 'admin' ? 'Admin Contact / Mobile Money Number' : 'Phone Number (Mobile Money)'}
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+256 772 123 456"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-location" className="block text-xs font-semibold text-slate-700">
                  Location / Area
                </label>
                <select
                  id="profile-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value as ValidLocation)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="profile-sex" className="block text-xs font-semibold text-slate-700">
                  Sex
                </label>
                <select
                  id="profile-sex"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as SexOption)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
            </div>

            {role === 'admin' ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="profile-admin-title" className="block text-xs font-semibold text-slate-700">
                    Admin Designation / Title
                  </label>
                  <input
                    id="profile-admin-title"
                    type="text"
                    value={adminTitle}
                    onChange={(e) => setAdminTitle(e.target.value)}
                    placeholder="e.g. Founder & Platform Operations Admin"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="profile-admin-bio" className="block text-xs font-semibold text-slate-700">
                    Admin Bio Data & Responsibilities
                  </label>
                  <textarea
                    id="profile-admin-bio"
                    rows={3}
                    maxLength={400}
                    value={adminBio}
                    onChange={(e) => setAdminBio(e.target.value)}
                    placeholder="Describe your operational role, verification hours, or commission settlement notes..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
              </div>
            ) : role === 'employer' ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="profile-company" className="block text-xs font-semibold text-slate-700">
                    Business / Employer Name
                  </label>
                  <input
                    id="profile-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Nakawa Logistics Hub"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="profile-bizbio" className="block text-xs font-semibold text-slate-700">
                    Public Employer Bio (shown on your profile page for youth reviews)
                  </label>
                  <textarea
                    id="profile-bizbio"
                    rows={2}
                    value={businessBio}
                    onChange={(e) => setBusinessBio(e.target.value)}
                    placeholder="Describe your workplace, typical shifts, and payout standards..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-trade" className="block text-xs font-semibold text-slate-700">
                      Primary Trade / Work Area
                    </label>
                    <select
                      id="profile-trade"
                      value={primaryTrade}
                      onChange={(e) => setPrimaryTrade(e.target.value as ValidCategory)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="profile-wage" className="block text-xs font-semibold text-slate-700">
                      Expected Daily Pay (UGX)
                    </label>
                    <input
                      id="profile-wage"
                      type="number"
                      min={10000}
                      step={1000}
                      value={expectedDailyUgx}
                      onChange={(e) => setExpectedDailyUgx(e.target.value)}
                      className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-skills" className="block text-xs font-semibold text-slate-700">
                      Skills Summary (shown on your profile card)
                    </label>
                    <input
                      id="profile-skills"
                      type="text"
                      maxLength={200}
                      value={skillsLine}
                      onChange={(e) => setSkillsLine(e.target.value)}
                      placeholder="e.g. Cargo offloading · Inventory counting"
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-avail" className="block text-xs font-semibold text-slate-700">
                      Work Availability
                    </label>
                    <select
                      id="profile-avail"
                      value={availableStatus}
                      onChange={(e) =>
                        setAvailableStatus(e.target.value as 'Ready Today' | 'Ready Tomorrow')
                      }
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    >
                      <option value="Ready Today">Ready Today</option>
                      <option value="Ready Tomorrow">Ready Tomorrow</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-workerbio" className="block text-xs font-semibold text-slate-700">
                    Public Worker Bio (shown on your profile page for employer reviews)
                  </label>
                  <textarea
                    id="profile-workerbio"
                    rows={2}
                    maxLength={300}
                    value={workerBio}
                    onChange={(e) => setWorkerBio(e.target.value)}
                    placeholder="Introduce yourself, experience, and languages spoken..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
              {existingProfile && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting
                  ? 'Saving...'
                  : role === 'admin'
                  ? 'Save Admin Bio & Open Portal'
                  : 'Save Personal & Public Profile'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
