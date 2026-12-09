import { Building2, Hammer, Utensils } from 'lucide-react';
import { useState } from 'react';
import {
  EMPLOYER_IMAGE,
  HOSPITALITY_IMAGE,
  LOGISTICS_IMAGE,
} from '../data/marketplaceData';
import { AccountRole } from '../types/kibaruwa';

interface HowItWorksSectionProps {
  userRole?: AccountRole | null;
  onJumpToBoard: () => void;
  onOpenPostModal: () => void;
}

export function HowItWorksSection({
  userRole,
  onJumpToBoard,
  onOpenPostModal,
}: HowItWorksSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const markFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const isEmployer = userRole === 'employer';
  const isEmployee = userRole === 'employee';

  return (
    <section id="how-it-works" className="border-t border-slate-200 bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-emerald-800">02. How Kibaruwa Daily Works</p>
          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Built for Fast Daily Earnings and Dependable Morning Turnout
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Whether you are ready to work today or an operations manager who cannot afford empty
            stations, every step, OTP check-in, and commission breakdown is transparent from morning
            dispatch to evening payout.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8F9FA] p-6 sm:p-8 lg:col-span-6">
            <div>
              <p className="text-xs font-semibold text-emerald-800">For Employees (Daily Workers)</p>
              <h3 className="font-display mt-2 text-xl font-bold text-slate-900">
                Turn Today Into Paid Work With Clear Earnings
              </h3>

              <ol className="mt-6 space-y-5">
                <li className="border-b border-slate-200 pb-4">
                  <p className="text-sm font-semibold text-slate-900">
                    01. Verify Once With National ID & Mobile Money
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Register your phone number and National ID (NIN) once so employers trust your
                    profile from day one.
                  </p>
                </li>
                <li className="border-b border-slate-200 pb-4">
                  <p className="text-sm font-semibold text-slate-900">
                    02. Claim a Shift With Full Commission Breakdown
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    See gross shift pay, Admin commission deduction, and exact take-home amount
                    before you apply.
                  </p>
                </li>
                <li>
                  <p className="text-sm font-semibold text-slate-900">
                    03. Clock In With OTP & Get Paid the Same Evening
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Once the site supervisor verifies your 6-digit OTP, wages go directly to your
                    MTN or Airtel Money wallet with a digital receipt.
                  </p>
                </li>
              </ol>
            </div>

            {!isEmployer && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={onJumpToBoard}
                  className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  Find a Shift for Today
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
            <div>
              <p className="text-xs font-semibold text-slate-600">For Local Employers</p>
              <h3 className="font-display mt-2 text-xl font-bold text-slate-900">
                Hire Punctual Day Crews From Shift Applicants
              </h3>

              <ol className="mt-6 space-y-5">
                <li className="border-b border-slate-200 pb-4">
                  <p className="text-sm font-semibold text-slate-900">
                    01. Post Your Shift & Daily Rate in 60 Seconds
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Specify headcount, site neighborhood, start time, and total pay per worker.
                  </p>
                </li>
                <li className="border-b border-slate-200 pb-4">
                  <p className="text-sm font-semibold text-slate-900">
                    02. Review Applicants & Confirm Hire With Commission Breakdown
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Inspect applicant profiles for your shift, review Worker Pay and Admin
                    commission, and generate a 6-digit check-in OTP.
                  </p>
                </li>
                <li>
                  <p className="text-sm font-semibold text-slate-900">
                    03. Verify Arrival & Settle With Digital Receipts
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Confirm attendance via OTP and keep clear payment receipts showing worker payout
                    and Admin commission.
                  </p>
                </li>
              </ol>
            </div>

            {!isEmployee && (
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenPostModal}
                  className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Post a Shift Now
                </button>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="aspect-[4/3] w-full bg-slate-100">
              {!failedImages.logistics ? (
                <img
                  src={LOGISTICS_IMAGE}
                  alt="Warehouse team organizing labeled boxes in a sunlit depot"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed('logistics')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-500">
                  <Hammer className="h-8 w-8" />
                  <span className="mt-2 text-xs font-medium">Warehouse & Logistics</span>
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500">Warehouse & Logistics</p>
              <h4 className="font-display mt-1 text-base font-bold text-slate-900">
                Offloading, Sorting & Stock Counts
              </h4>
              <p className="mt-1.5 text-sm text-slate-600">
                Fast morning dispatch for depots, wholesale yards, and distribution hubs.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="aspect-[4/3] w-full bg-slate-100">
              {!failedImages.hospitality ? (
                <img
                  src={HOSPITALITY_IMAGE}
                  alt="Hospitality staff setting crisp white tables for an outdoor corporate event"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed('hospitality')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-500">
                  <Utensils className="h-8 w-8" />
                  <span className="mt-2 text-xs font-medium">Events & Hospitality</span>
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500">Events & Hospitality</p>
              <h4 className="font-display mt-1 text-base font-bold text-slate-900">
                Conferences, Catering & Setup Crews
              </h4>
              <p className="mt-1.5 text-sm text-slate-600">
                Well-presented staff for weekend events, hotels, and corporate luncheons.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="aspect-[4/3] w-full bg-slate-100">
              {!failedImages.employer ? (
                <img
                  src={EMPLOYER_IMAGE}
                  alt="Operations supervisor checking a clipboard schedule with two punctual technicians"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed('employer')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-500">
                  <Building2 className="h-8 w-8" />
                  <span className="mt-2 text-xs font-medium">Trades & Maintenance</span>
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500">Trades & Site Support</p>
              <h4 className="font-display mt-1 text-base font-bold text-slate-900">
                Supervised Site & Maintenance Helpers
              </h4>
              <p className="mt-1.5 text-sm text-slate-600">
                Vocational trainees and handy assistants paired directly with site supervisors.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
