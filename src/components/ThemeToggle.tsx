import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  variant?: 'default' | 'dark-surface';
}

export function ThemeToggle({ theme, onToggle, variant = 'default' }: ThemeToggleProps) {
  const isDark = theme === 'dark';

  const baseClass =
    variant === 'dark-surface'
      ? 'border-emerald-800 bg-emerald-950/60 text-slate-200 hover:bg-emerald-900/60'
      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#192721] dark:text-slate-100 dark:hover:bg-[#22342C]';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:text-sm ${baseClass}`}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 text-amber-400 shrink-0" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-slate-700 shrink-0" />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
