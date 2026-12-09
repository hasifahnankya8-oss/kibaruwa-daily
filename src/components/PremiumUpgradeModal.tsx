import { Zap, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { UserProfile } from '../types/kibaruwa';

interface PremiumUpgradeModalProps {
  isOpen: boolean;
  userProfile: UserProfile | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirmUpgrade: (paymentPhone: string, planName: string) => Promise<void>;
}

export function PremiumUpgradeModal({
  isOpen,
  userProfile,
  isSubmitting,
  onClose,
  onConfirmUpgrade,
}: PremiumUpgradeModalProps) {
  const [paymentPhone, setPaymentPhone] = useState(userProfile?.phoneNumber ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (userProfile?.phoneNumber) {
      setPaymentPhone(userProfile.phoneNumber);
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

  if (!isOpen || !userProfile) return null;

  const isEmployer = userProfile.role === 'employer';
  const planName = isEmployer
    ? 'Express 5-Min Worker Dispatch (UGX 5,000)'
    : 'Priority Youth Placement (UGX 5,000)';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[+\d\s-]{9,20}$/.test(paymentPhone.trim())) {
      setError('Enter a valid MTN MoMo or Airtel Money number.');
      return;
    }
    setError('');
    await onConfirmUpgrade(paymentPhone.trim(), planName);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-amber-700">Kibaruwa Priority Upgrade</p>
            <h3 id="premium-modal-title" className="font-display mt-1 text-xl font-bold text-slate-900">
              {isEmployer
                ? 'Get a Verified Worker in 5 Minutes'
                : 'Upgrade to Priority Youth Placement'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close upgrade modal"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-700" />
              <span className="text-sm font-bold text-slate-900">{planName}</span>
            </div>
            <span className="font-mono-tabular text-lg font-bold text-slate-900">UGX 5,000</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {isEmployer
              ? 'Marks your shifts as Express 5-Min Dispatch so nearby verified employees receive immediate priority alerts and arrive fast.'
              : 'Highlights your applications to hiring employers and sends instant priority alerts whenever new daily shifts open near you.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="premium-phone" className="block text-xs font-semibold text-slate-700">
              Mobile Money Number for UGX 5,000 Payment
            </label>
            <input
              id="premium-phone"
              type="tel"
              value={paymentPhone}
              onChange={(e) => setPaymentPhone(e.target.value)}
              placeholder="0772 123 456"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              required
            />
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
              disabled={isSubmitting}
              className="rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Activating Premium...' : 'Pay UGX 5,000 & Upgrade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
