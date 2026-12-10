import { Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { UserProfile } from '../types/kibaruwa';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  unreadAdminCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenAuthModal: () => void;
  onOpenMemberPortal: () => void;
  onOpenPostModal: () => void;
  onJumpToBoard: () => void;
  onJumpToPortal: () => void;
  onOpenAdminPortal: () => void;
}

export function Navbar({
  isSignedIn,
  isAdmin,
  userProfile,
  unreadAdminCount,
  theme,
  onToggleTheme,
  onOpenAuthModal,
  onOpenMemberPortal,
  onOpenPostModal,
  onJumpToBoard,
  onJumpToPortal,
  onOpenAdminPortal,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = userProfile?.role;
  const isEmployer = role === 'employer';
  const isEmployee = role === 'employee';
  const showAdminButton = isAdmin || !isSignedIn;

  const handleBoardClick = () => {
    setMobileMenuOpen(false);
    onJumpToBoard();
  };

  const primaryActionLabel = isSignedIn
    ? isAdmin && unreadAdminCount > 0
      ? `Admin Portal (${unreadAdminCount})`
      : isAdmin
      ? 'Admin Portal'
      : isEmployer
      ? 'Employer Dashboard'
      : isEmployee
      ? 'Employee Dashboard'
      : 'Complete Profile'
    : 'Sign In';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:gap-6 lg:px-8">
        <a
          href="#top"
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
        >
          KIBARUWA DAILY
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {!isEmployer && (
            <a
              href="#daily-board"
              onClick={(e) => {
                e.preventDefault();
                handleBoardClick();
              }}
              className="hover:text-slate-900 hover:underline hover:underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daily Shifts
            </a>
          )}

          {isEmployer && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPostModal();
              }}
              className="hover:text-slate-900 hover:underline hover:underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Post a Shift
            </button>
          )}

          {!isAdmin && (
            <a
              href="#/portal"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                onOpenMemberPortal();
              }}
              className="hover:text-slate-900 hover:underline hover:underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {isEmployer
                ? 'My Posted Shifts & Payments'
                : isEmployee
                ? 'My Applications & Earnings'
                : 'Sign In Portal'}
            </a>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          {showAdminButton && !isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdminPortal();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer md:text-sm"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={isSignedIn ? onJumpToPortal : onOpenAuthModal}
            className={`hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 md:px-4 md:text-sm ${
              isAdmin
                ? 'bg-[#0F1E17] hover:bg-slate-900 focus-visible:outline-slate-900'
                : 'bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-emerald-700'
            }`}
          >
            {isAdmin && <ShieldCheck className="h-4 w-4 text-emerald-300" />}
            <span>{primaryActionLabel}</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            {!isEmployer && (
              <button
                type="button"
                onClick={handleBoardClick}
                className="py-2 text-left hover:text-slate-900 cursor-pointer"
              >
                Daily Shifts
              </button>
            )}

            {isEmployer && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPostModal();
                }}
                className="py-2 text-left hover:text-slate-900 cursor-pointer"
              >
                Post a Shift
              </button>
            )}

            {!isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenMemberPortal();
                }}
                className="py-2 text-left hover:text-slate-900 cursor-pointer"
              >
                {isEmployer
                  ? 'My Posted Shifts & Payments'
                  : isEmployee
                  ? 'My Applications & Earnings'
                  : 'Sign In Portal'}
              </button>
            )}

            {showAdminButton && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdminPortal();
                }}
                className="inline-flex items-center gap-2 py-2 text-left font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{isAdmin ? 'Admin Portal' : 'Admin'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (isSignedIn) {
                  onJumpToPortal();
                } else {
                  onOpenAuthModal();
                }
              }}
              className={`mt-2 w-full rounded-lg px-4 py-3 text-center text-sm font-semibold text-white cursor-pointer sm:hidden ${
                isAdmin ? 'bg-[#0F1E17] hover:bg-slate-900' : 'bg-emerald-700 hover:bg-emerald-800'
              }`}
            >
              {primaryActionLabel}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
