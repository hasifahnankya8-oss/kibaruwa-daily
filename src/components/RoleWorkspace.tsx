import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  BookingRecord,
  DailyShift,
  JobPayment,
  MobileMoneyTransaction,
  ProfilePageTarget,
  ShiftApplicationRecord,
  UserProfile,
} from '../types/kibaruwa';
import { MobileMoneyStatusCard } from './MobileMoneyStatusCard';
import { computeCommissionBreakdown } from './Modals';

interface RoleWorkspaceProps {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  commissionPercent: number;
  myPostedShifts: DailyShift[];
  myApplications: ShiftApplicationRecord[];
  myBookings: BookingRecord[];
  jobPayments?: JobPayment[];
  userTransactions?: MobileMoneyTransaction[];
  onOpenAuth: (roleTab?: 'employee' | 'employer') => void;
  onSignOut: () => Promise<void>;
  onOpenPostModal: () => void;
  onOpenPremiumModal: () => void;
  onOpenAdminPortal: () => void;
  onOpenProfilePage: (target: ProfilePageTarget) => void;
  onRequestHireConfirm: (app: ShiftApplicationRecord) => void;
  onDeclineApplication: (appId: string) => Promise<void>;
  onVerifyBookingOtp: (booking: BookingRecord, enteredOtp: string) => Promise<boolean>;
  onPayBookingAndCommission?: (booking: BookingRecord) => Promise<void>;
  onOpenEscrowModal?: (booking: BookingRecord) => void;
  onWorkerMarkJobDone?: (jp: JobPayment) => Promise<void>;
  onEmployerConfirmJobDone?: (jp: JobPayment) => Promise<void>;
  onOpenReceipt: (booking: BookingRecord) => void;
}

function formatUgx(val: number): string {
  return `UGX ${val.toLocaleString('en-US')}`;
}

export function RoleWorkspace({
  firebaseUser,
  userProfile,
  isAdmin,
  commissionPercent,
  myPostedShifts,
  myApplications,
  myBookings,
  jobPayments = [],
  userTransactions = [],
  onOpenAuth,
  onSignOut,
  onOpenPostModal,
  onOpenPremiumModal,
  onOpenAdminPortal,
  onOpenProfilePage,
  onRequestHireConfirm,
  onDeclineApplication,
  onVerifyBookingOtp,
  onOpenEscrowModal,
  onWorkerMarkJobDone,
  onEmployerConfirmJobDone,
  onOpenReceipt,
}: RoleWorkspaceProps) {
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (isAdmin) {
    return (
      <section id="role-portal" className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-900 bg-[#0F1E17] p-6 text-white sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-emerald-300">
                OWNER ADMIN ACCESS · {firebaseUser?.email}
              </p>
              <h2 className="font-display mt-1 text-xl font-bold text-white">
                Admin Portal Ready
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Manage users, posted shifts, commission payouts, and platform settings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Open Admin Portal</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-emerald-900/50 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!firebaseUser || !userProfile) {
    return (
      <section id="role-portal" className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-emerald-800">Member Sign In & Onboarding</p>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
              Are you an Employer or Employee?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Register as an Employee or Employer to access your dedicated dashboard, transparent{' '}
              {commissionPercent}% commission breakdowns, OTP arrival checks, and payment receipts.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8F9FA] p-6">
              <div>
                <p className="text-xs font-medium text-emerald-800">For Daily Workers</p>
                <h3 className="font-display mt-1.5 text-lg font-bold text-slate-900">
                  Employee Sign In & Profile
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Browse open daily shifts, inspect Shift Pay minus {commissionPercent}% Admin
                  commission upfront, track your applications, and download earnings receipts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('employee')}
                className="mt-6 w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                Sign In as Employee
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8F9FA] p-6">
              <div>
                <p className="text-xs font-medium text-slate-600">For Hiring Businesses</p>
                <h3 className="font-display mt-1.5 text-lg font-bold text-slate-900">
                  Employer Sign In & Profile
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Post daily shifts, review applicants for your own shifts, verify workers via OTP,
                  settle wages with clear {commissionPercent}% commission receipts, and manage hires.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('employer')}
                className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Sign In as Employer
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const isEmployer = userProfile.role === 'employer';
  const isSuspended = userProfile.status === 'suspended';
  const latestPremiumTx = userTransactions[0] ?? null;

  const employerBookings = myBookings.filter((b) => b.employerUid === firebaseUser.uid);
  const employeeBookings = myBookings.filter((b) => b.employeeUid === firebaseUser.uid);
  const employerApplications = myApplications.filter((a) => a.employerUid === firebaseUser.uid);
  const employeeApplications = myApplications.filter((a) => a.employeeUid === firebaseUser.uid);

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

  return (
    <section id="role-portal" className="border-t border-slate-200 bg-white py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {isSuspended && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <p className="font-bold">Account Suspended</p>
              <p className="mt-1 text-xs">
                Your account is currently suspended. Posting shifts, applying, and hiring are
                disabled.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8F9FA] p-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-emerald-800">
                {isEmployer ? 'Employer Dashboard' : 'Employee Dashboard'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{userProfile.location}</span>
              <span aria-hidden="true">·</span>
              <span>{userProfile.sex}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{userProfile.phoneNumber}</span>
              {userProfile.isPremium && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700">Premium Active</span>
                </>
              )}
            </div>
            <h2 className="font-display mt-1 text-xl font-bold text-slate-900">
              Welcome, {userProfile.fullName}
              {userProfile.companyName ? ` (${userProfile.companyName})` : ''}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="rounded-lg bg-[#0F1E17] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
              >
                Open Admin Portal
              </button>
            )}

            {isEmployer && !isSuspended && (
              <button
                type="button"
                onClick={onOpenPostModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Post a Shift</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onOpenProfilePage({
                  uid: userProfile.uid,
                  role: isEmployer ? 'employer' : 'employee',
                  name: isEmployer
                    ? userProfile.companyName || userProfile.fullName
                    : userProfile.fullName,
                  subtitle: isEmployer
                    ? `Managed by ${userProfile.fullName}`
                    : userProfile.primaryTrade,
                  location: userProfile.location,
                  sex: userProfile.sex,
                  bio: userProfile.businessBio,
                  skillsLine: userProfile.skillsLine,
                  expectedDailyUgx: userProfile.expectedDailyUgx,
                  isPremium: userProfile.isPremium,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Star className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>My Profile & Reviews</span>
            </button>

            {!userProfile.isPremium && !isSuspended && (
              <button
                type="button"
                onClick={onOpenPremiumModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors text-left cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {latestPremiumTx?.status === 'pending'
                    ? 'Payment Pending — View'
                    : latestPremiumTx?.status === 'rejected'
                    ? 'Upgrade to Premium (Retry)'
                    : 'Upgrade to Premium'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenAuth(isEmployer ? 'employer' : 'employee')}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Edit Profile
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="mt-6">
          <MobileMoneyStatusCard
            transactions={userTransactions}
            isPremium={Boolean(userProfile.isPremium)}
            isSuspended={isSuspended}
            onOpenPremiumModal={onOpenPremiumModal}
          />
        </div>

        {/* EMPLOYER DESK ONLY */}
        {isEmployer && (
          <div className="mt-8 space-y-8">
            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  My Posted Shifts ({myPostedShifts.length})
                </h3>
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
                          {shift.category} · {shift.location} · {shift.shiftDate}, {shift.shiftHours}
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

            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Applicants for Your Shifts ({employerApplications.length})
                  </h3>
                </div>
              </div>

              {employerApplications.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No applications received yet. Post a shift so workers can apply directly to your
                  open shifts.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {employerApplications.map((app) => (
                    <li
                      key={app.id}
                      className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-xs text-slate-500">
                          {app.shiftTitle} · {app.employeeLocation} · {app.employeeSex} ·{' '}
                          <span className="font-mono-tabular">{app.employeePhone}</span>
                        </p>
                        <div className="mt-1 flex items-center gap-3">
                          <p className="text-sm font-bold text-slate-900">{app.employeeName}</p>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenProfilePage({
                                uid: app.employeeUid,
                                role: 'employee',
                                name: app.employeeName,
                                location: app.employeeLocation as UserProfile['location'],
                                sex: app.employeeSex,
                              })
                            }
                            className="text-xs font-semibold text-emerald-800 underline underline-offset-2 cursor-pointer"
                          >
                            View Profile & Review
                          </button>
                        </div>
                        <p className="mt-0.5 text-sm text-slate-600">
                          {app.experienceNote || 'National ID verified and ready for shift'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {app.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              disabled={isSuspended || busyId === app.id}
                              onClick={() => onRequestHireConfirm(app)}
                              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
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
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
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

            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Active Hires, OTP Verification & Payment History ({employerBookings.length})
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  6-digit CSPRNG OTP generated on hire · Verified on arrival
                </span>
              </div>

              {employerBookings.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No hired workers yet. Hire an applicant on your posted shift to generate a 6-digit
                  arrival OTP.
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
                      <li key={booking.id} className="px-5 py-5">
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500">
                              {booking.location} · {booking.employeeSex}
                              {booking.expressFiveMin ? ' · Express 5-Min Dispatch' : ''}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-3">
                              <h4 className="font-display text-base font-bold text-slate-900">
                                {booking.employeeName} — {booking.shiftTitle}
                              </h4>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenProfilePage({
                                    uid: booking.employeeUid,
                                    role: 'employee',
                                    name: booking.employeeName,
                                    location: booking.location,
                                    sex: booking.employeeSex,
                                  })
                                }
                                className="text-xs font-semibold text-emerald-800 underline underline-offset-2 cursor-pointer"
                              >
                                Profile &amp; Review Worker
                              </button>
                            </div>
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
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    maxLength={6}
                                    value={otpInputs[booking.id] ?? ''}
                                    onChange={(e) =>
                                      setOtpInputs((prev) => ({
                                        ...prev,
                                        [booking.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="6-digit OTP"
                                    aria-label={`Enter 6-digit OTP for ${booking.employeeName}`}
                                    className="font-mono-tabular h-9 w-32 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyId === booking.id}
                                    onClick={() => handleVerifyClick(booking)}
                                    className="h-9 rounded-lg border border-emerald-700 bg-white px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap cursor-pointer"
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
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 text-center cursor-pointer"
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
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {employerPaidBookings.length > 0 && (
                <div className="border-t border-slate-200 bg-[#F8F9FA] px-5 py-3 text-xs text-slate-600">
                  {employerPaidBookings.length} completed payment receipt
                  {employerPaidBookings.length === 1 ? '' : 's'} with Total Paid, Kibaruwa
                  Commission, and Worker Received breakdown available above.
                </div>
              )}
            </div>
          </div>
        )}

        {/* EMPLOYEE DESK ONLY */}
        {!isEmployer && (
          <div className="mt-8 space-y-8">
            <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                <p className="font-semibold">
                  Admin Commission: {commissionPercent}% of this shift&apos;s pay is deducted as
                  Kibaruwa Admin commission.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Gross Shift Pay</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900">
                    {formatUgx(employeeEarningsTotals.gross)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">Admin Commission Deducted</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-amber-800">
                    - {formatUgx(employeeEarningsTotals.commission)}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                  <p className="text-xs font-medium text-emerald-900">Net Earnings Received</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-emerald-900">
                    {formatUgx(employeeEarningsTotals.net)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    My Confirmed Hires, Site OTP & Earnings ({employeeBookings.length})
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  Share OTP at site arrival · View payment receipts after payout
                </span>
              </div>

              {employeeBookings.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No confirmed bookings yet. Apply to any open daily shift below; once hired by the
                  employer, your 6-digit arrival OTP will appear here.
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
                            {booking.employerName} · {booking.location} · Employer Phone:{' '}
                            <span className="font-mono-tabular">{booking.employerPhone}</span>
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-3">
                            <h4 className="font-display text-base font-bold text-slate-900">
                              {booking.shiftTitle}
                            </h4>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenProfilePage({
                                  uid: booking.employerUid,
                                  role: 'employer',
                                  name: booking.employerName,
                                  location: booking.location,
                                })
                              }
                              className="text-xs font-semibold text-emerald-800 underline underline-offset-2 cursor-pointer"
                            >
                              Review Employer
                            </button>
                          </div>
                          <p className="font-mono-tabular mt-1 text-xs text-slate-600">
                            Shift Pay: {formatUgx(totalPaid)} · Kibaruwa Commission ({rate}%): -{' '}
                            {formatUgx(commAmt)} ·{' '}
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

            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  My Shift Applications ({employeeApplications.length})
                </h3>
              </div>
              {employeeApplications.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  You have not applied to any shifts yet. Browse open shifts below to apply.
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
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenProfilePage({
                                uid: app.employerUid,
                                role: 'employer',
                                name: app.employerName,
                              })
                            }
                            className="text-xs font-semibold text-slate-700 underline underline-offset-2 cursor-pointer"
                          >
                            Employer Profile & Reviews
                          </button>
                          <span className="text-xs font-semibold capitalize text-emerald-800">
                            {app.status}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
