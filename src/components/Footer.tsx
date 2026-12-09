import { AccountRole } from '../types/kibaruwa';

interface FooterProps {
  userRole?: AccountRole | null;
  isSignedIn?: boolean;
  isAdmin?: boolean;
  commissionPercent: number;
  onJumpToBoard: () => void;
  onOpenPostModal: () => void;
  onOpenAdminPortal?: () => void;
}

export function Footer({
  userRole,
  isSignedIn = false,
  isAdmin = false,
  commissionPercent,
  onJumpToBoard,
  onOpenPostModal,
  onOpenAdminPortal,
}: FooterProps) {
  const isEmployer = userRole === 'employer';
  const isEmployee = userRole === 'employee';
  const showAdminLink = (isAdmin || !isSignedIn) && Boolean(onOpenAdminPortal);

  return (
    <footer className="border-t border-slate-200 bg-white py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <a
              href="#top"
              className="font-display text-lg font-bold tracking-tight text-slate-900"
            >
              KIBARUWA DAILY
            </a>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Find Daily Income Today. Connecting workers and verified local employers across
              Kampala, Wakiso, and Entebbe for dignified daily wages.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Dispatch Desk · Plot 14 Jinja Road, Kampala · support@kibaruwadaily.ug
            </p>
          </div>

          <div className="flex flex-wrap gap-10 text-sm">
            {!isEmployer && (
              <div>
                <p className="font-semibold text-slate-900">For Employees</p>
                <ul className="mt-3 space-y-2 text-slate-600">
                  <li>
                    <button
                      type="button"
                      onClick={onJumpToBoard}
                      className="hover:text-slate-900 hover:underline underline-offset-4 cursor-pointer"
                    >
                      Browse Open Shifts
                    </button>
                  </li>
                  <li>
                    <a
                      href="#how-it-works"
                      className="hover:text-slate-900 hover:underline underline-offset-4"
                    >
                      ID & Mobile Money Setup
                    </a>
                  </li>
                  <li>
                    <a
                      href="#trust-payouts"
                      className="hover:text-slate-900 hover:underline underline-offset-4"
                    >
                      Commission & Payout Rules
                    </a>
                  </li>
                </ul>
              </div>
            )}

            {!isEmployee && (
              <div>
                <p className="font-semibold text-slate-900">For Employers</p>
                <ul className="mt-3 space-y-2 text-slate-600">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenPostModal}
                      className="hover:text-slate-900 hover:underline underline-offset-4 cursor-pointer"
                    >
                      Post a Daily Shift
                    </button>
                  </li>
                  <li>
                    <a
                      href="#trust-payouts"
                      className="hover:text-slate-900 hover:underline underline-offset-4"
                    >
                      Attendance & Commission Terms
                    </a>
                  </li>
                </ul>
              </div>
            )}

            {showAdminLink && (
              <div>
                <p className="font-semibold text-slate-900">Owner</p>
                <ul className="mt-3 space-y-2 text-slate-600">
                  <li>
                    <button
                      type="button"
                      onClick={onOpenAdminPortal}
                      className="font-medium text-emerald-800 hover:text-emerald-950 hover:underline underline-offset-4 cursor-pointer"
                    >
                      Admin Portal
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Kibaruwa Daily. All rights reserved.</p>
          <p>
            Transparent {commissionPercent}% Admin commission · Direct MTN MoMo & Airtel Money
            settlement
          </p>
        </div>
      </div>
    </footer>
  );
}
