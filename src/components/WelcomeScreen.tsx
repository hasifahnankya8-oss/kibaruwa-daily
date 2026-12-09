import { ArrowRight, Briefcase, UserCheck } from 'lucide-react';

interface WelcomeScreenProps {
  role: 'employee' | 'employer';
  fullName?: string;
  onContinue: () => void;
}

export function WelcomeScreen({ role, fullName, onContinue }: WelcomeScreenProps) {
  const isEmployee = role === 'employee';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] px-4 py-12 text-[#111827]">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-8 sm:p-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
          {isEmployee ? <UserCheck className="h-6 w-6" /> : <Briefcase className="h-6 w-6" />}
        </div>

        <p className="mt-6 text-xs font-semibold tracking-wide text-emerald-800">
          {isEmployee ? 'Employee Account Ready' : 'Employer Account Ready'}
          {fullName ? ` · ${fullName}` : ''}
        </p>

        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
          {isEmployee ? 'Welcome to KIBARUWA DAILY' : 'Welcome to kibaruwa, Employer'}
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
          {isEmployee
            ? "You're all set. Find work that fits your day."
            : 'Find reliable workers for today - fast.'}
        </p>

        <div className="mt-8 border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer sm:w-auto"
          >
            <span>{isEmployee ? 'See Daily Shifts' : 'Go to Dashboard'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
