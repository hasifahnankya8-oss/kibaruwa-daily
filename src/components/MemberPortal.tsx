import { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  Lock,
  LogOut,
  Plus,
  Star,
  UserCheck,
  Zap,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  AccountRole,
  BookingRecord,
  DailyShift,
  JobPayment,
  MobileMoneyTransaction,
  ProfilePageTarget,
  SexOption,
  ShiftApplicationRecord,
  UserProfile,
  ValidCategory,
  ValidLocation,
} from '../types/kibaruwa';
import { MobileMoneyStatusCard } from './MobileMoneyStatusCard';
import { computeCommissionBreakdown } from './Modals';
import { ThemeToggle } from './ThemeToggle';

interface MemberPortalProps {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  commissionPercent: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  existingWorkerBio?: string;
  existingWorkerStatus?: 'Ready Today' | 'Ready Tomorrow';
  initialRoleTab: 'employee' | 'employer';
  initialSection?: 'signin' | 'profile' | 'desk';
  authError: string | null;
  isSubmitting: boolean;
  myPostedShifts: DailyShift[];
  myApplications: ShiftApplicationRecord[];
  myBookings: BookingRecord[];
  jobPayments?: JobPayment[];
  userTransactions?: MobileMoneyTransaction[];
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (data: {
    role: AccountRole;
    fullName: string;
    phoneNumber: string;
    location: ValidLocation;
    sex: SexOption;
    companyName?: string;
    businessBio?: string;
    primaryTrade?: ValidCategory;
    skillsLine?: string;
    expectedDailyUgx?: number;
    availableStatus?: 'Ready Today' | 'Ready Tomorrow';
    workerBio?: string;
  }) => Promise<void>;
  onExitPortal: () => void;
  onOpenAdminPortal: () => void;
  onOpenPostModal: () => void;
  onOpenPremiumModal: () => void;
  onOpenProfilePage: (target: ProfilePageTarget) => void;
  onRequestHireConfirm: (app: ShiftApplicationRecord) => void;
  onDeclineApplication: (appId: string) => Promise<void>;
  onVerifyBookingOtp: (booking: BookingRecord, enteredOtp: string) => Promise<boolean>;
  onPayBookingAndCommission?: (booking: BookingRecord) => Promise<void>;
  onOpenEscrowModal?: (booking: BookingRecord) => void;
  onWorkerMarkJobDone?: (jp: JobPayment) => Promise<void>;
  onEmployerConfirmJobDone?: (jp: JobPayment) => Promise<void>;
  onOpenReceipt: (booking: BookingRecord) => void;
  feedbackBanner: string | null;
  onDismissFeedback: () => void;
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

function formatUgx(val: number): string {
  return `UGX ${val.toLocaleString('en-US')}`;
}

export function MemberPortal({
  firebaseUser,
  userProfile,
  isAdmin,
  commissionPercent,
  theme,
  onToggleTheme,
  existingWorkerBio,
  existingWorkerStatus,
  initialRoleTab,
  initialSection = 'desk',
  authError,
  isSubmitting,
  myPostedShifts,
  myApplications,
  myBookings,
  jobPayments = [],
  userTransactions = [],
  onGoogleSignIn,
  onSignOut,
  onSaveProfile,
  onExitPortal,
  onOpenAdminPortal,
  onOpenPostModal,
  onOpenPremiumModal,
  onOpenProfilePage,
  onRequestHireConfirm,
  onDeclineApplication,
  onVerifyBookingOtp,
  onOpenEscrowModal,
  onWorkerMarkJobDone,
  onEmployerConfirmJobDone,
  onOpenReceipt,
  feedbackBanner,
  onDismissFeedback,
}: MemberPortalProps) {
  const [roleTab, setRoleTab] = useState<'employee' | 'employer'>(initialRoleTab);
  const [portalView, setPortalView] = useState<'desk' | 'profile'>(
    initialSection === 'profile' ? 'profile' : 'desk'
  );

  const [fullName, setFullName] = useState(
    userProfile?.fullName ?? firebaseUser?.displayName ?? ''
  );
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber ?? '');
  const [location, setLocation] = useState<ValidLocation>(
    userProfile?.location ?? 'Kampala Central'
  );
  const [sex, setSex] = useState<SexOption>(userProfile?.sex ?? 'Female');
  const [companyName, setCompanyName] = useState(userProfile?.companyName ?? '');
  const [businessBio, setBusinessBio] = useState(
    userProfile?.businessBio ??
      'Verified local employer offering clear shift hours and prompt same-day mobile payouts.'
  );
  const [primaryTrade, setPrimaryTrade] = useState<ValidCategory>(
    userProfile?.primaryTrade ?? 'Warehouse & Logistics'
  );
  const [skillsLine, setSkillsLine] = useState(
    userProfile?.skillsLine ?? 'Punctual · Reliable team support · Ready for morning shifts'
  );
  const [expectedDailyUgx, setExpectedDailyUgx] = useState(
    String(userProfile?.expectedDailyUgx ?? 35000)
  );
  const [availableStatus, setAvailableStatus] = useState<'Ready Today' | 'Ready Tomorrow'>(
    existingWorkerStatus ?? 'Ready Today'
  );
  const [workerBio, setWorkerBio] = useState(
    existingWorkerBio ??
      'Reliable daily worker available for morning dispatch, punctual check-in, and full-day shifts.'
  );
  const [formError, setFormError] = useState('');

  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setRoleTab(initialRoleTab);
  }, [initialRoleTab]);

  useEffect(() => {
    if (initialSection === 'profile') {
      setPortalView('profile');
    } else if (initialSection === 'desk') {
      setPortalView('desk');
    }
  }, [initialSection]);

  useEffect(() => {
    if (userProfile && userProfile.role !== 'admin') {
      setRoleTab(userProfile.role);
      setFullName(userProfile.fullName);
      setPhoneNumber(userProfile.phoneNumber);
      setLocation(userProfile.location);
      setSex(userProfile.sex);
      setCompanyName(userProfile.companyName ?? '');
      setBusinessBio(
        userProfile.businessBio ??
          'Verified local employer offering clear shift hours and prompt same-day mobile payouts.'
      );
      setPrimaryTrade(userProfile.primaryTrade ?? 'Warehouse & Logistics');
      setSkillsLine(userProfile.skillsLine ?? '');
      setExpectedDailyUgx(String(userProfile.expectedDailyUgx ?? 35000));
      setAvailableStatus(existingWorkerStatus ?? 'Ready Today');
      if (existingWorkerBio) {
        setWorkerBio(existingWorkerBio);
      }
    } else if (firebaseUser) {
      setFullName((prev) => prev || firebaseUser.displayName || '');
    }
  }, [userProfile, existingWorkerBio, existingWorkerStatus, firebaseUser]);

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const effectiveRole: 'employee' | 'employer' =
      userProfile && userProfile.role !== 'admin' ? userProfile.role : roleTab;

    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[+\d\s-]{9,20}$/.test(phoneNumber.trim())) {
      setFormError('Please enter a valid phone number (9 to 20 digits, e.g. 0772 123 456).');
      return;
    }
    if (effectiveRole === 'employer' && companyName.trim().length < 2) {
      setFormError('Please enter your business or organization name.');
      return;
    }
    const wageNum = Number(expectedDailyUgx);
    if (effectiveRole === 'employee' && (!Number.isFinite(wageNum) || wageNum < 10000)) {
      setFormError('Expected daily pay must be at least UGX 10,000.');
      return;
    }
    if (effectiveRole === 'employee' && skillsLine.trim().length > 0 && skillsLine.trim().length < 3) {
      setFormError('Skills summary must be at least 3 characters.');
      return;
    }

    setFormError('');
    await onSaveProfile({
      role: effectiveRole,
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      location,
      sex,
      companyName: effectiveRole === 'employer' ? companyName.trim() : undefined,
      businessBio: effectiveRole === 'employer' ? businessBio.trim() : undefined,
      primaryTrade: effectiveRole === 'employee' ? primaryTrade : undefined,
      skillsLine:
        effectiveRole === 'employee' ? skillsLine.trim() || 'Ready for daily shifts' : undefined,
      expectedDailyUgx: effectiveRole === 'employee' ? wageNum : undefined,
      availableStatus: effectiveRole === 'employee' ? availableStatus : undefined,
      workerBio:
        effectiveRole === 'employee'
          ? workerBio.trim() ||
            `Verified daily worker based in ${location}. Ready for same-day shifts.`
          : undefined,
    });
    setPortalView('desk');
  };

  const handleVerifyClick = async (booking: BookingRecord) => {
    const code = (otpInputs[booking.id] ?? '').trim();
    if (!/^[0-9]{6}$/.test(code)) {
      setOtpErrors((prev) => ({ ...prev, [booking.id]: 'Enter the 6-digit numeric OTP.' }));
      return;
    }
    setBusyId(booking.id);
    const ok = await onVerifyBookingOtp(booking, code);
    setBusyId(null);
    if (!ok) {
      setOtpErrors((prev) => ({
        ...prev,
        [booking.id]: 'OTP does not match. Ask the worker for their 6-digit check-in code.',
      }));
    } else {
      setOtpErrors((prev) => {
        const copy = { ...prev };
        delete copy[booking.id];
        return copy;
      });
    }
  };

  const employerBookings = firebaseUser
    ? myBookings.filter((b) => b.employerUid === firebaseUser.uid)
    : [];
  const employeeBookings = firebaseUser
    ? myBookings.filter((b) => b.employeeUid === firebaseUser.uid)
    : [];
  const employerApplications = firebaseUser
    ? myApplications.filter((a) => a.employerUid === firebaseUser.uid)
    : [];
  const employeeApplications = firebaseUser
    ? myApplications.filter((a) => a.employeeUid === firebaseUser.uid)
    : [];

  const getJobPaymentForBooking = (bookingId: string): JobPayment | null =>
    jobPayments.find((jp) => jp.booking_id === bookingId && jp.status !== 'rejected') ??
    jobPayments.find((jp) => jp.booking_id === bookingId) ??
    null;

  const employerPaidBookings = employerBookings.filter(
    (b) => b.status === 'paid' || getJobPaymentForBooking(b.id)?.status === 'paid_to_worker'
  );
  const employeePaidBookings = employeeBookings.filter(
    (b) => b.status === 'paid' || getJobPaymentForBooking(b.id)?.status === 'paid_to_worker'
  );

  const employeeEarningsTotals = employeePaidBookings.reduce(
    (acc, b) => {
      const jp = getJobPaymentForBooking(b.id);
      const gross = jp?.total_amount ?? b.totalEmployerPayUgx;
      const comm =
        jp && jp.commission_amount > 0 ? jp.commission_amount : b.commissionUgx;
      const workerPay =
        jp && jp.worker_amount > 0
          ? jp.worker_amount
          : b.workerPayUgx ?? Math.max(0, gross - comm);
      return {
        gross: acc.gross + gross,
        commission: acc.commission + comm,
        net: acc.net + workerPay,
      };
    },
    { gross: 0, commission: 0, net: 0 }
  );

  const isMemberSignedIn = Boolean(firebaseUser && userProfile && userProfile.role !== 'admin');
  const isSuspended = userProfile?.status === 'suspended';
  const latestPremiumTx = userTransactions[0] ?? null;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap sm:text-lg">
              KIBARUWA DAILY
            </span>
            <span aria-hidden="true" className="hidden text-slate-300 md:inline">
              /
            </span>
            <span className="hidden truncate text-sm font-semibold text-emerald-800 md:inline">
              {userProfile?.role === 'employer'
                ? 'Employer Dashboard'
                : userProfile?.role === 'employee'
                ? 'Employee Dashboard'
                : 'Employee & Employer Sign In'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onExitPortal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="sm:hidden">
                {userProfile?.role === 'employer' ? 'Home' : 'Shifts'}
              </span>
              <span className="hidden sm:inline">
                {userProfile?.role === 'employer' ? 'Back to Home' : 'Back to Daily Shifts'}
              </span>
            </button>
            {firebaseUser && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {feedbackBanner && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-950">
            <span className="font-medium">{feedbackBanner}</span>
            <button
              type="button"
              onClick={onDismissFeedback}
              className="text-xs font-semibold text-emerald-800 underline underline-offset-2 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isSuspended && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <p className="font-bold">Account Suspended</p>
              <p className="mt-1 text-xs">
                Your account has been suspended by the platform owner. Posting shifts, applying,
                and hiring are disabled while suspended.
              </p>
            </div>
          </div>
        )}

        {firebaseUser && userProfile?.role === 'admin' && (
          <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-emerald-800">Active Admin Session</p>
                <h1 className="font-display mt-1 text-xl font-bold text-slate-900">
                  Signed in as Owner Admin ({userProfile.fullName})
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Use the Admin Portal to manage users, shifts, applications, payments, reports,
                  and commission settings.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdminPortal}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Open Admin Portal
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: NOT SIGNED IN YET */}
        {!firebaseUser && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-xs font-medium text-emerald-800">Kibaruwa Daily Member Access</p>
              <h1 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                Sign In as an Employee or Employer
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Are you an Employer or Employee? Choose your role below, sign in with Google, and
                complete your profile.
              </p>

              <div
                role="tablist"
                aria-label="Choose Employee or Employer sign in"
                className="mt-6 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleTab === 'employee'}
                  onClick={() => setRoleTab('employee')}
                  className={`flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                    roleTab === 'employee'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="h-4 w-4 text-emerald-700" />
                  Employee
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={roleTab === 'employer'}
                  onClick={() => setRoleTab('employer')}
                  className={`flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                    roleTab === 'employer'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Briefcase className="h-4 w-4 text-slate-700" />
                  Employer
                </button>
              </div>

              <div className="mt-6 rounded-xl border border-slate-200 bg-[#F8F9FA] p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {roleTab === 'employee'
                    ? 'Employee Sign In & Profile'
                    : 'Employer Sign In & Business Profile'}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {roleTab === 'employee'
                    ? `Browse open daily shifts, see exact Shift Pay minus ${commissionPercent}% Admin commission before you apply, check in via 6-digit OTP, and track your earnings receipts.`
                    : `Post daily shifts, review applicants for your own shifts, acknowledge the ${commissionPercent}% Admin commission before hiring, verify arrival via OTP, and download payment receipts.`}
                </p>

                {authError && (
                  <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {authError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onGoogleSignIn}
                  className={`mt-6 w-full rounded-lg px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
                    roleTab === 'employee'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {isSubmitting
                    ? 'Signing in with Google...'
                    : roleTab === 'employee'
                    ? 'Continue with Google as Employee'
                    : 'Continue with Google as Employer'}
                </button>
              </div>
            </div>

            <aside className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <p className="text-xs font-medium text-slate-500">How Member Onboarding Works</p>
                <h2 className="font-display mt-1 text-lg font-bold text-slate-900">
                  From Sign In to Same-Day Work
                </h2>

                <ol className="mt-5 space-y-4 text-sm text-slate-600">
                  <li className="border-b border-slate-100 pb-4">
                    <p className="font-semibold text-slate-900">01. Choose Employer or Employee</p>
                    <p className="mt-1 leading-relaxed">
                      Your role is saved permanently to protect private shift, applicant, and
                      earnings data.
                    </p>
                  </li>
                  <li className="border-b border-slate-100 pb-4">
                    <p className="font-semibold text-slate-900">
                      02. Transparent {commissionPercent}% Commission
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Both Employers and Employees see the exact gross pay, {commissionPercent}%
                      Kibaruwa Admin fee, and net worker payout upfront.
                    </p>
                  </li>
                  <li>
                    <p className="font-semibold text-slate-900">
                      03. Verify Arrival via OTP & Mobile Money
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Every hire generates a unique 6-digit OTP and a clear final payment receipt.
                    </p>
                  </li>
                </ol>
              </div>
            </aside>
          </div>
        )}

        {/* STEP 2: PROFILE SETUP OR EDIT */}
        {firebaseUser && (!userProfile || (isMemberSignedIn && portalView === 'profile')) && (
          <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <p className="text-xs font-medium text-emerald-800">
                  {userProfile ? 'Update Member Profile' : 'Step 2 of 2 · Profile Setup'}
                </p>
                <h1 className="font-display mt-1 text-2xl font-bold text-slate-900">
                  {userProfile
                    ? 'Edit Your Personal & Public Profile'
                    : 'Complete Your Employer or Employee Profile'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Signed in as <span className="font-medium text-slate-900">{firebaseUser.email}</span>
                </p>
              </div>

              {isMemberSignedIn && (
                <button
                  type="button"
                  onClick={() => setPortalView('desk')}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back to Dashboard
                </button>
              )}
            </div>

            <form onSubmit={handleProfileSubmit} className="mt-6 space-y-5">
              {userProfile ? (
                <div className="rounded-lg border border-slate-200 bg-[#F8F9FA] px-4 py-3 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Account Role:</span>{' '}
                  <span className="capitalize font-semibold text-emerald-800">
                    {userProfile.role}
                  </span>{' '}
                  · Only Admin can change a role later.
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Are you an Employer or Employee?
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRoleTab('employee')}
                      className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        roleTab === 'employee'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Employee
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleTab('employer')}
                      className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        roleTab === 'employer'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Employer
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="portal-fullname" className="block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="portal-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Samuel Kato"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="portal-phone" className="block text-sm font-medium text-slate-700">
                    Phone Number (MTN / Airtel)
                  </label>
                  <input
                    id="portal-phone"
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="0772 123 456"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="portal-location" className="block text-sm font-medium text-slate-700">
                    Location in Kampala
                  </label>
                  <select
                    id="portal-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value as ValidLocation)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="portal-sex" className="block text-sm font-medium text-slate-700">
                    Sex
                  </label>
                  <select
                    id="portal-sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value as SexOption)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              {(userProfile?.role === 'employer' || (!userProfile && roleTab === 'employer')) ? (
                <>
                  <div>
                    <label
                      htmlFor="portal-company"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Business / Organization Name
                    </label>
                    <input
                      id="portal-company"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Nakawa Logistics Ltd"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="portal-employer-bio"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Business Bio
                    </label>
                    <textarea
                      id="portal-employer-bio"
                      rows={3}
                      maxLength={300}
                      value={businessBio}
                      onChange={(e) => setBusinessBio(e.target.value)}
                      placeholder="Describe the daily work you offer and how payouts work."
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="portal-trade"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Primary Trade
                      </label>
                      <select
                        id="portal-trade"
                        value={primaryTrade}
                        onChange={(e) => setPrimaryTrade(e.target.value as ValidCategory)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="portal-wage"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Expected Daily Pay (UGX)
                      </label>
                      <input
                        id="portal-wage"
                        type="number"
                        min={10000}
                        step={1000}
                        value={expectedDailyUgx}
                        onChange={(e) => setExpectedDailyUgx(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="portal-availability"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Work Availability
                      </label>
                      <select
                        id="portal-availability"
                        value={availableStatus}
                        onChange={(e) =>
                          setAvailableStatus(
                            e.target.value === 'Ready Tomorrow' ? 'Ready Tomorrow' : 'Ready Today'
                          )
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      >
                        <option value="Ready Today">Ready Today</option>
                        <option value="Ready Tomorrow">Ready Tomorrow</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="portal-skills"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Skills Summary
                      </label>
                      <input
                        id="portal-skills"
                        type="text"
                        maxLength={200}
                        value={skillsLine}
                        onChange={(e) => setSkillsLine(e.target.value)}
                        placeholder="e.g. Stock counting · Heavy lifting · Punctual"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="portal-worker-bio"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Worker Bio
                    </label>
                    <textarea
                      id="portal-worker-bio"
                      rows={3}
                      maxLength={300}
                      value={workerBio}
                      onChange={(e) => setWorkerBio(e.target.value)}
                      placeholder="Tell employers about your reliability, past shifts, and readiness."
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {(formError || authError) && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {formError || authError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                {isMemberSignedIn && (
                  <button
                    type="button"
                    onClick={() => setPortalView('desk')}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Saving Profile...'
                    : userProfile
                    ? 'Save Profile Updates'
                    : 'Save & Enter My Dashboard'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 3: STRICTLY ROLE-ISOLATED DASHBOARD */}
        {isMemberSignedIn && userProfile && portalView === 'desk' && (
          <div className="space-y-8">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div>
                  <p className="text-xs font-medium text-emerald-800">
                    {userProfile.role === 'employer'
                      ? 'Employer Dashboard'
                      : 'Employee Dashboard'}{' '}
                    · {userProfile.location} · {userProfile.sex}
                  </p>
                  <h1 className="font-display mt-1 text-2xl font-bold text-slate-900">
                    Welcome, {userProfile.fullName}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Phone:{' '}
                    <span className="font-mono-tabular font-medium">{userProfile.phoneNumber}</span>
                    {userProfile.companyName ? ` · ${userProfile.companyName}` : ''}
                    {userProfile.isPremium ? ' · Premium Member (Active)' : ' · Standard Plan'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPortalView('profile')}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer sm:text-sm"
                  >
                    Edit Profile
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenProfilePage({
                        uid: userProfile.uid,
                        role: userProfile.role === 'employer' ? 'employer' : 'employee',
                        name:
                          userProfile.role === 'employer'
                            ? userProfile.companyName || userProfile.fullName
                            : userProfile.fullName,
                        location: userProfile.location,
                        sex: userProfile.sex,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer sm:text-sm"
                  >
                    <Star className="h-4 w-4 text-amber-500" />
                    My Reviews
                  </button>

                  {!userProfile.isPremium && !isSuspended && (
                    <button
                      type="button"
                      onClick={onOpenPremiumModal}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer sm:text-sm"
                    >
                      <Zap className="h-4 w-4" />
                      {latestPremiumTx?.status === 'pending'
                        ? 'Payment Pending — View'
                        : latestPremiumTx?.status === 'rejected'
                        ? 'Upgrade to Premium (Retry)'
                        : 'Upgrade to Premium'}
                    </button>
                  )}

                  {userProfile.role === 'employer' ? (
                    !isSuspended && (
                      <button
                        type="button"
                        onClick={onOpenPostModal}
                        className="rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer sm:text-sm"
                      >
                        Post a Shift
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={onExitPortal}
                      className="rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer sm:text-sm"
                    >
                      Browse Available Shifts
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdminPortal}
                      className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer sm:text-sm"
                    >
                      Admin Portal
                    </button>
                  )}
                </div>
              </div>
            </div>

            <MobileMoneyStatusCard
              transactions={userTransactions}
              isPremium={Boolean(userProfile.isPremium)}
              isSuspended={isSuspended}
              onOpenPremiumModal={onOpenPremiumModal}
            />

            {userProfile.role === 'employer' ? (
              <div className="space-y-8">
                {/* My Posted Shifts */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      My Posted Shifts ({myPostedShifts.length})
                    </h2>
                    {myPostedShifts.length > 0 && !isSuspended && (
                      <button
                        type="button"
                        onClick={onOpenPostModal}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Post a Shift</span>
                      </button>
                    )}
                  </div>

                  {myPostedShifts.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="font-display text-base font-bold text-slate-900">
                        You haven&apos;t posted any shifts yet
                      </p>
                      {!isSuspended && (
                        <button
                          type="button"
                          onClick={onOpenPostModal}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Post your first shift</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {myPostedShifts.map((shift) => (
                        <li
                          key={shift.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-xs text-slate-500">
                              {shift.category} · {shift.location} · {shift.shiftDate},{' '}
                              {shift.shiftHours}
                            </p>
                            <p className="mt-1 text-sm font-bold text-slate-900">{shift.title}</p>
                            <p className="font-mono-tabular mt-0.5 text-xs text-slate-600">
                              {formatUgx(shift.dailyPayUgx)} / day · {shift.slotsOpen}/
                              {shift.slotsTotal} slots open
                            </p>
                          </div>
                          <span className="text-xs font-semibold capitalize text-emerald-800">
                            {shift.status ?? 'open'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Applicants for THEIR shifts only */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Applicants for Your Shifts ({employerApplications.length})
                    </h2>
                  </div>

                  {employerApplications.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No applicants yet. Post a shift so workers can apply to your shift.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employerApplications.map((app) => (
                        <li
                          key={app.id}
                          className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <p className="text-sm font-semibold text-slate-900">
                                {app.employeeName} ({app.employeeSex} · {app.employeeLocation})
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenProfilePage({
                                    uid: app.employeeUid,
                                    role: 'employee',
                                    name: app.employeeName,
                                    location: LOCATIONS.includes(
                                      app.employeeLocation as ValidLocation
                                    )
                                      ? (app.employeeLocation as ValidLocation)
                                      : undefined,
                                    sex: app.employeeSex,
                                  })
                                }
                                className="text-xs font-semibold text-emerald-800 underline underline-offset-2 cursor-pointer"
                              >
                                View Profile & Review
                              </button>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              Shift: {app.shiftTitle} · Phone:{' '}
                              <span className="font-mono-tabular">{app.employeePhone}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {app.status === 'pending' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isSuspended || busyId === app.id}
                                  onClick={() => onRequestHireConfirm(app)}
                                  className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                                >
                                  Hire & Generate OTP
                                </button>
                                <button
                                  type="button"
                                  disabled={isSuspended || busyId === app.id}
                                  onClick={async () => {
                                    setBusyId(app.id);
                                    await onDeclineApplication(app.id);
                                    setBusyId(null);
                                  }}
                                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span className="text-xs font-semibold capitalize text-emerald-800">
                                {app.status}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Active Bookings, Escrow & OTP Verification */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Hired Workers — Escrow Payment, OTP &amp; Confirm Job Done ({employerBookings.length})
                    </h2>
                  </div>

                  {employerBookings.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No hired workers yet. Hire an applicant above to deposit full Mobile Money
                      escrow and generate a 6-digit arrival OTP.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employerBookings.map((booking) => {
                        const jp = getJobPaymentForBooking(booking.id);
                        const rate = jp?.commission_percent ?? booking.commissionPercent ?? commissionPercent;
                        const totalPaid = jp?.total_amount ?? booking.totalEmployerPayUgx;
                        const estCommission =
                          jp && jp.commission_amount > 0
                            ? jp.commission_amount
                            : booking.commissionUgx;
                        const workerPay =
                          jp && jp.worker_amount > 0
                            ? jp.worker_amount
                            : booking.workerPayUgx ?? Math.max(0, totalPaid - estCommission);
                        const isPaid = booking.status === 'paid' || jp?.status === 'paid_to_worker';

                        return (
                          <li
                            key={booking.id}
                            className="flex flex-col justify-between gap-4 px-5 py-5 lg:flex-row lg:items-center"
                          >
                            <div className="min-w-0">
                              <p className="text-xs text-slate-500">
                                {booking.shiftTitle} · {booking.location}
                              </p>
                              <p className="mt-1 text-base font-bold text-slate-900">
                                {booking.employeeName}
                              </p>
                              <p className="font-mono-tabular mt-1 text-xs text-slate-600">
                                Total Escrow: {formatUgx(totalPaid)} · Kibaruwa Commission ({rate}%):{' '}
                                {formatUgx(estCommission)} · Worker Pay ({100 - rate}%):{' '}
                                {formatUgx(workerPay)}
                              </p>
                              {jp && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Escrow Ref:{' '}
                                  <span className="font-mono-tabular font-semibold text-slate-700">
                                    {jp.payment_method} · {jp.employer_momo_id}
                                  </span>
                                </p>
                              )}
                            </div>

                            <div className="flex flex-col items-start gap-2.5 sm:items-end shrink-0">
                              {booking.status === 'pending_otp' && (
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      maxLength={6}
                                      value={otpInputs[booking.id] ?? ''}
                                      onChange={(e) =>
                                        setOtpInputs((prev) => ({
                                          ...prev,
                                          [booking.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="6-digit OTP"
                                      className="font-mono-tabular w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={busyId === booking.id}
                                      onClick={() => handleVerifyClick(booking)}
                                      className="rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                                    >
                                      Verify OTP
                                    </button>
                                  </div>
                                  {otpErrors[booking.id] && (
                                    <span className="text-xs font-medium text-red-700">
                                      {otpErrors[booking.id]}
                                    </span>
                                  )}
                                </div>
                              )}

                              {!isPaid && (!jp || jp.status === 'rejected') && (
                                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                                  {jp?.status === 'rejected' && (
                                    <span className="text-xs font-semibold text-red-700">
                                      Previous MoMo proof rejected — resubmit payment proof
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isSuspended}
                                    onClick={() => onOpenEscrowModal?.(booking)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Lock className="h-3.5 w-3.5" />
                                    Pay Full Escrow ({formatUgx(totalPaid)})
                                  </button>
                                </div>
                              )}

                              {jp?.status === 'pending_admin_approval' && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                                  <Clock className="h-3.5 w-3.5 shrink-0" />
                                  Escrow Proof Submitted — Awaiting Admin Approval
                                </span>
                              )}

                              {jp?.status === 'payment_held' && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                                  <Lock className="h-3.5 w-3.5 shrink-0" />
                                  Payment Held Safely — Waiting for Worker &ldquo;Job Done&rdquo;
                                </span>
                              )}

                              {jp?.status === 'worker_marked_done' && (
                                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                                  <span className="text-xs font-semibold text-emerald-800">
                                    Worker marked Job Done — confirm to calculate {rate}% commission &amp; release payout
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isSuspended || busyId === jp.id}
                                    onClick={async () => {
                                      setBusyId(jp.id);
                                      await onEmployerConfirmJobDone?.(jp);
                                      setBusyId(null);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {busyId === jp.id ? 'Confirming...' : 'Confirm Job Done'}
                                  </button>
                                </div>
                              )}

                              {jp?.status === 'employer_confirmed' && (
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                                    <Clock className="h-3.5 w-3.5" />
                                    Job Confirmed — Admin Sending Worker Payout
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(booking)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Receipt
                                  </button>
                                </div>
                              )}

                              {isPaid && (
                                <div className="flex items-center gap-3">
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                                    <CheckCircle2 className="h-4 w-4" />
                                    Paid to Worker
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(booking)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Receipt
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Employer Payment History */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      My Payment History ({employerPaidBookings.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Full receipt breakdown showing Total Paid, Kibaruwa Commission, and Worker Received.
                    </p>
                  </div>

                  {employerPaidBookings.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No completed payments yet. Once a job is confirmed and paid to the worker, your
                      receipt history will appear here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employerPaidBookings.map((booking) => {
                        const jp = getJobPaymentForBooking(booking.id);
                        const totalPaid = jp?.total_amount ?? booking.totalEmployerPayUgx;
                        const rate = jp?.commission_percent ?? booking.commissionPercent ?? commissionPercent;
                        const commAmt =
                          jp && jp.commission_amount > 0 ? jp.commission_amount : booking.commissionUgx;
                        const workerPay =
                          jp && jp.worker_amount > 0
                            ? jp.worker_amount
                            : booking.workerPayUgx ?? Math.max(0, totalPaid - commAmt);
                        return (
                          <li
                            key={booking.id}
                            className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {booking.shiftTitle} — {booking.employeeName}
                              </p>
                              <p className="font-mono-tabular mt-1 text-xs text-slate-600">
                                Total Paid: {formatUgx(totalPaid)} · Kibaruwa Commission ({rate}%):{' '}
                                {formatUgx(commAmt)} · Worker Received ({100 - rate}%):{' '}
                                {formatUgx(workerPay)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(booking)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              View Receipt
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Employee Commission Disclosure + Earnings Summary */}
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                    <p className="font-semibold">
                      Admin Commission: {commissionPercent}% of this shift&apos;s pay is deducted as
                      Kibaruwa Admin commission.
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-[#F8F9FA] p-4">
                      <p className="text-xs text-slate-500">Gross Shift Pay</p>
                      <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                        {formatUgx(employeeEarningsTotals.gross)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-[#F8F9FA] p-4">
                      <p className="text-xs text-slate-500">Admin Commission Deducted</p>
                      <p className="font-mono-tabular mt-1 text-lg font-bold text-amber-800">
                        - {formatUgx(employeeEarningsTotals.commission)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                      <p className="text-xs font-medium text-emerald-900">
                        Total Net Earnings Received
                      </p>
                      <p className="font-mono-tabular mt-1 text-lg font-bold text-emerald-900">
                        {formatUgx(employeeEarningsTotals.net)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Confirmed Bookings & Site Check-In OTP */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      My Confirmed Hires & Site Check-In OTP ({employeeBookings.length})
                    </h2>
                  </div>

                  {employeeBookings.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No confirmed hires yet. Browse available daily shifts and apply to get your
                      6-digit arrival OTP.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employeeBookings.map((booking) => {
                        const jp = getJobPaymentForBooking(booking.id);
                        const rate = jp?.commission_percent ?? booking.commissionPercent ?? commissionPercent;
                        const totalPaid = jp?.total_amount ?? booking.totalEmployerPayUgx;
                        const commAmt =
                          jp && jp.commission_amount > 0 ? jp.commission_amount : booking.commissionUgx;
                        const netPay =
                          jp && jp.worker_amount > 0
                            ? jp.worker_amount
                            : booking.workerPayUgx ?? Math.max(0, totalPaid - commAmt);
                        const isPaid = booking.status === 'paid' || jp?.status === 'paid_to_worker';

                        return (
                          <li
                            key={booking.id}
                            className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <p className="text-xs text-slate-500">
                                {booking.employerName} · {booking.location} · Phone:{' '}
                                <span className="font-mono-tabular">{booking.employerPhone}</span>
                              </p>
                              <p className="mt-1 text-base font-bold text-slate-900">
                                {booking.shiftTitle}
                              </p>
                              <p className="font-mono-tabular mt-1 text-xs text-slate-600">
                                Shift Pay: {formatUgx(totalPaid)} · Kibaruwa Commission ({rate}%):
                                - {formatUgx(commAmt)} ·{' '}
                                <span className="font-semibold text-emerald-800">
                                  You Receive ({100 - rate}%): {formatUgx(netPay)}
                                </span>
                              </p>
                            </div>

                            <div className="flex flex-col items-start gap-2.5 sm:items-end shrink-0">
                              {booking.status === 'pending_otp' && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-left sm:text-right">
                                  <p className="text-xs font-medium text-amber-900">
                                    Share OTP at Site Check-In
                                  </p>
                                  <p className="font-mono-tabular mt-0.5 text-xl font-bold tracking-widest text-slate-900">
                                    {booking.otpCode}
                                  </p>
                                </div>
                              )}

                              {!isPaid && (!jp || jp.status === 'rejected') && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                                  <Clock className="h-3.5 w-3.5" />
                                  Waiting for Employer Escrow Payment
                                </span>
                              )}

                              {jp?.status === 'pending_admin_approval' && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
                                  <Clock className="h-3.5 w-3.5" />
                                  Employer Payment Pending Admin Approval
                                </span>
                              )}

                              {jp?.status === 'payment_held' && (
                                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                                    <Lock className="h-3.5 w-3.5" />
                                    Escrow Held by Admin — Click when finished:
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isSuspended || busyId === jp.id}
                                    onClick={async () => {
                                      setBusyId(jp.id);
                                      await onWorkerMarkJobDone?.(jp);
                                      setBusyId(null);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {busyId === jp.id ? 'Submitting...' : 'Job Done'}
                                  </button>
                                </div>
                              )}

                              {jp?.status === 'worker_marked_done' && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                                  <Clock className="h-3.5 w-3.5" />
                                  Job Marked Done — Waiting for Employer Confirmation
                                </span>
                              )}

                              {jp?.status === 'employer_confirmed' && (
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Confirmed! Admin Sending {formatUgx(jp.worker_amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(booking)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Receipt
                                  </button>
                                </div>
                              )}

                              {isPaid && (
                                <div className="flex items-center gap-3">
                                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                                    <CheckCircle2 className="h-4 w-4" />
                                    Paid {formatUgx(netPay)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(booking)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Receipt
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Employee Applications */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      My Shift Applications ({employeeApplications.length})
                    </h2>
                  </div>

                  {employeeApplications.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      You have not applied to any shifts yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employeeApplications.map((app) => {
                        const breakdown = computeCommissionBreakdown(
                          app.dailyPayUgx,
                          app.commissionPercent ?? commissionPercent
                        );
                        const netPay = app.netPayUgx ?? breakdown.netWorkerPayUgx;
                        const comm = app.commissionUgx ?? breakdown.commissionUgx;
                        return (
                          <li
                            key={app.id}
                            className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{app.shiftTitle}</p>
                              <p className="font-mono-tabular text-xs text-slate-500">
                                {app.employerName} · Shift Pay: {formatUgx(app.dailyPayUgx)} · Admin
                                Commission ({breakdown.rate}%): - {formatUgx(comm)} · You Receive:{' '}
                                <span className="font-semibold text-emerald-800">
                                  {formatUgx(netPay)}
                                </span>
                              </p>
                            </div>
                            <span className="text-xs font-semibold capitalize text-emerald-800">
                              {app.status}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Employee Payment History */}
                <div className="rounded-xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-slate-900">
                      My Payment History & Receipts ({employeePaidBookings.length})
                    </h2>
                  </div>

                  {employeePaidBookings.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      No completed payouts yet. Completed shift payments and commission receipts
                      will appear here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {employeePaidBookings.map((booking) => {
                        const jp = getJobPaymentForBooking(booking.id);
                        const totalPaid = jp?.total_amount ?? booking.totalEmployerPayUgx;
                        const rate = jp?.commission_percent ?? booking.commissionPercent ?? commissionPercent;
                        const commAmt =
                          jp && jp.commission_amount > 0 ? jp.commission_amount : booking.commissionUgx;
                        const netPay =
                          jp && jp.worker_amount > 0
                            ? jp.worker_amount
                            : booking.workerPayUgx ?? Math.max(0, totalPaid - commAmt);
                        return (
                          <li
                            key={booking.id}
                            className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {booking.shiftTitle} — {booking.employerName}
                              </p>
                              <p className="font-mono-tabular mt-1 text-xs text-slate-600">
                                Total Paid: {formatUgx(totalPaid)} · Kibaruwa Commission ({rate}%):{' '}
                                - {formatUgx(commAmt)} · Worker Received ({100 - rate}%):{' '}
                                {formatUgx(netPay)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(booking)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              View Receipt
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
