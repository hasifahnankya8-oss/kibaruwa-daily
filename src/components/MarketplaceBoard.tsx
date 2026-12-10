import { Info, MapPin, Plus, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AccountRole,
  DailyShift,
  JobCategory,
  LocationArea,
  ProfilePageTarget,
  ProfileReview,
} from '../types/kibaruwa';
import { computeCommissionBreakdown } from './Modals';

interface MarketplaceBoardProps {
  userRole?: AccountRole | null;
  commissionPercent: number;
  shifts: DailyShift[];
  reviews: ProfileReview[];
  appliedShiftIds: string[];
  onViewShiftDetails: (shift: DailyShift) => void;
  onApplyShift: (shift: DailyShift) => void;
  onOpenProfilePage: (target: ProfilePageTarget) => void;
  onOpenPostModal: () => void;
  onRefreshShifts: () => Promise<void>;
  isRefreshingShifts?: boolean;
  feedbackBanner: string | null;
  onDismissFeedback: () => void;
}

const CATEGORIES: JobCategory[] = [
  'All',
  'Warehouse & Logistics',
  'Events & Hospitality',
  'Trades & Maintenance',
  'Delivery & Errands',
  'Retail & Merchandising',
];

const LOCATIONS: LocationArea[] = [
  'All Areas',
  'Kampala Central',
  'Nakawa',
  'Ntinda',
  'Industrial Area',
  'Wakiso',
  'Entebbe',
];

function formatUgx(amount: number): string {
  return `UGX ${amount.toLocaleString('en-US')}`;
}

export function MarketplaceBoard({
  userRole,
  commissionPercent,
  shifts,
  reviews,
  appliedShiftIds,
  onViewShiftDetails,
  onApplyShift,
  onOpenProfilePage,
  onOpenPostModal,
  onRefreshShifts,
  isRefreshingShifts = false,
  feedbackBanner,
  onDismissFeedback,
}: MarketplaceBoardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<JobCategory>('All');
  const [selectedLocation, setSelectedLocation] = useState<LocationArea>('All Areas');
  const [sortBy, setSortBy] = useState<'default' | 'pay-high'>('default');

  const ratingStats = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    reviews.forEach((r) => {
      const prev = map.get(r.targetUid) ?? { sum: 0, count: 0 };
      map.set(r.targetUid, { sum: prev.sum + r.rating, count: prev.count + 1 });
    });
    return map;
  }, [reviews]);

  const filteredShifts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shifts.filter((shift) => {
      const matchCategory = selectedCategory === 'All' || shift.category === selectedCategory;
      const matchLocation = selectedLocation === 'All Areas' || shift.location === selectedLocation;
      const matchQuery =
        !q ||
        shift.title.toLowerCase().includes(q) ||
        shift.employer.toLowerCase().includes(q) ||
        shift.location.toLowerCase().includes(q) ||
        shift.category.toLowerCase().includes(q);
      return matchCategory && matchLocation && matchQuery;
    });
    if (sortBy === 'pay-high') {
      return [...list].sort((a, b) => b.dailyPayUgx - a.dailyPayUgx);
    }
    return [...list].sort(
      (a, b) => Number(Boolean(b.expressFiveMin)) - Number(Boolean(a.expressFiveMin))
    );
  }, [shifts, searchQuery, selectedCategory, selectedLocation, sortBy]);

  // Employers CANNOT see other employers' shifts
  if (userRole === 'employer') {
    return null;
  }

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedLocation('All Areas');
    setSortBy('default');
  };

  const canShowPostShiftButton = userRole === 'admin';

  return (
    <section id="daily-board" className="bg-[#F8F9FA] py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-emerald-800">01. Live Shift Dispatch</p>
            <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
              Open Shifts Paying Daily Income ({shifts.length})
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Pick a shift near your area, inspect full pay and commission breakdown before
              applying, and receive a 6-digit arrival OTP when hired.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isRefreshingShifts}
              onClick={onRefreshShifts}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshingShifts ? 'animate-spin' : ''}`} />
              <span>{isRefreshingShifts ? 'Refreshing...' : 'Refresh Shifts'}</span>
            </button>

            {canShowPostShiftButton && (
              <button
                type="button"
                onClick={onOpenPostModal}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Post a Shift</span>
              </button>
            )}
          </div>
        </div>

        {/* Transparent Commission Disclosure Banner for Employees */}
        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
          <p className="font-semibold">
            Admin Commission: {commissionPercent}% of this shift&apos;s pay is deducted as Kibaruwa
            Admin commission. Exact take-home payout is displayed on every shift card and before you
            apply.
          </p>
        </div>

        {feedbackBanner && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{feedbackBanner}</span>
            </div>
            <button
              type="button"
              onClick={onDismissFeedback}
              className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search job title, skill, or employer..."
              aria-label="Search marketplace"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>

          <div className="relative sm:col-span-3">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value as LocationArea)}
              aria-label="Filter by location"
              className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-8 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700 cursor-pointer"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'pay-high')}
              aria-label="Sort listings"
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="default">Sort: Priority & Starting Soonest</option>
              <option value="pay-high">Sort: Highest Daily Pay</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {filteredShifts.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredShifts.map((shift) => {
              const isApplied = appliedShiftIds.includes(shift.id);
              const remainingSlots = Math.max(0, shift.slotsOpen - (isApplied ? 1 : 0));
              const empUid = shift.employerUid || `emp_${shift.id}`;
              const empStats = ratingStats.get(empUid);
              const empAvg = empStats ? (empStats.sum / empStats.count).toFixed(1) : null;
              const breakdown = computeCommissionBreakdown(shift.dailyPayUgx, commissionPercent);

              return (
                <article
                  key={shift.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {shift.category}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        {shift.location}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        {shift.shiftDate}, {shift.shiftHours}
                      </span>
                      {shift.expressFiveMin ? (
                        <span className="font-semibold text-amber-700">Express 5-Min Dispatch</span>
                      ) : shift.urgentToday ? (
                        <span className="font-semibold text-amber-700">Same-Day Start</span>
                      ) : null}
                    </div>

                    <h3 className="font-display mt-2.5 text-lg font-bold text-slate-900 sm:text-xl">
                      {shift.title}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
                      <span>{shift.employer}</span>
                      <span className="text-xs font-normal text-emerald-700">
                        · {empAvg ? `${empAvg}/5 (${empStats?.count} reviews)` : 'Verified Employer'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenProfilePage({
                            uid: empUid,
                            role: 'employer',
                            name: shift.employer,
                            subtitle: `Shift Host · ${shift.category}`,
                            location: shift.location,
                            bio: `Hiring daily workers in ${shift.location} for ${shift.title}.`,
                            isPremium: shift.expressFiveMin,
                          })
                        }
                        className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950 cursor-pointer"
                      >
                        Profile & Reviews
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {shift.description}
                    </p>

                    <p className="mt-3 text-xs text-slate-500">{shift.requirements}</p>
                  </div>

                  <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:mt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-mono-tabular text-lg font-medium text-slate-900">
                        {formatUgx(shift.dailyPayUgx)}
                        <span className="font-sans text-xs font-normal text-slate-500"> / day</span>
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-emerald-800">
                        You receive {formatUgx(breakdown.netWorkerPayUgx)} (after {breakdown.rate}%
                        commission)
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {shift.payoutMethod} ·{' '}
                        <span className="font-mono-tabular font-medium text-slate-700">
                          {remainingSlots}/{shift.slotsTotal}
                        </span>{' '}
                        slots open
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => onViewShiftDetails(shift)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer sm:px-3.5 sm:text-sm"
                      >
                        Shift Details
                      </button>

                      <button
                        type="button"
                        disabled={isApplied || remainingSlots === 0}
                        onClick={() => onApplyShift(shift)}
                        className={`rounded-lg px-3 py-2.5 text-center text-xs font-semibold transition-colors cursor-pointer sm:px-4 sm:text-sm ${
                          isApplied
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                            : remainingSlots === 0
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-emerald-700 text-white hover:bg-emerald-800'
                        }`}
                      >
                        {isApplied ? 'Application Sent' : 'Apply for Shift'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : shifts.length === 0 ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="font-display text-lg font-bold text-slate-900">
              No shifts available yet
            </p>
            <p className="mt-2 text-sm text-slate-600">
              New shifts posted by employers will appear here.
            </p>
            <button
              type="button"
              disabled={isRefreshingShifts}
              onClick={onRefreshShifts}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshingShifts ? 'animate-spin' : ''}`} />
              <span>{isRefreshingShifts ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="font-display text-lg font-semibold text-slate-900">
              No shifts match your current filters
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
