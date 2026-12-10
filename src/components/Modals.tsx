import { CheckCircle2, FileText, Info, X, Zap } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  BookingRecord,
  DailyShift,
  JobPayment,
  SexOption,
  ShiftApplicationRecord,
  UserProfile,
  ValidCategory,
  ValidLocation,
} from '../types/kibaruwa';

function formatUgx(val: number): string {
  return `UGX ${val.toLocaleString('en-US')}`;
}

export function computeCommissionBreakdown(grossPayUgx: number, commissionPercent: number) {
  const safeRate = Math.max(0, Math.min(50, commissionPercent));
  const commissionUgx = Math.round(grossPayUgx * (safeRate / 100));
  const netWorkerPayUgx = Math.max(0, grossPayUgx - commissionUgx);
  return {
    rate: safeRate,
    grossPayUgx,
    commissionUgx,
    netWorkerPayUgx,
    totalEmployerPayUgx: grossPayUgx,
  };
}

interface ShiftDetailsModalProps {
  shift: DailyShift | null;
  commissionPercent: number;
  isApplied: boolean;
  canApply: boolean;
  onClose: () => void;
  onOpenEmployerProfile: (shift: DailyShift) => void;
  onApply: (shift: DailyShift) => void;
}

export function ShiftDetailsModal({
  shift,
  commissionPercent,
  isApplied,
  canApply,
  onClose,
  onOpenEmployerProfile,
  onApply,
}: ShiftDetailsModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (shift) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [shift, onClose]);

  if (!shift) return null;

  const breakdown = computeCommissionBreakdown(shift.dailyPayUgx, commissionPercent);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-details-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {shift.category} · {shift.location} · {shift.shiftDate}, {shift.shiftHours}
            </p>
            <h3 id="shift-details-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              {shift.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span className="font-medium">{shift.employer}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEmployerProfile(shift);
                }}
                className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 cursor-pointer"
              >
                View Employer Profile & Reviews
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close shift details"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Transparent Commission Disclosure for Employee */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
              <div className="w-full">
                <p className="text-xs font-semibold text-amber-950">
                  Admin Commission: {breakdown.rate}% of this shift&apos;s pay is deducted as Kibaruwa
                  Admin commission.
                </p>
                <dl className="mt-3 space-y-1.5 border-t border-amber-200/80 pt-3 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <dt>Shift Pay</dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900">
                      {formatUgx(breakdown.grossPayUgx)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-amber-900">
                    <dt>Admin Commission ({breakdown.rate}%)</dt>
                    <dd className="font-mono-tabular font-semibold">
                      - {formatUgx(breakdown.commissionUgx)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-amber-200/80 pt-1.5 text-sm font-bold text-emerald-900">
                    <dt>You Will Receive</dt>
                    <dd className="font-mono-tabular">{formatUgx(breakdown.netWorkerPayUgx)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4 space-y-2.5 text-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">Shift Duties</p>
              <p className="mt-0.5 leading-relaxed text-slate-800">{shift.description}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-2.5 sm:grid-cols-2 text-xs">
              <div>
                <p className="font-semibold text-slate-500">Requirements</p>
                <p className="mt-0.5 text-slate-800">{shift.requirements}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-500">Settlement & Slots</p>
                <p className="mt-0.5 text-slate-800">
                  {shift.payoutMethod} ·{' '}
                  <span className="font-mono-tabular font-semibold">
                    {shift.slotsOpen}/{shift.slotsTotal}
                  </span>{' '}
                  slots open
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          {canApply && (
            <button
              type="button"
              disabled={isApplied || shift.slotsOpen === 0}
              onClick={() => {
                onClose();
                onApply(shift);
              }}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              {isApplied ? 'Application Sent' : 'Apply for Shift'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface ApplyShiftModalProps {
  shift: DailyShift | null;
  userProfile: UserProfile | null;
  commissionPercent: number;
  onClose: () => void;
  onSubmitApplication: (data: {
    shift: DailyShift;
    fullName: string;
    phone: string;
    location: ValidLocation;
    sex: SexOption;
    experienceNote: string;
  }) => Promise<void>;
}

export function ApplyShiftModal({
  shift,
  userProfile,
  commissionPercent,
  onClose,
  onSubmitApplication,
}: ApplyShiftModalProps) {
  const [fullName, setFullName] = useState(userProfile?.fullName ?? '');
  const [phone, setPhone] = useState(userProfile?.phoneNumber ?? '');
  const [neighborhood, setNeighborhood] = useState<ValidLocation>(
    userProfile?.location ?? 'Nakawa'
  );
  const [sex, setSex] = useState<SexOption>(userProfile?.sex ?? 'Male');
  const [hasId, setHasId] = useState(true);
  const [understoodCommission, setUnderstoodCommission] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName);
      setPhone(userProfile.phoneNumber);
      setNeighborhood(userProfile.location);
      setSex(userProfile.sex);
    }
  }, [userProfile]);

  useEffect(() => {
    setUnderstoodCommission(false);
    setError('');
  }, [shift]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (shift) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [shift, onClose]);

  if (!shift) return null;

  const breakdown = computeCommissionBreakdown(shift.dailyPayUgx, commissionPercent);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[+\d\s-]{9,20}$/.test(phone.trim())) {
      setError('Please enter a valid Mobile Money phone number (e.g. 0772 123 456).');
      return;
    }
    if (!hasId) {
      setError('A valid National ID (NIN) is required for site check-in.');
      return;
    }
    if (!understoodCommission) {
      setError(`Please confirm you understand the ${breakdown.rate}% commission deduction.`);
      return;
    }
    setError('');
    setSubmitting(true);
    await onSubmitApplication({
      shift,
      fullName: fullName.trim(),
      phone: phone.trim(),
      location: neighborhood,
      sex,
      experienceNote: note.trim(),
    });
    setSubmitting(false);
    setNote('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {shift.location} · {shift.shiftDate}, {shift.shiftHours}
            </p>
            <h3 id="apply-modal-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              Apply for {shift.title}
            </h3>
            <p className="mt-1 font-mono-tabular text-sm font-medium text-slate-700">
              {formatUgx(shift.dailyPayUgx)} / day · {shift.employer}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close application modal"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Transparent Commission Box & Breakdown */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <p className="text-xs font-semibold text-amber-950">
              Admin Commission: {breakdown.rate}% of this shift&apos;s pay is deducted as Kibaruwa
              Admin commission.
            </p>
            <dl className="mt-2.5 space-y-1 border-t border-amber-200/80 pt-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-700">
                <dt>Shift Pay</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900">
                  {formatUgx(breakdown.grossPayUgx)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-amber-900">
                <dt>Admin Commission ({breakdown.rate}%)</dt>
                <dd className="font-mono-tabular font-semibold">
                  - {formatUgx(breakdown.commissionUgx)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-amber-200/80 pt-1.5 text-sm font-bold text-emerald-900">
                <dt>You Will Receive</dt>
                <dd className="font-mono-tabular">{formatUgx(breakdown.netWorkerPayUgx)}</dd>
              </div>
            </dl>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="apply-name" className="block text-xs font-semibold text-slate-700">
                Full Name (as on National ID)
              </label>
              <input
                id="apply-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. David Mukasa"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="apply-sex" className="block text-xs font-semibold text-slate-700">
                Sex
              </label>
              <select
                id="apply-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as SexOption)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="apply-phone" className="block text-xs font-semibold text-slate-700">
                Mobile Money Phone Number
              </label>
              <input
                id="apply-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0772 000 000"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="apply-area" className="block text-xs font-semibold text-slate-700">
                Location / Stage
              </label>
              <select
                id="apply-area"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value as ValidLocation)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Nakawa">Nakawa</option>
                <option value="Kampala Central">Kampala Central</option>
                <option value="Ntinda">Ntinda</option>
                <option value="Industrial Area">Industrial Area</option>
                <option value="Wakiso">Wakiso</option>
                <option value="Entebbe">Entebbe</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="apply-note" className="block text-xs font-semibold text-slate-700">
              Relevant Experience (optional)
            </label>
            <input
              id="apply-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Worked 6 months offloading cargo in Ntinda"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={hasId}
                onChange={(e) => setHasId(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span>
                I confirm I have my original National ID ready for morning gate check-in and will
                share my 6-digit OTP upon arrival at the site.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={understoodCommission}
                onChange={(e) => setUnderstoodCommission(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span>I understand the {breakdown.rate}% commission deduction</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!understoodCommission || submitting}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Apply'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PostShiftModalProps {
  isOpen: boolean;
  userProfile: UserProfile | null;
  commissionPercent: number;
  onClose: () => void;
  onOpenPremiumModal: () => void;
  onCreateShift: (data: {
    title: string;
    employer: string;
    category: ValidCategory;
    location: ValidLocation;
    dailyPayUgx: number;
    workersNeeded: number;
    shiftDate: string;
    shiftHours: string;
    requirements: string;
    description: string;
    expressFiveMin: boolean;
  }) => Promise<void>;
}

export function PostShiftModal({
  isOpen,
  userProfile,
  commissionPercent,
  onClose,
  onOpenPremiumModal,
  onCreateShift,
}: PostShiftModalProps) {
  const [title, setTitle] = useState('');
  const [employer, setEmployer] = useState(
    userProfile?.companyName ?? userProfile?.fullName ?? ''
  );
  const [category, setCategory] = useState<ValidCategory>('Warehouse & Logistics');
  const [location, setLocation] = useState<ValidLocation>(userProfile?.location ?? 'Nakawa');
  const [dailyPay, setDailyPay] = useState('35000');
  const [workersNeeded, setWorkersNeeded] = useState('3');
  const [shiftDate, setShiftDate] = useState('Today');
  const [shiftHours, setShiftHours] = useState('08:00 – 17:00');
  const [requirements, setRequirements] = useState('National ID · Closed-toe shoes');
  const [description, setDescription] = useState('');
  const [expressFiveMin, setExpressFiveMin] = useState(Boolean(userProfile?.isPremium));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setEmployer((prev) => prev || userProfile.companyName || userProfile.fullName);
      setLocation(userProfile.location);
      setExpressFiveMin(Boolean(userProfile.isPremium));
    }
  }, [userProfile]);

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

  const payPreviewNum = Number(dailyPay) || 0;
  const preview = computeCommissionBreakdown(Math.max(0, payPreviewNum), commissionPercent);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payNum = Number(dailyPay);
    const slotsNum = Number(workersNeeded);

    if (title.trim().length < 3 || employer.trim().length < 2) {
      setError('Please enter both a clear job title and business name.');
      return;
    }
    if (!Number.isFinite(payNum) || payNum < 15000) {
      setError('Daily pay must be at least UGX 15,000 per shift.');
      return;
    }
    if (!Number.isFinite(slotsNum) || slotsNum < 1 || slotsNum > 50) {
      setError('Enter between 1 and 50 workers needed.');
      return;
    }

    setError('');
    setSubmitting(true);
    await onCreateShift({
      title: title.trim(),
      employer: employer.trim(),
      category,
      location,
      dailyPayUgx: payNum,
      workersNeeded: slotsNum,
      shiftDate,
      shiftHours: shiftHours.trim() || '08:00 – 17:00',
      requirements: requirements.trim() || 'National ID required',
      description:
        description.trim() ||
        'On-site supervisor briefing at morning check-in. OTP verification & same-day mobile payout.',
      expressFiveMin: Boolean(userProfile?.isPremium && expressFiveMin),
    });
    setSubmitting(false);
    setTitle('');
    setDescription('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">Employer Dispatch</p>
            <h3 id="post-modal-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              Post a Daily Shift
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close post shift modal"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Transparent Admin Commission Box at Top */}
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
            <div className="w-full">
              <p className="text-xs font-semibold text-emerald-950">
                Admin Commission: On every hire, Kibaruwa Admin receives {preview.rate}% commission.
                This is included in the total you pay.
              </p>
              {payPreviewNum >= 15000 && (
                <p className="font-mono-tabular mt-1.5 text-xs text-emerald-900">
                  Per hire estimate: Worker Pay {formatUgx(preview.netWorkerPayUgx)} + Admin
                  Commission ({preview.rate}%) {formatUgx(preview.commissionUgx)} = Total You Pay{' '}
                  {formatUgx(preview.totalEmployerPayUgx)}
                </p>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-title" className="block text-xs font-semibold text-slate-700">
                Shift / Job Title
              </label>
              <input
                id="post-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Beverage Truck Offloading"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="post-employer" className="block text-xs font-semibold text-slate-700">
                Business / Employer Name
              </label>
              <input
                id="post-employer"
                type="text"
                value={employer}
                onChange={(e) => setEmployer(e.target.value)}
                placeholder="e.g. Kampala Drinks Depot"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-category" className="block text-xs font-semibold text-slate-700">
                Work Category
              </label>
              <select
                id="post-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ValidCategory)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Warehouse & Logistics">Warehouse & Logistics</option>
                <option value="Events & Hospitality">Events & Hospitality</option>
                <option value="Trades & Maintenance">Trades & Maintenance</option>
                <option value="Delivery & Errands">Delivery & Errands</option>
                <option value="Retail & Merchandising">Retail & Merchandising</option>
              </select>
            </div>

            <div>
              <label htmlFor="post-location" className="block text-xs font-semibold text-slate-700">
                Site Location
              </label>
              <select
                id="post-location"
                value={location}
                onChange={(e) => setLocation(e.target.value as ValidLocation)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Nakawa">Nakawa</option>
                <option value="Kampala Central">Kampala Central</option>
                <option value="Ntinda">Ntinda</option>
                <option value="Industrial Area">Industrial Area</option>
                <option value="Wakiso">Wakiso</option>
                <option value="Entebbe">Entebbe</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="post-pay" className="block text-xs font-semibold text-slate-700">
                Total Shift Pay (UGX)
              </label>
              <input
                id="post-pay"
                type="number"
                min={15000}
                step={1000}
                value={dailyPay}
                onChange={(e) => setDailyPay(e.target.value)}
                className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="post-slots" className="block text-xs font-semibold text-slate-700">
                Workers Needed
              </label>
              <input
                id="post-slots"
                type="number"
                min={1}
                max={50}
                value={workersNeeded}
                onChange={(e) => setWorkersNeeded(e.target.value)}
                className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="post-date" className="block text-xs font-semibold text-slate-700">
                Shift Day
              </label>
              <select
                id="post-date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Today">Today</option>
                <option value="Tomorrow">Tomorrow</option>
                <option value="This Weekend">This Weekend</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-hours" className="block text-xs font-semibold text-slate-700">
                Working Hours
              </label>
              <input
                id="post-hours"
                type="text"
                value={shiftHours}
                onChange={(e) => setShiftHours(e.target.value)}
                placeholder="08:00 – 17:00"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="post-req" className="block text-xs font-semibold text-slate-700">
                Dress Code / Requirements
              </label>
              <input
                id="post-req"
                type="text"
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="post-desc" className="block text-xs font-semibold text-slate-700">
              Shift Duties
            </label>
            <textarea
              id="post-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what the workers will be doing on site..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>

          {/* Premium Express 5-Min Dispatch Option */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
            {userProfile?.isPremium ? (
              <label className="flex items-center justify-between gap-3 text-xs text-slate-800 cursor-pointer">
                <span className="flex items-center gap-2 font-semibold">
                  <Zap className="h-4 w-4 text-amber-700" />
                  Enable Express 5-Min Worker Dispatch (Premium Active)
                </span>
                <input
                  type="checkbox"
                  checked={expressFiveMin}
                  onChange={(e) => setExpressFiveMin(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                />
              </label>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-700">
                  Need workers immediately? Get verified workers in 5 mins for{' '}
                  <strong className="font-mono-tabular">UGX 5,000</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPremiumModal();
                  }}
                  className="font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-950 cursor-pointer"
                >
                  Upgrade to Premium
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Shift Live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface HireConfirmModalProps {
  application: ShiftApplicationRecord | null;
  commissionPercent: number;
  onClose: () => void;
  onConfirmHire: (application: ShiftApplicationRecord) => Promise<void>;
}

export function HireConfirmModal({
  application,
  commissionPercent,
  onClose,
  onConfirmHire,
}: HireConfirmModalProps) {
  const [understoodCommission, setUnderstoodCommission] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setUnderstoodCommission(false);
  }, [application]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (application) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [application, onClose]);

  if (!application) return null;

  const breakdown = computeCommissionBreakdown(application.dailyPayUgx, commissionPercent);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!understoodCommission) return;
    setSubmitting(true);
    await onConfirmHire(application);
    setSubmitting(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hire-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              Hire Confirmation · {application.shiftTitle}
            </p>
            <h3 id="hire-confirm-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              Confirm Hire for {application.employeeName}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {application.employeeLocation} · {application.employeeSex} ·{' '}
              <span className="font-mono-tabular">{application.employeePhone}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Close hire confirmation"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Required Employer Commission Disclosure Box at Top */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
              <p className="text-xs font-semibold text-emerald-950">
                Admin Commission: On every hire, Kibaruwa Admin receives {breakdown.rate}%
                commission. This is included in the total you pay.
              </p>
            </div>
          </div>

          {/* Transparent Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
            <p className="text-xs font-semibold text-slate-700">Payment Breakdown</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <dt>Worker Pay</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900">
                  {formatUgx(breakdown.netWorkerPayUgx)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <dt>Admin Commission ({breakdown.rate}%)</dt>
                <dd className="font-mono-tabular font-semibold text-emerald-800">
                  {formatUgx(breakdown.commissionUgx)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <dt>Total You Pay</dt>
                <dd className="font-mono-tabular">{formatUgx(breakdown.totalEmployerPayUgx)}</dd>
              </div>
            </dl>
          </div>

          <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={understoodCommission}
              onChange={(e) => setUnderstoodCommission(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <span>I understand the admin commission</span>
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!understoodCommission || submitting}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? 'Generating OTP...' : 'Hire'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PaymentReceiptModalProps {
  booking: BookingRecord | null;
  jobPayment?: JobPayment | null;
  viewerRole: 'employer' | 'employee' | 'admin';
  defaultCommissionPercent: number;
  onClose: () => void;
}

export function PaymentReceiptModal({
  booking,
  jobPayment,
  viewerRole,
  defaultCommissionPercent,
  onClose,
}: PaymentReceiptModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (booking) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [booking, onClose]);

  if (!booking) return null;

  const totalPaid = jobPayment?.total_amount ?? booking.totalEmployerPayUgx;
  const rate =
    jobPayment?.commission_percent ??
    booking.commissionPercent ??
    (totalPaid > 0 ? Math.round((booking.commissionUgx / totalPaid) * 100) : defaultCommissionPercent);
  const commissionPaid =
    jobPayment && jobPayment.commission_amount > 0
      ? jobPayment.commission_amount
      : booking.commissionUgx;
  const workerReceived =
    jobPayment && jobPayment.worker_amount > 0
      ? jobPayment.worker_amount
      : booking.workerPayUgx ?? Math.max(0, totalPaid - commissionPaid);
  const workerSharePct = Math.max(0, 100 - rate);
  const isEmployee = viewerRole === 'employee';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-800">
                KIBARUWA DAILY · ESCROW & PAYMENT RECEIPT
              </p>
              <h3 id="receipt-modal-title" className="font-display mt-0.5 text-lg font-bold text-slate-900">
                {booking.shiftTitle}
              </h3>
              <p className="font-mono-tabular mt-0.5 text-xs text-slate-500">
                Ref: {jobPayment?.id ?? booking.id}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close receipt"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              {isEmployee
                ? `Admin Commission: ${rate}% of this job's pay was deducted as Kibaruwa Commission (${workerSharePct}% sent to you).`
                : `Admin Commission: On this hire, Kibaruwa Commission (${rate}%) was settled from your escrow payment.`}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4 text-xs">
            <div>
              <dt className="text-slate-500">Employer</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{booking.employerName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Worker</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{booking.employeeName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Location</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{booking.location}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Settlement Status</dt>
              <dd className="mt-0.5 font-semibold text-emerald-800">
                {jobPayment?.status === 'paid_to_worker' || booking.status === 'paid'
                  ? 'Paid to Worker (Settled)'
                  : jobPayment?.status === 'employer_confirmed'
                  ? 'Employer Confirmed — Ready for Payout'
                  : booking.status}
              </dd>
            </div>
            {jobPayment?.employer_momo_id && (
              <div>
                <dt className="text-slate-500">Employer MoMo Ref</dt>
                <dd className="font-mono-tabular mt-0.5 font-semibold text-slate-900 break-all">
                  {jobPayment.payment_method} · {jobPayment.employer_momo_id}
                </dd>
              </div>
            )}
            {jobPayment?.payout_momo_ref && (
              <div>
                <dt className="text-slate-500">Worker Payout MoMo Ref</dt>
                <dd className="font-mono-tabular mt-0.5 font-semibold text-emerald-800 break-all">
                  {jobPayment.payout_momo_ref}
                </dd>
              </div>
            )}
          </dl>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-700">Escrow & Commission Breakdown</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <dt>Total Paid</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900">
                  {formatUgx(totalPaid)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-amber-900">
                <dt>Kibaruwa Commission ({rate}%)</dt>
                <dd className="font-mono-tabular font-semibold">
                  {isEmployee ? `- ${formatUgx(commissionPaid)}` : formatUgx(commissionPaid)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold text-emerald-900">
                <dt>Worker Received ({workerSharePct}%)</dt>
                <dd className="font-mono-tabular">{formatUgx(workerReceived)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            Close Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
