import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Coins,
  Eye,
  LayoutDashboard,
  Lock,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ADMIN_BOOTSTRAP_EMAIL } from '../firebase';
import {
  AdminNotification,
  BookingRecord,
  CommissionRecord,
  DailyShift,
  JobPayment,
  MobileMoneyTransaction,
  PremiumTransaction,
  ProfileReview,
  ShiftApplicationRecord,
  UserProfile,
} from '../types/kibaruwa';
import { ThemeToggle } from './ThemeToggle';

type AdminNavSection = 'dashboard' | 'users' | 'shifts' | 'payments' | 'settings';

function getSafeScreenshotSrc(url?: string): string | null {
  if (!url) return null;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return url;
  if (url.startsWith('https://')) return url;
  return null;
}

interface AdminPortalProps {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  commissionPercent: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  authError: string | null;
  authSubmitting: boolean;
  shifts: DailyShift[];
  applications: ShiftApplicationRecord[];
  bookings: BookingRecord[];
  commissions: CommissionRecord[];
  premiumTxs: PremiumTransaction[];
  transactions: MobileMoneyTransaction[];
  jobPayments: JobPayment[];
  notifications: AdminNotification[];
  users: UserProfile[];
  reviews: ProfileReview[];
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onExitAdminPortal: () => void;
  onEditAdminBio: () => void;
  onMarkNotificationRead: (notifId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onCloseShift: (shiftId: string) => Promise<void>;
  onDeleteShift: (shiftId: string) => Promise<void>;
  onChangeUserRole: (uid: string, role: 'employee' | 'employer') => Promise<void>;
  onToggleSuspendUser: (user: UserProfile) => Promise<void>;
  onDeleteUser: (user: UserProfile) => Promise<void>;
  onUpdateCommissionPercent: (newRate: number) => Promise<void>;
  onApproveTransaction: (tx: MobileMoneyTransaction) => Promise<void>;
  onRejectTransaction: (tx: MobileMoneyTransaction) => Promise<void>;
  onApproveJobPayment: (jp: JobPayment) => Promise<void>;
  onRejectJobPayment: (jp: JobPayment) => Promise<void>;
  onPayWorkerEscrow: (jp: JobPayment, payoutMomoRef?: string) => Promise<void>;
  onOpenReceipt: (booking: BookingRecord) => void;
  feedbackBanner?: string | null;
  onDismissFeedback?: () => void;
}

function formatUgx(val: number): string {
  return `UGX ${Math.round(val).toLocaleString('en-US')}`;
}

function formatShortDate(ms?: number, fallback = '—'): string {
  if (!ms) return fallback;
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(ms?: number): string {
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getShiftStatusLabel(shift: DailyShift): 'Open' | 'Filled' | 'Completed' {
  if (shift.status === 'closed') return 'Completed';
  if (shift.status === 'filled' || shift.slotsOpen <= 0) return 'Filled';
  return 'Open';
}

export function AdminPortal({
  firebaseUser,
  userProfile,
  isAdmin,
  commissionPercent,
  theme,
  onToggleTheme,
  authError,
  authSubmitting,
  shifts,
  applications,
  bookings,
  commissions,
  transactions,
  jobPayments,
  users,
  onGoogleSignIn,
  onSignOut,
  onExitAdminPortal,
  onDeleteShift,
  onChangeUserRole,
  onToggleSuspendUser,
  onDeleteUser,
  onUpdateCommissionPercent,
  onApproveTransaction,
  onRejectTransaction,
  onApproveJobPayment,
  onRejectJobPayment,
  onPayWorkerEscrow,
  onOpenReceipt,
  feedbackBanner,
  onDismissFeedback,
}: AdminPortalProps) {
  const [section, setSection] = useState<AdminNavSection>('dashboard');
  const [commissionInput, setCommissionInput] = useState(String(commissionPercent));
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'employer' | 'employee'>('all');
  const [viewingUser, setViewingUser] = useState<UserProfile | null>(null);
  const [viewingShiftForApplicants, setViewingShiftForApplicants] = useState<DailyShift | null>(null);
  const [viewingScreenshotTx, setViewingScreenshotTx] = useState<MobileMoneyTransaction | null>(null);
  const [viewingJobPaymentProof, setViewingJobPaymentProof] = useState<JobPayment | null>(null);
  const [payoutMomoRefs, setPayoutMomoRefs] = useState<Record<string, string>>({});

  const [confirmDeleteShiftId, setConfirmDeleteShiftId] = useState<string | null>(null);
  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    setCommissionInput(String(commissionPercent));
  }, [commissionPercent]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingUser(null);
        setViewingShiftForApplicants(null);
        setViewingScreenshotTx(null);
        setViewingJobPaymentProof(null);
      }
    };
    if (viewingUser || viewingShiftForApplicants || viewingScreenshotTx || viewingJobPaymentProof) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingUser, viewingShiftForApplicants, viewingScreenshotTx, viewingJobPaymentProof]);

  const pendingTransactions = useMemo(
    () => transactions.filter((tx) => tx.status === 'pending'),
    [transactions]
  );

  const pendingEscrowApprovals = useMemo(
    () => jobPayments.filter((jp) => jp.status === 'pending_admin_approval'),
    [jobPayments]
  );

  const readyWorkerPayouts = useMemo(
    () => jobPayments.filter((jp) => jp.status === 'employer_confirmed'),
    [jobPayments]
  );

  const bookingById = useMemo(() => {
    const map = new Map<string, BookingRecord>();
    for (const b of bookings) {
      map.set(b.id, b);
    }
    return map;
  }, [bookings]);

  const userByUid = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    return map;
  }, [users]);

  const nonAdminUsers = useMemo(
    () => users.filter((u) => u.role !== 'admin' && u.email !== ADMIN_BOOTSTRAP_EMAIL),
    [users]
  );

  const totalEmployers = useMemo(
    () => nonAdminUsers.filter((u) => u.role === 'employer').length,
    [nonAdminUsers]
  );
  const totalEmployees = useMemo(
    () => nonAdminUsers.filter((u) => u.role === 'employee').length,
    [nonAdminUsers]
  );
  const totalShiftsPosted = shifts.length;
  const totalHires = bookings.length;

  const totalCommissionEarnedUgx = useMemo(
    () => commissions.reduce((sum, c) => sum + c.commissionUgx, 0),
    [commissions]
  );
  const totalPaidToEmployeesUgx = useMemo(
    () => commissions.reduce((sum, c) => sum + c.wageUgx, 0),
    [commissions]
  );

  const totalCommissionThisMonthUgx = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    return commissions.reduce((sum, c) => {
      if (!c.createdAtMs) return sum + c.commissionUgx;
      const d = new Date(c.createdAtMs);
      if (d.getMonth() === curMonth && d.getFullYear() === curYear) {
        return sum + c.commissionUgx;
      }
      return sum;
    }, 0);
  }, [commissions]);

  const recentActivity = useMemo(() => {
    type ActivityItem = {
      id: string;
      kind: 'Hire' | 'Signup';
      title: string;
      subtitle: string;
      amountUgx?: number;
      timestampMs: number;
    };

    const items: ActivityItem[] = [];

    for (const b of bookings) {
      items.push({
        id: `hire_${b.id}`,
        kind: 'Hire',
        title: `${b.employerName} hired ${b.employeeName}`,
        subtitle: `${b.shiftTitle} · ${b.location}`,
        amountUgx: b.totalEmployerPayUgx,
        timestampMs: b.hiredAtMs ?? b.createdAtMs ?? 0,
      });
    }

    for (const u of nonAdminUsers) {
      items.push({
        id: `signup_${u.uid}`,
        kind: 'Signup',
        title: `${u.fullName} signed up as ${u.role === 'employer' ? 'Employer' : 'Employee'}`,
        subtitle: `${u.email} · ${u.location}`,
        timestampMs: u.createdAtMs ?? 0,
      });
    }

    items.sort((a, b) => b.timestampMs - a.timestampMs);
    return items.slice(0, 10);
  }, [bookings, nonAdminUsers]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.companyName ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const paymentRows = useMemo(() => {
    const commByBookingId = new Map<string, CommissionRecord>();
    for (const c of commissions) {
      commByBookingId.set(c.bookingId, c);
    }

    const rows = bookings.map((b) => {
      const comm = commByBookingId.get(b.id);
      const rateUsed =
        comm?.commissionPercent ??
        b.commissionPercent ??
        (b.totalEmployerPayUgx > 0
          ? Math.round((b.commissionUgx / b.totalEmployerPayUgx) * 100)
          : 10);
      const shiftPayUgx = comm?.grossPayUgx ?? b.totalEmployerPayUgx;
      const commissionEarnedUgx = comm?.commissionUgx ?? b.commissionUgx;
      const employeeReceivedUgx =
        comm?.wageUgx ?? b.workerPayUgx ?? Math.max(0, b.totalEmployerPayUgx - b.commissionUgx);
      const hireDateMs = b.paidAtMs ?? comm?.createdAtMs ?? b.hiredAtMs ?? b.createdAtMs;

      return {
        id: b.id,
        booking: b,
        hireDateMs,
        employerName: b.employerName,
        employeeName: b.employeeName,
        shiftPayUgx,
        rateUsed,
        commissionEarnedUgx,
        employeeReceivedUgx,
        settled: Boolean(comm || b.status === 'paid'),
      };
    });

    const bookingIds = new Set(bookings.map((b) => b.id));
    for (const c of commissions) {
      if (!bookingIds.has(c.bookingId)) {
        const total = c.grossPayUgx ?? c.wageUgx + c.commissionUgx;
        const rateUsed =
          c.commissionPercent ?? (total > 0 ? Math.round((c.commissionUgx / total) * 100) : 10);
        rows.push({
          id: c.id,
          booking: undefined as unknown as BookingRecord,
          hireDateMs: c.createdAtMs,
          employerName: c.employerName,
          employeeName: c.employeeName,
          shiftPayUgx: total,
          rateUsed,
          commissionEarnedUgx: c.commissionUgx,
          employeeReceivedUgx: c.wageUgx,
          settled: true,
        });
      }
    }

    rows.sort((a, b) => (b.hireDateMs ?? 0) - (a.hireDateMs ?? 0));
    return rows;
  }, [bookings, commissions]);

  // Owner-only authentication screen when signed out or non-admin
  if (!firebaseUser || !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F1E17] p-6 text-white">
        <div className="w-full max-w-md rounded-xl border border-emerald-900 bg-[#14271E] p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tracking-wide text-emerald-300">
              KIBARUWA DAILY · ADMIN PORTAL
            </p>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="dark-surface" />
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold text-white">
            {firebaseUser ? 'Access Restricted' : 'Owner Admin Sign In'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Admin access is restricted to the owner only. Sign in with the owner email (
            {ADMIN_BOOTSTRAP_EMAIL}) to continue.
          </p>

          {authError && (
            <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
              {authError}
            </p>
          )}

          <div className="mt-6 space-y-3">
            {!firebaseUser ? (
              <button
                type="button"
                disabled={authSubmitting}
                onClick={onGoogleSignIn}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{authSubmitting ? 'Signing In...' : 'Sign In with Owner Google Account'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitAdminPortal}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-emerald-900/50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Public Website</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminNavSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'shifts', label: 'Shifts', icon: Briefcase },
    { id: 'payments', label: 'Payments', icon: Coins },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleCommissionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(commissionInput);
    if (!Number.isFinite(num) || num < 0 || num > 50) {
      setSettingsMessage('Commission percentage must be between 0% and 50%.');
      return;
    }
    const cleanRate = Math.round(num * 100) / 100;
    setSettingsMessage(null);
    setSavingSettings(true);
    await onUpdateCommissionPercent(cleanRate);
    setSavingSettings(false);
    setSettingsMessage(
      `Commission updated to ${cleanRate}%. This applies to all NEW hires only; existing hires keep their original rate.`
    );
  };

  const shiftApplicants = viewingShiftForApplicants
    ? applications.filter((a) => a.shiftId === viewingShiftForApplicants.id)
    : [];

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-[#111827]">
      {/* Dark Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#0F1E17] text-white lg:flex">
        <div>
          <div className="border-b border-emerald-900/60 px-6 py-5">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              KIBARUWA DAILY
            </p>
            <p className="mt-0.5 text-xs text-emerald-300">Owner Admin Portal</p>
          </div>

          <nav aria-label="Admin navigation" className="space-y-1 px-3 py-5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-300 hover:bg-emerald-950/80 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-emerald-900/60 p-4">
          <div className="px-2 pb-2">
            <p className="text-[11px] font-medium text-emerald-300/80">Signed in as Owner</p>
            <p className="truncate text-xs text-slate-200">{firebaseUser.email}</p>
          </div>
          <button
            type="button"
            onClick={onExitAdminPortal}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-emerald-900/50 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Public Website</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              Admin Portal /{' '}
              <span className="font-medium text-slate-900">
                {navItems.find((i) => i.id === section)?.label}
              </span>
            </p>
            <h1 className="font-display truncate text-lg font-bold text-slate-900 sm:text-xl">
              {section === 'dashboard' && 'Admin Dashboard'}
              {section === 'users' && 'Manage Users'}
              {section === 'shifts' && 'Manage Shifts'}
              {section === 'payments' && 'Payments & Commission'}
              {section === 'settings' && 'Admin Settings'}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden font-mono-tabular text-xs font-semibold text-emerald-800 sm:inline">
              Live Commission: {commissionPercent}%
            </span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onExitAdminPortal}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 sm:py-2"
            >
              Public Site
            </button>
          </div>
        </header>

        {/* Mobile & Tablet Nav Bar (fits cleanly without horizontal scrollbar) */}
        <nav
          aria-label="Admin sections"
          className="grid grid-cols-5 gap-1 border-b border-slate-200 bg-[#0F1E17] px-2 py-2 lg:hidden"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`rounded-md px-1 py-2 text-center text-[11px] font-semibold transition-colors cursor-pointer sm:px-2 sm:text-xs ${
                section === item.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-emerald-950/80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
          {feedbackBanner && onDismissFeedback && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm text-emerald-950">
              <span className="font-medium">{feedbackBanner}</span>
              <button
                type="button"
                onClick={onDismissFeedback}
                className="text-xs font-semibold text-emerald-800 underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* 1. ADMIN DASHBOARD (HOME) */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* Primary KPI Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {/* Most Important Metric Highlight */}
                <div className="rounded-xl border border-emerald-900 bg-[#0F1E17] p-5 text-white sm:col-span-2 xl:col-span-1">
                  <p className="text-xs font-semibold text-emerald-300">
                    Total Commission Earned (UGX)
                  </p>
                  <p className="font-mono-tabular mt-2 text-3xl font-bold text-white">
                    {formatUgx(totalCommissionEarnedUgx)}
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-200/80">
                    {commissions.length} settled payouts · Current rate {commissionPercent}%
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Paid to Employees</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
                    {formatUgx(totalPaidToEmployeesUgx)}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Net employee wages disbursed
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Hires</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
                    {totalHires}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Confirmed worker bookings
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Employers</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
                    {totalEmployers}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">Registered employer accounts</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Employees</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
                    {totalEmployees}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">Registered worker accounts</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Shifts Posted</p>
                  <p className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
                    {totalShiftsPosted}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {shifts.filter((s) => getShiftStatusLabel(s) === 'Open').length} open shifts
                  </p>
                </div>
              </div>

              {/* Escrow Queue 1: Pending Employer Escrow Payments */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Pending Job Escrow Approvals ({pendingEscrowApprovals.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Confirm employer paid FULL amount to MTN 0776964533 or Airtel 0748308731
                      (Nankya Hasifah). Approving sets status to &ldquo;payment_held&rdquo; (do
                      not pay worker yet).
                    </p>
                  </div>
                  <Lock className="h-4 w-4 text-emerald-700 shrink-0" />
                </div>

                {pendingEscrowApprovals.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No employer escrow payments awaiting Admin approval right now.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {pendingEscrowApprovals.map((jp) => {
                      const safeImg = getSafeScreenshotSrc(jp.screenshot_url);
                      const employerLabel =
                        jp.employer_name || userByUid.get(jp.employer_id)?.fullName || jp.employer_id;
                      const workerLabel =
                        jp.worker_name || userByUid.get(jp.worker_id)?.fullName || jp.worker_id;
                      return (
                        <li key={jp.id} className="p-4 sm:p-5">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            <div className="flex items-start gap-3.5 min-w-0">
                              {safeImg && (
                                <button
                                  type="button"
                                  onClick={() => setViewingJobPaymentProof(jp)}
                                  className="shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-[#F8F9FA] hover:border-emerald-700 cursor-pointer"
                                  aria-label={`View escrow screenshot from ${employerLabel}`}
                                >
                                  <img
                                    src={safeImg}
                                    alt={`Escrow proof from ${employerLabel}`}
                                    className="h-16 w-16 object-cover"
                                  />
                                </button>
                              )}
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm font-bold text-slate-900 break-words">
                                  {jp.job_title || jp.job_id}
                                </p>
                                <p className="text-xs text-slate-600">
                                  Employer: <strong className="text-slate-900">{employerLabel}</strong>{' '}
                                  · Worker: <strong className="text-slate-900">{workerLabel}</strong>
                                </p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                                  <span>
                                    Full Escrow:{' '}
                                    <strong className="font-mono-tabular text-emerald-800">
                                      {formatUgx(jp.total_amount)}
                                    </strong>
                                  </span>
                                  <span>
                                    Network:{' '}
                                    <strong className="text-slate-900">
                                      {jp.payment_method === 'MTN' ? 'MTN MoMo' : 'Airtel Money'}
                                    </strong>
                                  </span>
                                  <span>
                                    Payer Phone:{' '}
                                    <strong className="font-mono-tabular text-slate-900">
                                      {jp.payer_phone}
                                    </strong>
                                  </span>
                                  <span>
                                    MoMo ID:{' '}
                                    <strong className="font-mono-tabular text-slate-900">
                                      {jp.employer_momo_id}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setViewingJobPaymentProof(jp)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Screenshot
                              </button>
                              <button
                                type="button"
                                disabled={
                                  busyKey === `jp_approve_${jp.id}` ||
                                  busyKey === `jp_reject_${jp.id}`
                                }
                                onClick={async () => {
                                  setBusyKey(`jp_approve_${jp.id}`);
                                  await onApproveJobPayment(jp);
                                  setBusyKey(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {busyKey === `jp_approve_${jp.id}`
                                  ? 'Holding Payment...'
                                  : 'Approve & Hold Payment'}
                              </button>
                              <button
                                type="button"
                                disabled={
                                  busyKey === `jp_approve_${jp.id}` ||
                                  busyKey === `jp_reject_${jp.id}`
                                }
                                onClick={async () => {
                                  setBusyKey(`jp_reject_${jp.id}`);
                                  await onRejectJobPayment(jp);
                                  setBusyKey(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Escrow Queue 2: Ready Worker Payouts (after Employer clicked Confirm Job Done) */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Worker Escrow Payouts Ready ({readyWorkerPayouts.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Employer confirmed Job Done. Send the 90% worker share to their Mobile Money
                      number, then mark as &ldquo;paid_to_worker&rdquo;.
                    </p>
                  </div>
                  <Coins className="h-4 w-4 text-emerald-700 shrink-0" />
                </div>

                {readyWorkerPayouts.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No confirmed worker payouts waiting right now. Workers appear here only after
                    escrow is held, the worker marks &ldquo;Job Done&rdquo;, and the employer clicks
                    &ldquo;Confirm Job Done&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {readyWorkerPayouts.map((jp) => {
                      const workerLabel =
                        jp.worker_name || userByUid.get(jp.worker_id)?.fullName || jp.worker_id;
                      const workerPhone =
                        jp.worker_phone ||
                        userByUid.get(jp.worker_id)?.phoneNumber ||
                        'Check worker profile';
                      return (
                        <li key={jp.id} className="p-4 sm:p-5">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            <div className="space-y-1 min-w-0">
                              <p className="text-sm font-bold text-slate-900 break-words">
                                Pay {workerLabel} — {jp.job_title || jp.job_id}
                              </p>
                              <p className="text-xs text-slate-700">
                                Send Mobile Money to Worker Phone:{' '}
                                <strong className="font-mono-tabular text-slate-900">
                                  {workerPhone}
                                </strong>
                              </p>
                              <div className="font-mono-tabular flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                                <span className="text-slate-600">
                                  Total Held: {formatUgx(jp.total_amount)}
                                </span>
                                <span className="font-semibold text-amber-800">
                                  Kibaruwa Commission ({jp.commission_percent}%):{' '}
                                  {formatUgx(jp.commission_amount)}
                                </span>
                                <span className="font-bold text-emerald-800">
                                  Send Worker ({100 - jp.commission_percent}%):{' '}
                                  {formatUgx(jp.worker_amount)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <input
                                type="text"
                                value={payoutMomoRefs[jp.id] ?? ''}
                                onChange={(e) =>
                                  setPayoutMomoRefs((prev) => ({
                                    ...prev,
                                    [jp.id]: e.target.value,
                                  }))
                                }
                                placeholder="MoMo Payout Ref (optional)"
                                className="font-mono-tabular h-9 w-44 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `jp_pay_${jp.id}`}
                                onClick={async () => {
                                  setBusyKey(`jp_pay_${jp.id}`);
                                  await onPayWorkerEscrow(jp, payoutMomoRefs[jp.id]);
                                  setBusyKey(null);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {busyKey === `jp_pay_${jp.id}`
                                  ? 'Marking Paid...'
                                  : `Mark Paid to Worker (${formatUgx(jp.worker_amount)})`}
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Pending Mobile Money Premium Approvals */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Pending Premium Approvals ({pendingTransactions.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Verify the Mobile Money message on your phone before approving Premium
                      activation.
                    </p>
                  </div>
                  <Smartphone className="h-4 w-4 text-amber-700 shrink-0" />
                </div>

                {pendingTransactions.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No pending Mobile Money upgrade requests right now.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {pendingTransactions.map((tx) => {
                      const matchedUser = userByUid.get(tx.user_id);
                      const displayName = tx.user_name || matchedUser?.fullName || tx.user_id;
                      const safeImg = getSafeScreenshotSrc(tx.screenshot_url);
                      return (
                        <li key={tx.id} className="p-4 sm:p-5">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            <div className="flex items-start gap-3.5 min-w-0">
                              {safeImg && (
                                <button
                                  type="button"
                                  onClick={() => setViewingScreenshotTx(tx)}
                                  className="shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-[#F8F9FA] hover:border-emerald-700 cursor-pointer"
                                  aria-label={`View payment screenshot from ${displayName}`}
                                >
                                  <img
                                    src={safeImg}
                                    alt={`MoMo proof from ${displayName}`}
                                    className="h-16 w-16 object-cover"
                                  />
                                </button>
                              )}
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm font-bold text-slate-900 break-words">
                                  {displayName}
                                  {tx.user_role ? (
                                    <span className="ml-1.5 text-xs font-medium capitalize text-slate-500">
                                      ({tx.user_role})
                                    </span>
                                  ) : null}
                                </p>
                                <p className="text-xs font-medium text-emerald-800">{tx.plan}</p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                                  <span>
                                    Network:{' '}
                                    <strong className="text-slate-900">
                                      {tx.payment_method === 'MTN' ? 'MTN MoMo' : 'Airtel Money'}
                                    </strong>
                                  </span>
                                  <span>
                                    Phone:{' '}
                                    <strong className="font-mono-tabular text-slate-900">
                                      {tx.payer_phone}
                                    </strong>
                                  </span>
                                  <span>
                                    Amount:{' '}
                                    <strong className="font-mono-tabular text-slate-900">
                                      {formatUgx(tx.amount)}
                                    </strong>
                                  </span>
                                  <span>
                                    Transaction ID:{' '}
                                    <strong className="font-mono-tabular text-slate-900">
                                      {tx.momo_transaction_id}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setViewingScreenshotTx(tx)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View Screenshot
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `tx_approve_${tx.id}` || busyKey === `tx_reject_${tx.id}`}
                                onClick={async () => {
                                  setBusyKey(`tx_approve_${tx.id}`);
                                  await onApproveTransaction(tx);
                                  setBusyKey(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {busyKey === `tx_approve_${tx.id}` ? 'Approving...' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `tx_approve_${tx.id}` || busyKey === `tx_reject_${tx.id}`}
                                onClick={async () => {
                                  setBusyKey(`tx_reject_${tx.id}`);
                                  await onRejectTransaction(tx);
                                  setBusyKey(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                {busyKey === `tx_reject_${tx.id}` ? 'Rejecting...' : 'Reject'}
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Recent Activity: Last 10 hires / signups */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Recent Activity
                  </h2>
                  <p className="text-xs text-slate-500">Last 10 hires and user signups</p>
                </div>

                {recentActivity.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No hires or signups recorded yet. Activity will appear here as users register
                    and employers hire workers.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentActivity.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-xs font-semibold text-emerald-800">{item.kind}</p>
                          <p className="text-sm font-medium text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-500">{item.subtitle}</p>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          {typeof item.amountUgx === 'number' && (
                            <p className="font-mono-tabular text-sm font-semibold text-slate-900">
                              {formatUgx(item.amountUgx)}
                            </p>
                          )}
                          <p className="font-mono-tabular text-xs text-slate-500">
                            {formatDateTime(item.timestampMs)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* 2. MANAGE USERS PAGE */}
          {section === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by name or email..."
                    aria-label="Search users by name or email"
                    className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="user-role-filter" className="text-xs font-semibold text-slate-600">
                    Filter by Role:
                  </label>
                  <select
                    id="user-role-filter"
                    value={userRoleFilter}
                    onChange={(e) =>
                      setUserRoleFilter(e.target.value as 'all' | 'employer' | 'employee')
                    }
                    className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Roles</option>
                    <option value="employer">Employer</option>
                    <option value="employee">Employee</option>
                  </select>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {filteredUsers.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    {users.length === 0
                      ? 'No registered users yet.'
                      : 'No users match your search or role filter.'}
                  </p>
                ) : (
                  <>
                    {/* Mobile & Tablet Card Grid */}
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                      {filteredUsers.map((u) => {
                        const isOwnerAccount =
                          u.role === 'admin' || u.email === ADMIN_BOOTSTRAP_EMAIL;
                        const isSuspended = u.status === 'suspended';
                        return (
                          <div
                            key={u.uid}
                            className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8F9FA] p-4"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 break-words">
                                    {u.fullName}
                                  </p>
                                  {u.companyName ? (
                                    <p className="text-xs text-slate-500 break-words">
                                      {u.companyName}
                                    </p>
                                  ) : null}
                                </div>
                                <span
                                  className={`shrink-0 text-xs font-semibold ${
                                    isSuspended ? 'text-red-700' : 'text-emerald-800'
                                  }`}
                                >
                                  {isSuspended ? 'Suspended' : 'Active'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 break-all">{u.email}</p>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
                                <span className="capitalize font-medium text-slate-800">
                                  {isOwnerAccount ? 'Owner Admin' : u.role}
                                </span>
                                <span className="font-mono-tabular">
                                  Joined {formatShortDate(u.createdAtMs)}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                              <button
                                type="button"
                                onClick={() => setViewingUser(u)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                View
                              </button>

                              {!isOwnerAccount && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyKey === `susp_${u.uid}`}
                                    onClick={async () => {
                                      setBusyKey(`susp_${u.uid}`);
                                      await onToggleSuspendUser(u);
                                      setBusyKey(null);
                                    }}
                                    className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                                      isSuspended
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                        : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                    }`}
                                  >
                                    {isSuspended ? 'Activate' : 'Suspend'}
                                  </button>

                                  {confirmDeleteUserUid === u.uid ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busyKey === `del_${u.uid}`}
                                        onClick={async () => {
                                          setBusyKey(`del_${u.uid}`);
                                          await onDeleteUser(u);
                                          setBusyKey(null);
                                          setConfirmDeleteUserUid(null);
                                        }}
                                        className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserUid(null)}
                                        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserUid(u.uid)}
                                      className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Delete User
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-5 py-3">Name</th>
                            <th className="px-5 py-3">Email</th>
                            <th className="px-5 py-3">Role</th>
                            <th className="px-5 py-3">Date Joined</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredUsers.map((u) => {
                            const isOwnerAccount =
                              u.role === 'admin' || u.email === ADMIN_BOOTSTRAP_EMAIL;
                            const isSuspended = u.status === 'suspended';
                            return (
                              <tr key={u.uid} className="hover:bg-slate-50">
                                <td className="px-5 py-3 font-medium text-slate-900">
                                  {u.fullName}
                                  {u.companyName ? (
                                    <span className="block text-xs font-normal text-slate-500">
                                      {u.companyName}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-5 py-3 text-slate-600 break-all">{u.email}</td>
                                <td className="px-5 py-3 capitalize text-slate-800">
                                  {isOwnerAccount ? 'Owner Admin' : u.role}
                                </td>
                                <td className="font-mono-tabular px-5 py-3 text-xs text-slate-600">
                                  {formatShortDate(u.createdAtMs)}
                                </td>
                                <td className="px-5 py-3 text-xs font-semibold">
                                  {isSuspended ? (
                                    <span className="text-red-700">Suspended</span>
                                  ) : (
                                    <span className="text-emerald-800">Active</span>
                                  )}
                                </td>
                                <td className="px-5 py-3 text-right">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setViewingUser(u)}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                                    >
                                      <Eye className="h-3 w-3" />
                                      View
                                    </button>

                                    {!isOwnerAccount && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busyKey === `susp_${u.uid}`}
                                          onClick={async () => {
                                            setBusyKey(`susp_${u.uid}`);
                                            await onToggleSuspendUser(u);
                                            setBusyKey(null);
                                          }}
                                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                                            isSuspended
                                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                          }`}
                                        >
                                          {isSuspended ? 'Activate' : 'Suspend'}
                                        </button>

                                        {confirmDeleteUserUid === u.uid ? (
                                          <div className="inline-flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              disabled={busyKey === `del_${u.uid}`}
                                              onClick={async () => {
                                                setBusyKey(`del_${u.uid}`);
                                                await onDeleteUser(u);
                                                setBusyKey(null);
                                                setConfirmDeleteUserUid(null);
                                              }}
                                              className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap cursor-pointer"
                                            >
                                              Confirm
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteUserUid(null)}
                                              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteUserUid(u.uid)}
                                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                            Delete User
                                          </button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 3. MANAGE SHIFTS PAGE */}
          {section === 'shifts' && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  All Posted Shifts ({shifts.length})
                </h2>
              </div>

              {shifts.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No shifts have been posted by employers yet.
                </p>
              ) : (
                <>
                  {/* Mobile & Tablet Card Grid */}
                  <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                    {shifts.map((s) => {
                      const statusLabel = getShiftStatusLabel(s);
                      const applicantCount = applications.filter((a) => a.shiftId === s.id).length;
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8F9FA] p-4"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900 break-words">
                                {s.title}
                              </p>
                              <span
                                className={`shrink-0 text-xs font-semibold ${
                                  statusLabel === 'Open'
                                    ? 'text-emerald-800'
                                    : statusLabel === 'Filled'
                                    ? 'text-amber-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700">
                              {s.employer} · {s.location}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                              <span className="font-mono-tabular font-semibold text-slate-900">
                                {formatUgx(s.dailyPayUgx)}
                              </span>
                              <span className="font-mono-tabular text-slate-600">
                                {formatShortDate(s.createdAtMs, s.shiftDate)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                            <button
                              type="button"
                              onClick={() => setViewingShiftForApplicants(s)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              View Applicants ({applicantCount})
                            </button>

                            {confirmDeleteShiftId === s.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteShift(s.id);
                                    setConfirmDeleteShiftId(null);
                                  }}
                                  className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteShiftId(null)}
                                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteShiftId(s.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete Shift
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden lg:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-5 py-3">Shift Title</th>
                          <th className="px-5 py-3">Employer Name</th>
                          <th className="px-5 py-3">Location</th>
                          <th className="px-5 py-3 text-right">Pay</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {shifts.map((s) => {
                          const statusLabel = getShiftStatusLabel(s);
                          const applicantCount = applications.filter((a) => a.shiftId === s.id).length;
                          return (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="px-5 py-3 font-medium text-slate-900">{s.title}</td>
                              <td className="px-5 py-3 text-slate-700">{s.employer}</td>
                              <td className="px-5 py-3 text-slate-600">{s.location}</td>
                              <td className="font-mono-tabular px-5 py-3 text-right font-medium text-slate-900">
                                {formatUgx(s.dailyPayUgx)}
                              </td>
                              <td className="px-5 py-3 text-xs font-semibold">
                                <span
                                  className={
                                    statusLabel === 'Open'
                                      ? 'text-emerald-800'
                                      : statusLabel === 'Filled'
                                      ? 'text-amber-700'
                                      : 'text-slate-600'
                                  }
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="font-mono-tabular px-5 py-3 text-xs text-slate-600">
                                {formatShortDate(s.createdAtMs, s.shiftDate)}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setViewingShiftForApplicants(s)}
                                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                                  >
                                    View Applicants ({applicantCount})
                                  </button>

                                  {confirmDeleteShiftId === s.id ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await onDeleteShift(s.id);
                                          setConfirmDeleteShiftId(null);
                                        }}
                                        className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteShiftId(null)}
                                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteShiftId(s.id)}
                                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Delete Shift
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 4. PAYMENTS & COMMISSION PAGE */}
          {section === 'payments' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-emerald-900 bg-[#0F1E17] p-6 text-white">
                  <p className="text-xs font-semibold text-emerald-300">
                    Total Commission Earned This Month
                  </p>
                  <p className="font-mono-tabular mt-2 text-3xl font-bold text-white">
                    {formatUgx(totalCommissionThisMonthUgx)}
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-200/80">
                    All-time commission earned: {formatUgx(totalCommissionEarnedUgx)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Commission Setting
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Applies to all NEW hires only — previous hires keep the commission % they were
                    booked with.
                  </p>
                  <form onSubmit={handleCommissionSubmit} className="mt-4 flex flex-wrap items-end gap-3">
                    <div>
                      <label
                        htmlFor="payments-commission-input"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Commission %
                      </label>
                      <input
                        id="payments-commission-input"
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        value={commissionInput}
                        onChange={(e) => setCommissionInput(e.target.value)}
                        className="font-mono-tabular mt-1 h-10 w-32 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="h-10 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {savingSettings ? 'Saving...' : 'Update Commission %'}
                    </button>
                  </form>
                  {settingsMessage && (
                    <p className="mt-3 text-xs font-medium text-emerald-800">{settingsMessage}</p>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Hires, Payouts & Commission Breakdown ({paymentRows.length})
                  </h2>
                </div>

                {paymentRows.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No hires or commission payouts recorded yet.
                  </p>
                ) : (
                  <>
                    {/* Mobile & Tablet Card Grid */}
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                      {paymentRows.map((row) => (
                        <div
                          key={row.id}
                          onClick={() => row.booking && onOpenReceipt(row.booking)}
                          className={`rounded-lg border border-slate-200 bg-[#F8F9FA] p-4 space-y-2.5 ${
                            row.booking ? 'cursor-pointer hover:border-emerald-700' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 break-words">
                                {row.employerName}
                              </p>
                              <p className="text-xs text-slate-600 break-words">
                                Employee: {row.employeeName}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono-tabular text-xs text-slate-700">
                                {formatShortDate(row.hireDateMs)}
                              </p>
                              <p className="text-[11px] font-medium text-slate-500">
                                {row.settled ? 'Settled' : 'Pending payout'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5 text-xs">
                            <div>
                              <span className="text-slate-500">Shift Pay</span>
                              <p className="font-mono-tabular font-medium text-slate-900">
                                {formatUgx(row.shiftPayUgx)}
                              </p>
                            </div>
                            <div>
                              <span className="text-slate-500">Commission % Used</span>
                              <p className="font-mono-tabular font-semibold text-slate-700">
                                {row.rateUsed}%
                              </p>
                            </div>
                            <div>
                              <span className="text-slate-500">Commission Earned</span>
                              <p className="font-mono-tabular font-semibold text-emerald-800">
                                {formatUgx(row.commissionEarnedUgx)}
                              </p>
                            </div>
                            <div>
                              <span className="text-slate-500">Employee Received</span>
                              <p className="font-mono-tabular font-semibold text-slate-900">
                                {formatUgx(row.employeeReceivedUgx)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-5 py-3">Hire Date</th>
                            <th className="px-5 py-3">Employer</th>
                            <th className="px-5 py-3">Employee</th>
                            <th className="px-5 py-3 text-right">Shift Pay</th>
                            <th className="px-5 py-3 text-right">Commission % Used</th>
                            <th className="px-5 py-3 text-right">Commission Earned</th>
                            <th className="px-5 py-3 text-right">Employee Received</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {paymentRows.map((row) => (
                            <tr
                              key={row.id}
                              className="hover:bg-slate-50"
                              onClick={() => row.booking && onOpenReceipt(row.booking)}
                            >
                              <td className="font-mono-tabular px-5 py-3 text-xs text-slate-700">
                                {formatShortDate(row.hireDateMs)}
                                <span className="block text-[11px] font-sans text-slate-500">
                                  {row.settled ? 'Settled' : 'Pending payout'}
                                </span>
                              </td>
                              <td className="px-5 py-3 font-medium text-slate-900">
                                {row.employerName}
                              </td>
                              <td className="px-5 py-3 text-slate-700">{row.employeeName}</td>
                              <td className="font-mono-tabular px-5 py-3 text-right text-slate-900">
                                {formatUgx(row.shiftPayUgx)}
                              </td>
                              <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-slate-700">
                                {row.rateUsed}%
                              </td>
                              <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-emerald-800">
                                {formatUgx(row.commissionEarnedUgx)}
                              </td>
                              <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-slate-900">
                                {formatUgx(row.employeeReceivedUgx)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* Mobile Money Premium Transactions Ledger */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Premium Mobile Money Transactions ({transactions.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    MTN MoMo (0776964533) & Airtel Money (0748308731) — Nankya Hasifah
                  </p>
                </div>

                {transactions.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No Mobile Money Premium submissions yet.
                  </p>
                ) : (
                  <>
                    {/* Mobile & Tablet Card Grid */}
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                      {transactions.map((tx) => {
                        const matchedUser = userByUid.get(tx.user_id);
                        const displayName = tx.user_name || matchedUser?.fullName || tx.user_id;
                        return (
                          <div
                            key={tx.id}
                            className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8F9FA] p-4"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 break-words">
                                    {displayName}
                                  </p>
                                  <p className="text-xs text-slate-600">{tx.plan}</p>
                                </div>
                                <span
                                  className={`shrink-0 text-xs font-semibold capitalize ${
                                    tx.status === 'approved'
                                      ? 'text-emerald-800'
                                      : tx.status === 'rejected'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                                <div>
                                  <span className="text-slate-500">Network & Phone</span>
                                  <p className="font-mono-tabular font-medium text-slate-900">
                                    {tx.payment_method} · {tx.payer_phone}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-500">Amount</span>
                                  <p className="font-mono-tabular font-semibold text-slate-900">
                                    {formatUgx(tx.amount)}
                                  </p>
                                </div>
                                <div className="col-span-2">
                                  <span className="text-slate-500">Transaction ID</span>
                                  <p className="font-mono-tabular font-medium text-slate-900 break-all">
                                    {tx.momo_transaction_id}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                              <button
                                type="button"
                                onClick={() => setViewingScreenshotTx(tx)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                Proof
                              </button>
                              {tx.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyKey === `tx_approve_${tx.id}`}
                                    onClick={async () => {
                                      setBusyKey(`tx_approve_${tx.id}`);
                                      await onApproveTransaction(tx);
                                      setBusyKey(null);
                                    }}
                                    className="rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `tx_reject_${tx.id}`}
                                    onClick={async () => {
                                      setBusyKey(`tx_reject_${tx.id}`);
                                      await onRejectTransaction(tx);
                                      setBusyKey(null);
                                    }}
                                    className="rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-5 py-3">Date</th>
                            <th className="px-5 py-3">User</th>
                            <th className="px-5 py-3">Plan</th>
                            <th className="px-5 py-3">Network & Phone</th>
                            <th className="px-5 py-3">Transaction ID</th>
                            <th className="px-5 py-3 text-right">Amount</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transactions.map((tx) => {
                            const matchedUser = userByUid.get(tx.user_id);
                            const displayName = tx.user_name || matchedUser?.fullName || tx.user_id;
                            return (
                              <tr key={tx.id} className="hover:bg-slate-50">
                                <td className="font-mono-tabular px-5 py-3 text-xs text-slate-600">
                                  {formatShortDate(tx.created_at_ms)}
                                </td>
                                <td className="px-5 py-3 font-medium text-slate-900">
                                  {displayName}
                                </td>
                                <td className="px-5 py-3 text-xs text-slate-700">{tx.plan}</td>
                                <td className="px-5 py-3 text-xs text-slate-700">
                                  <span className="font-semibold">{tx.payment_method}</span>
                                  <span className="font-mono-tabular block text-slate-500">
                                    {tx.payer_phone}
                                  </span>
                                </td>
                                <td className="font-mono-tabular px-5 py-3 text-xs text-slate-700">
                                  {tx.momo_transaction_id}
                                </td>
                                <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-slate-900">
                                  {formatUgx(tx.amount)}
                                </td>
                                <td className="px-5 py-3 text-xs font-semibold capitalize">
                                  <span
                                    className={
                                      tx.status === 'approved'
                                        ? 'text-emerald-800'
                                        : tx.status === 'rejected'
                                        ? 'text-red-700'
                                        : 'text-amber-700'
                                    }
                                  >
                                    {tx.status}
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setViewingScreenshotTx(tx)}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                                    >
                                      <Eye className="h-3 w-3" />
                                      Proof
                                    </button>
                                    {tx.status === 'pending' && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busyKey === `tx_approve_${tx.id}`}
                                          onClick={async () => {
                                            setBusyKey(`tx_approve_${tx.id}`);
                                            await onApproveTransaction(tx);
                                            setBusyKey(null);
                                          }}
                                          className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                                        >
                                          Approve
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyKey === `tx_reject_${tx.id}`}
                                          onClick={async () => {
                                            setBusyKey(`tx_reject_${tx.id}`);
                                            await onRejectTransaction(tx);
                                            setBusyKey(null);
                                          }}
                                          className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                                        >
                                          Reject
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* Escrow + Commission Job Payments Ledger (job_payments) */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Job Escrow & Worker Payouts Ledger ({jobPayments.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Full escrow lifecycle: pending_admin_approval → payment_held → worker_marked_done
                    → employer_confirmed → paid_to_worker
                  </p>
                </div>

                {jobPayments.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No job escrow payments submitted yet.
                  </p>
                ) : (
                  <>
                    {/* Mobile & Tablet Cards */}
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                      {jobPayments.map((jp) => {
                        const matchedBooking = bookingById.get(jp.booking_id);
                        return (
                          <div
                            key={jp.id}
                            className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-[#F8F9FA] p-4"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 break-words">
                                    {jp.job_title || jp.job_id}
                                  </p>
                                  <p className="text-xs text-slate-600">
                                    {jp.employer_name || jp.employer_id} →{' '}
                                    {jp.worker_name || jp.worker_id}
                                  </p>
                                </div>
                                <span className="font-mono-tabular shrink-0 text-[11px] font-semibold text-emerald-800">
                                  {jp.status}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                                <div>
                                  <span className="text-slate-500">Total Escrow</span>
                                  <p className="font-mono-tabular font-semibold text-slate-900">
                                    {formatUgx(jp.total_amount)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-500">
                                    Commission ({jp.commission_percent}%)
                                  </span>
                                  <p className="font-mono-tabular font-semibold text-amber-800">
                                    {jp.commission_amount > 0
                                      ? formatUgx(jp.commission_amount)
                                      : 'Pending confirm'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-500">Worker Pay</span>
                                  <p className="font-mono-tabular font-semibold text-emerald-800">
                                    {jp.worker_amount > 0
                                      ? formatUgx(jp.worker_amount)
                                      : 'Pending confirm'}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-500">Employer MoMo ID</span>
                                  <p className="font-mono-tabular text-slate-800 break-all">
                                    {jp.employer_momo_id}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                              <button
                                type="button"
                                onClick={() => setViewingJobPaymentProof(jp)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                Proof
                              </button>
                              {jp.status === 'pending_admin_approval' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyKey === `jp_approve_${jp.id}`}
                                    onClick={async () => {
                                      setBusyKey(`jp_approve_${jp.id}`);
                                      await onApproveJobPayment(jp);
                                      setBusyKey(null);
                                    }}
                                    className="rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                                  >
                                    Approve Hold
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `jp_reject_${jp.id}`}
                                    onClick={async () => {
                                      setBusyKey(`jp_reject_${jp.id}`);
                                      await onRejectJobPayment(jp);
                                      setBusyKey(null);
                                    }}
                                    className="rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {jp.status === 'employer_confirmed' && (
                                <button
                                  type="button"
                                  disabled={busyKey === `jp_pay_${jp.id}`}
                                  onClick={async () => {
                                    setBusyKey(`jp_pay_${jp.id}`);
                                    await onPayWorkerEscrow(jp, payoutMomoRefs[jp.id]);
                                    setBusyKey(null);
                                  }}
                                  className="rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                                >
                                  Pay Worker ({formatUgx(jp.worker_amount)})
                                </button>
                              )}
                              {matchedBooking && (jp.status === 'employer_confirmed' || jp.status === 'paid_to_worker') && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReceipt(matchedBooking)}
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  Receipt
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-3">Job & Parties</th>
                            <th className="px-4 py-3">Employer MoMo</th>
                            <th className="px-4 py-3 text-right">Total</th>
                            <th className="px-4 py-3 text-right">Commission</th>
                            <th className="px-4 py-3 text-right">Worker (90%)</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {jobPayments.map((jp) => {
                            const matchedBooking = bookingById.get(jp.booking_id);
                            return (
                              <tr key={jp.id} className="hover:bg-slate-50">
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-slate-900">
                                    {jp.job_title || jp.job_id}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {jp.employer_name || jp.employer_id} →{' '}
                                    {jp.worker_name || jp.worker_id}{' '}
                                    {jp.worker_phone ? `(${jp.worker_phone})` : ''}
                                  </p>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-700">
                                  <span className="font-semibold">{jp.payment_method}</span>
                                  <span className="font-mono-tabular block text-slate-500">
                                    {jp.employer_momo_id}
                                  </span>
                                </td>
                                <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-slate-900">
                                  {formatUgx(jp.total_amount)}
                                </td>
                                <td className="font-mono-tabular px-4 py-3 text-right text-amber-800">
                                  {jp.commission_amount > 0 ? formatUgx(jp.commission_amount) : '—'}
                                </td>
                                <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-emerald-800">
                                  {jp.worker_amount > 0 ? formatUgx(jp.worker_amount) : '—'}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="font-mono-tabular text-xs font-semibold text-slate-800">
                                    {jp.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setViewingJobPaymentProof(jp)}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                                    >
                                      <Eye className="h-3 w-3" />
                                      Proof
                                    </button>
                                    {jp.status === 'pending_admin_approval' && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busyKey === `jp_approve_${jp.id}`}
                                          onClick={async () => {
                                            setBusyKey(`jp_approve_${jp.id}`);
                                            await onApproveJobPayment(jp);
                                            setBusyKey(null);
                                          }}
                                          className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                                        >
                                          Approve Hold
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyKey === `jp_reject_${jp.id}`}
                                          onClick={async () => {
                                            setBusyKey(`jp_reject_${jp.id}`);
                                            await onRejectJobPayment(jp);
                                            setBusyKey(null);
                                          }}
                                          className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                                        >
                                          Reject
                                        </button>
                                      </>
                                    )}
                                    {jp.status === 'employer_confirmed' && (
                                      <button
                                        type="button"
                                        disabled={busyKey === `jp_pay_${jp.id}`}
                                        onClick={async () => {
                                          setBusyKey(`jp_pay_${jp.id}`);
                                          await onPayWorkerEscrow(jp, payoutMomoRefs[jp.id]);
                                          setBusyKey(null);
                                        }}
                                        className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                                      >
                                        Pay Worker
                                      </button>
                                    )}
                                    {matchedBooking &&
                                      (jp.status === 'employer_confirmed' ||
                                        jp.status === 'paid_to_worker') && (
                                        <button
                                          type="button"
                                          onClick={() => onOpenReceipt(matchedBooking)}
                                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                                        >
                                          Receipt
                                        </button>
                                      )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 5. ADMIN SETTINGS PAGE */}
          {section === 'settings' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Admin access is restricted to the owner only
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-700">
                      Owner Admin Email:{' '}
                      <strong className="font-mono-tabular text-slate-900">
                        {firebaseUser.email || ADMIN_BOOTSTRAP_EMAIL}
                      </strong>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      No other user can create, invite, or promote another Admin account. Any
                      non-owner account attempting to open this portal is automatically redirected
                      to their own Dashboard.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Commission % Setting
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Changes apply to all NEW hires only. Existing hires keep the commission rate that
                  was active when they were hired.
                </p>

                <form onSubmit={handleCommissionSubmit} className="mt-5 max-w-md space-y-4">
                  <div>
                    <label
                      htmlFor="settings-commission-input"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Commission %
                    </label>
                    <input
                      id="settings-commission-input"
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={commissionInput}
                      onChange={(e) => setCommissionInput(e.target.value)}
                      className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Current live rate:{' '}
                      <span className="font-mono-tabular font-semibold">{commissionPercent}%</span>{' '}
                      (allowed: 0% – 50%)
                    </p>
                  </div>

                  {settingsMessage && (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                      {settingsMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Commission %'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* VIEW USER DETAILS MODAL */}
      {viewingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setViewingUser(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-800">User Account Details</p>
                <h3 id="view-user-title" className="font-display mt-1 text-lg font-bold text-slate-900">
                  {viewingUser.fullName}
                </h3>
                <p className="text-xs text-slate-500">{viewingUser.email}</p>
              </div>
              <button
                type="button"
                aria-label="Close user details"
                onClick={() => setViewingUser(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-slate-500">Phone Number</dt>
                <dd className="font-mono-tabular mt-0.5 font-semibold text-slate-900">
                  {viewingUser.phoneNumber}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Location & Sex</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {viewingUser.location} · {viewingUser.sex}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Date Joined</dt>
                <dd className="font-mono-tabular mt-0.5 font-semibold text-slate-900">
                  {formatShortDate(viewingUser.createdAtMs)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Account Status</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {viewingUser.status === 'suspended' ? 'Suspended' : 'Active'}
                  {viewingUser.isPremium ? ' · Premium' : ''}
                </dd>
              </div>
              {viewingUser.companyName && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Company / Business Name</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {viewingUser.companyName}
                  </dd>
                </div>
              )}
              {viewingUser.skillsLine && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Skills / Trade</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {viewingUser.primaryTrade ? `${viewingUser.primaryTrade} · ` : ''}
                    {viewingUser.skillsLine}
                  </dd>
                </div>
              )}
            </dl>

            {viewingUser.role !== 'admin' && viewingUser.email !== ADMIN_BOOTSTRAP_EMAIL && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <label
                  htmlFor="modal-role-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Change Role (Owner Admin Only)
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <select
                    id="modal-role-select"
                    value={viewingUser.role === 'employer' ? 'employer' : 'employee'}
                    onChange={async (e) => {
                      const nextRole = e.target.value as 'employee' | 'employer';
                      await onChangeUserRole(viewingUser.uid, nextRole);
                      setViewingUser({ ...viewingUser, role: nextRole });
                    }}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 cursor-pointer"
                  >
                    <option value="employee">Employee</option>
                    <option value="employer">Employer</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await onToggleSuspendUser(viewingUser);
                      setViewingUser({
                        ...viewingUser,
                        status: viewingUser.status === 'suspended' ? 'active' : 'suspended',
                      });
                    }}
                    className="h-10 rounded-lg border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {viewingUser.status === 'suspended' ? 'Activate Account' : 'Suspend Account'}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW SHIFT APPLICANTS MODAL */}
      {viewingShiftForApplicants && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-applicants-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setViewingShiftForApplicants(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Shift Applicants · {viewingShiftForApplicants.employer}
                </p>
                <h3
                  id="view-applicants-title"
                  className="font-display mt-1 text-lg font-bold text-slate-900"
                >
                  {viewingShiftForApplicants.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {viewingShiftForApplicants.location} ·{' '}
                  <span className="font-mono-tabular">
                    {formatUgx(viewingShiftForApplicants.dailyPayUgx)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close shift applicants"
                onClick={() => setViewingShiftForApplicants(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {shiftApplicants.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No employees have applied for this shift yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {shiftApplicants.map((app) => (
                  <li key={app.id} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {app.employeeName} ({app.employeeSex})
                        </p>
                        <p className="text-xs text-slate-600">
                          {app.employeeLocation} ·{' '}
                          <span className="font-mono-tabular">{app.employeePhone}</span>
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          app.status === 'accepted'
                            ? 'text-emerald-800'
                            : app.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    {app.experienceNote && (
                      <p className="mt-1.5 text-xs text-slate-600">{app.experienceNote}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setViewingShiftForApplicants(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MOBILE MONEY SCREENSHOT PROOF MODAL */}
      {viewingScreenshotTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-screenshot-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => setViewingScreenshotTx(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-amber-800">
                  Mobile Money Screenshot Proof
                </p>
                <h3
                  id="view-screenshot-title"
                  className="font-display mt-1 text-lg font-bold text-slate-900"
                >
                  {viewingScreenshotTx.user_name ||
                    userByUid.get(viewingScreenshotTx.user_id)?.fullName ||
                    viewingScreenshotTx.user_id}
                </h3>
                <p className="font-mono-tabular mt-0.5 text-xs text-slate-600">
                  {viewingScreenshotTx.payment_method} · {viewingScreenshotTx.payer_phone} ·{' '}
                  {formatUgx(viewingScreenshotTx.amount)} · Ref:{' '}
                  {viewingScreenshotTx.momo_transaction_id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close screenshot proof"
                onClick={() => setViewingScreenshotTx(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3">
              {getSafeScreenshotSrc(viewingScreenshotTx.screenshot_url) ? (
                <img
                  src={getSafeScreenshotSrc(viewingScreenshotTx.screenshot_url) ?? ''}
                  alt={`Mobile Money confirmation screenshot for ${viewingScreenshotTx.momo_transaction_id}`}
                  className="mx-auto max-h-[55vh] w-full rounded-lg object-contain"
                />
              ) : (
                <p className="py-8 text-center text-xs text-slate-500">
                  Screenshot preview unavailable.
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <span className="text-xs font-semibold capitalize text-slate-700">
                Status: {viewingScreenshotTx.status}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {viewingScreenshotTx.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={busyKey === `tx_reject_${viewingScreenshotTx.id}`}
                      onClick={async () => {
                        setBusyKey(`tx_reject_${viewingScreenshotTx.id}`);
                        await onRejectTransaction(viewingScreenshotTx);
                        setBusyKey(null);
                        setViewingScreenshotTx(null);
                      }}
                      className="rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `tx_approve_${viewingScreenshotTx.id}`}
                      onClick={async () => {
                        setBusyKey(`tx_approve_${viewingScreenshotTx.id}`);
                        await onApproveTransaction(viewingScreenshotTx);
                        setBusyKey(null);
                        setViewingScreenshotTx(null);
                      }}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      Approve & Activate Premium
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewingScreenshotTx(null)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW JOB ESCROW SCREENSHOT PROOF MODAL */}
      {viewingJobPaymentProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-escrow-screenshot-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => setViewingJobPaymentProof(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Escrow Mobile Money Payment Proof
                </p>
                <h3
                  id="view-escrow-screenshot-title"
                  className="font-display mt-1 text-lg font-bold text-slate-900"
                >
                  {viewingJobPaymentProof.job_title || viewingJobPaymentProof.job_id}
                </h3>
                <p className="font-mono-tabular mt-0.5 text-xs text-slate-600">
                  {viewingJobPaymentProof.payment_method} · {viewingJobPaymentProof.payer_phone} ·{' '}
                  {formatUgx(viewingJobPaymentProof.total_amount)} · Ref:{' '}
                  {viewingJobPaymentProof.employer_momo_id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close escrow screenshot proof"
                onClick={() => setViewingJobPaymentProof(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3">
              {getSafeScreenshotSrc(viewingJobPaymentProof.screenshot_url) ? (
                <img
                  src={getSafeScreenshotSrc(viewingJobPaymentProof.screenshot_url) ?? ''}
                  alt={`Escrow confirmation screenshot for ${viewingJobPaymentProof.employer_momo_id}`}
                  className="mx-auto max-h-[55vh] w-full rounded-lg object-contain"
                />
              ) : (
                <p className="py-8 text-center text-xs text-slate-500">
                  Screenshot preview unavailable.
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <span className="font-mono-tabular text-xs font-semibold text-slate-700">
                Status: {viewingJobPaymentProof.status}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {viewingJobPaymentProof.status === 'pending_admin_approval' && (
                  <>
                    <button
                      type="button"
                      disabled={busyKey === `jp_reject_${viewingJobPaymentProof.id}`}
                      onClick={async () => {
                        setBusyKey(`jp_reject_${viewingJobPaymentProof.id}`);
                        await onRejectJobPayment(viewingJobPaymentProof);
                        setBusyKey(null);
                        setViewingJobPaymentProof(null);
                      }}
                      className="rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `jp_approve_${viewingJobPaymentProof.id}`}
                      onClick={async () => {
                        setBusyKey(`jp_approve_${viewingJobPaymentProof.id}`);
                        await onApproveJobPayment(viewingJobPaymentProof);
                        setBusyKey(null);
                        setViewingJobPaymentProof(null);
                      }}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      Approve & Hold Payment
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewingJobPaymentProof(null)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
