import { AccountRole } from '../types/kibaruwa';

interface TrustAndProofSectionProps {
  userRole?: AccountRole | null;
  commissionPercent: number;
  onJumpToBoard: () => void;
  onOpenPostModal: () => void;
}

export function TrustAndProofSection({
  userRole,
  commissionPercent,
  onJumpToBoard,
  onOpenPostModal,
}: TrustAndProofSectionProps) {
  const isEmployer = userRole === 'employer';
  const isEmployee = userRole === 'employee';

  return (
    <section id="trust-payouts" className="bg-[#0F1E17] py-16 text-white lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-emerald-900/70 pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-sm font-medium tracking-wide text-emerald-300">
              03. Mutual Trust & Transparent Settlement
            </p>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
              Protecting Worker Wages and Employer Reliability Equally
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
              Informal day labor breaks down when terms or fees are hidden. Kibaruwa Daily enforces
              clear rules, OTP arrival checks, and transparent{' '}
              <span className="font-mono-tabular font-semibold text-white">
                {commissionPercent}%
              </span>{' '}
              commission disclosure for both sides on every shift.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 lg:col-span-5 lg:justify-end">
            {!isEmployer && (
              <button
                type="button"
                onClick={onJumpToBoard}
                className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Find Daily Work
              </button>
            )}
            {!isEmployee && (
              <button
                type="button"
                onClick={onOpenPostModal}
                className="rounded-lg border border-emerald-700 bg-transparent px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Post a Daily Shift
              </button>
            )}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-900/70 bg-emerald-950/50 p-6">
            <p className="font-mono-tabular text-xs font-medium tracking-wide text-emerald-300">
              01 · Identity & Attendance
            </p>
            <h3 className="font-display mt-2 text-lg font-bold text-white">
              National ID Verified Profiles
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Every worker registers with a valid National ID (NIN) and reachable mobile number.
              Six-digit OTP check-in proves attendance on site before wage settlement.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-900/70 bg-emerald-950/50 p-6">
            <p className="font-mono-tabular text-xs font-medium tracking-wide text-emerald-300">
              02 · Wage Protection
            </p>
            <h3 className="font-display mt-2 text-lg font-bold text-white">
              Written Daily Rate Before Arrival
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Daily pay, working hours, and exact payout figures are locked before dispatch so
              workers never arrive at a site to discover lower wages.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-900/70 bg-emerald-950/50 p-6">
            <p className="font-mono-tabular text-xs font-medium tracking-wide text-emerald-300">
              03 · Full Commission Disclosure
            </p>
            <h3 className="font-display mt-2 text-lg font-bold text-white">
              Clear {commissionPercent}% Admin Commission Upfront
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Shift pay, the {commissionPercent}% Kibaruwa Admin commission, and net worker take-home
              are shown clearly before hiring, applying, and on every final payment receipt.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
