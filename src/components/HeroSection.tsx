import { ArrowRight, Briefcase, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { HERO_IMAGE } from '../data/marketplaceData';
import { AccountRole, AudienceMode } from '../types/kibaruwa';

interface HeroSectionProps {
  userRole?: AccountRole | null;
  isAdmin?: boolean;
  commissionPercent: number;
  audienceMode: AudienceMode;
  onSelectMode: (mode: AudienceMode) => void;
  onJumpToBoard: () => void;
  onOpenPostModal: () => void;
  onOpenDashboard: () => void;
  onOpenAdminPortal?: () => void;
  openShiftsCount: number;
}

export function HeroSection({
  userRole,
  isAdmin = false,
  commissionPercent,
  audienceMode,
  onSelectMode,
  onJumpToBoard,
  onOpenPostModal,
  onOpenDashboard,
  onOpenAdminPortal,
  openShiftsCount,
}: HeroSectionProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const isEmployee = userRole === 'employee';
  const isEmployer = userRole === 'employer';
  const effectiveMode: AudienceMode = isEmployer
    ? 'employer'
    : isEmployee
    ? 'youth'
    : audienceMode;
  const isYouthView = effectiveMode === 'youth';

  return (
    <section id="top" className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-sm font-medium text-emerald-800">
                Kampala · Nakawa · Ntinda · Wakiso · Entebbe
              </p>

              <h1
                className="font-display mt-4 font-bold tracking-tight text-slate-900 text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.06 }}
              >
                Find Daily Income Today.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Kibaruwa Daily connects ready workers with vetted local businesses for paid
                single-day shifts. Every shift displays transparent pay and{' '}
                <span className="font-mono-tabular font-semibold text-slate-800">
                  {commissionPercent}%
                </span>{' '}
                Admin commission upfront, with OTP arrival checks and same-day Mobile Money payouts.
              </p>

              {!isEmployee && !isEmployer && !isAdmin && (
                <div className="mt-8">
                  <span className="block text-xs font-medium text-slate-500">
                    Choose what you need today
                  </span>
                  <div
                    role="tablist"
                    aria-label="Select your role"
                    className="mt-2 grid w-full grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:inline-flex sm:w-auto"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isYouthView}
                      onClick={() => onSelectMode('youth')}
                      className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4 sm:text-sm ${
                        isYouthView
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      I Need Daily Work
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={!isYouthView}
                      onClick={() => onSelectMode('employer')}
                      className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer sm:px-4 sm:text-sm ${
                        !isYouthView
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      I Need Reliable Staff
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-5">
                {isAdmin && onOpenAdminPortal ? (
                  <>
                    <button
                      type="button"
                      onClick={onOpenAdminPortal}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F1E17] px-6 py-3.5 text-sm font-semibold text-white hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    >
                      <ShieldCheck className="h-4 w-4 text-emerald-300" />
                      <span>Open Admin Portal</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToBoard}
                      className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-900 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Browse Daily Shifts
                    </button>
                  </>
                ) : isYouthView ? (
                  <>
                    <button
                      type="button"
                      onClick={onJumpToBoard}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <span>
                        {openShiftsCount > 0
                          ? `Browse ${openShiftsCount} Open Shifts Today`
                          : 'Browse Daily Shifts'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={isEmployee ? onOpenDashboard : () => {
                        const el = document.getElementById('how-it-works');
                        el?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-900 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isEmployee ? 'Open My Employee Dashboard' : 'See how daily payouts work'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onOpenPostModal}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <span>Post a Daily Shift in 60s</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenDashboard}
                      className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-900 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Open Employer Dashboard
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-500">
              <span>National ID verified onboarding</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span>MTN MoMo & Airtel Money same-day settlement</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span>Transparent {commissionPercent}% Admin commission</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-96 lg:h-full">
              {!imageFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Young workers in safety vests collaborating at a Kampala logistics hub during morning shift dispatch"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-800 p-8 text-center text-white">
                  <Briefcase className="h-10 w-10 text-emerald-400" />
                  <p className="font-display mt-3 text-xl font-semibold">
                    Morning Dispatch Across Kampala
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-slate-300">
                    Verified workers and local employers meeting for paid daily shifts.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-5 py-4 text-white">
                <p className="text-xs font-medium text-emerald-200">
                  Morning Dispatch · Nakawa & Industrial Area
                </p>
                <p className="mt-0.5 text-sm font-medium text-white">
                  ID-verified crews arriving on schedule for paid day shifts.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-slate-200 pt-8 lg:grid-cols-4 lg:gap-8">
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-slate-900 sm:text-3xl">
              {isEmployer ? 'Private' : openShiftsCount}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {isEmployer
                ? 'Your shifts & applicants stay private to your dashboard'
                : 'Live open shifts posted across Greater Kampala'}
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-slate-900 sm:text-3xl">
              6-Digit OTP
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Arrival verification on site before every confirmed hire
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-slate-900 sm:text-3xl">
              {commissionPercent}% Fee
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Transparent Kibaruwa Admin commission shown before hiring, applying & on receipts
            </p>
          </div>
          <div>
            <p className="font-mono-tabular text-2xl font-medium text-slate-900 sm:text-3xl">
              Same-Day
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Direct Mobile Money payout upon shift sign-off
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
