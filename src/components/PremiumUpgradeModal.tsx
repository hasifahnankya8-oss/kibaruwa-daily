import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ImagePlus,
  Smartphone,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  MobileMoneyNetwork,
  MobileMoneyTransaction,
  UserProfile,
} from '../types/kibaruwa';

export const MOMO_MERCHANT_NUMBERS = {
  MTN: { label: 'MTN MoMo', number: '0776964533', name: 'Nankya Hasifah' },
  Airtel: { label: 'Airtel Money', number: '0748308731', name: 'Nankya Hasifah' },
} as const;

interface PremiumPlanOption {
  id: string;
  label: string;
  amount: number;
  durationLabel: string;
  summary: string;
}

function getPlansForRole(isEmployer: boolean): PremiumPlanOption[] {
  if (isEmployer) {
    return [
      {
        id: 'employer_daily',
        label: 'Express 5-Min Dispatch (Daily)',
        amount: 5000,
        durationLabel: '1 Day',
        summary: 'Priority worker alerts for today’s urgent shift.',
      },
      {
        id: 'employer_weekly',
        label: 'Express Dispatch (Weekly)',
        amount: 15000,
        durationLabel: '7 Days',
        summary: 'Fast worker matching for all shifts posted this week.',
      },
      {
        id: 'employer_monthly',
        label: 'Express Dispatch Pro (Monthly)',
        amount: 45000,
        durationLabel: '30 Days',
        summary: 'Unlimited express worker dispatch for an entire month.',
      },
    ];
  }
  return [
    {
      id: 'worker_daily',
      label: 'Priority Youth Placement (Daily)',
      amount: 5000,
      durationLabel: '1 Day',
      summary: 'Highlights your profile and shift applications today.',
    },
    {
      id: 'worker_weekly',
      label: 'Priority Placement (Weekly)',
      amount: 15000,
      durationLabel: '7 Days',
      summary: 'Top-of-list placement & instant shift alerts for 7 days.',
    },
    {
      id: 'worker_monthly',
      label: 'Priority Pro Pass (Monthly)',
      amount: 45000,
      durationLabel: '30 Days',
      summary: 'Full 30-day priority visibility to all Kampala employers.',
    },
  ];
}

function formatUgx(val: number): string {
  return `UGX ${Math.round(val).toLocaleString('en-US')}`;
}

async function compressScreenshotToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload an image screenshot (JPG, PNG, or WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large. Please choose a screenshot under 10 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the screenshot file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process screenshot image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.72;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 360000 && quality > 0.3) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 395000) {
          reject(new Error('Screenshot file is still too large after compression.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface PremiumUpgradeModalProps {
  isOpen: boolean;
  userProfile: UserProfile | null;
  userTransactions: MobileMoneyTransaction[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitPaymentProof: (data: {
    plan: string;
    amount: number;
    payment_method: MobileMoneyNetwork;
    payer_phone: string;
    momo_transaction_id: string;
    screenshot_url: string;
  }) => Promise<boolean>;
}

export function PremiumUpgradeModal({
  isOpen,
  userProfile,
  userTransactions,
  isSubmitting,
  onClose,
  onSubmitPaymentProof,
}: PremiumUpgradeModalProps) {
  const isEmployer = userProfile?.role === 'employer';
  const plans = useMemo(() => getPlansForRole(isEmployer), [isEmployer]);

  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0].id);
  const [network, setNetwork] = useState<MobileMoneyNetwork>('MTN');
  const [payerPhone, setPayerPhone] = useState(userProfile?.phoneNumber ?? '');
  const [momoTransactionId, setMomoTransactionId] = useState('');
  const [amountInput, setAmountInput] = useState(String(plans[0].amount));
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedPlanId(plans[0].id);
    setAmountInput(String(plans[0].amount));
  }, [plans]);

  useEffect(() => {
    if (userProfile?.phoneNumber) {
      setPayerPhone(userProfile.phoneNumber);
    }
  }, [userProfile?.phoneNumber]);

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

  const chosenPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];
  const latestTx = userTransactions[0] ?? null;

  const handlePlanChange = (plan: PremiumPlanOption) => {
    setSelectedPlanId(plan.id);
    setAmountInput(String(plan.amount));
    setError('');
  };

  const handleScreenshotChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessingImage(true);
    try {
      const compressed = await compressScreenshotToDataUrl(file);
      setScreenshotUrl(compressed);
      setScreenshotName(file.name);
    } catch (err) {
      setScreenshotUrl('');
      setScreenshotName('');
      setError(err instanceof Error ? err.message : 'Unable to process screenshot.');
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput);

    if (!/^[+\d\s-]{9,20}$/.test(payerPhone.trim())) {
      setError('Enter the valid MTN or Airtel phone number used to send payment.');
      return;
    }
    if (momoTransactionId.trim().length < 4) {
      setError('Enter the Transaction ID / Reference from your Mobile Money SMS.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 5000 || numericAmount > 500000) {
      setError('Enter a valid Mobile Money amount (minimum UGX 5,000).');
      return;
    }
    if (!screenshotUrl) {
      setError('Please upload a screenshot of your Mobile Money confirmation SMS.');
      return;
    }

    setError('');
    const ok = await onSubmitPaymentProof({
      plan: chosenPlan.label,
      amount: Math.round(numericAmount),
      payment_method: network,
      payer_phone: payerPhone.trim(),
      momo_transaction_id: momoTransactionId.trim(),
      screenshot_url: screenshotUrl,
    });

    if (ok) {
      setMomoTransactionId('');
      setScreenshotUrl('');
      setScreenshotName('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-amber-700">
              Mobile Money + Admin Verification
            </p>
            <h3 id="premium-modal-title" className="font-display mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              Upgrade to Premium
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close upgrade modal"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Latest Transaction Status Banner */}
        {latestTx && (
          <div
            className={`mt-4 rounded-xl border p-3.5 text-xs ${
              latestTx.status === 'approved'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : latestTx.status === 'rejected'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {latestTx.status === 'approved' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : latestTx.status === 'rejected' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              ) : (
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  Latest Payment Status:{' '}
                  <span className="uppercase">{latestTx.status}</span> · {latestTx.plan}
                </p>
                <p className="font-mono-tabular mt-0.5">
                  {latestTx.payment_method} · {formatUgx(latestTx.amount)} · Ref:{' '}
                  {latestTx.momo_transaction_id}
                </p>
                {latestTx.status === 'pending' && (
                  <p className="mt-1">
                    Waiting for Admin to confirm your Mobile Money payment before Premium is
                    activated.
                  </p>
                )}
                {latestTx.status === 'rejected' && (
                  <p className="mt-1 font-semibold">
                    {latestTx.rejection_reason || 'Payment not confirmed, contact support'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Choose a Plan */}
        <div className="mt-5">
          <p className="text-xs font-semibold text-slate-700">1. Choose a Premium Plan</p>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {plans.map((plan) => {
              const selected = plan.id === chosenPlan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => handlePlanChange(plan)}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-emerald-700 bg-emerald-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-emerald-800">
                        {plan.durationLabel}
                      </span>
                      <Zap
                        className={`h-3.5 w-3.5 ${
                          selected ? 'text-amber-600' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-900">{plan.label}</p>
                  </div>
                  <p className="font-mono-tabular mt-2 text-sm font-bold text-slate-900">
                    {formatUgx(plan.amount)}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-slate-600">{chosenPlan.summary}</p>
        </div>

        {/* Step 2: Payment Instructions */}
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
          <div className="flex items-start gap-2.5">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
            <div className="w-full space-y-2.5">
              <p className="text-xs font-bold text-amber-950 leading-relaxed">
                Send {formatUgx(chosenPlan.amount)} to MTN 0776964533 OR Airtel 0748308731 - Name:
                Nankya Hasifah. Use MTN MoMo or Airtel Money.
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-amber-200 bg-white p-2.5">
                  <p className="font-bold text-slate-900">{MOMO_MERCHANT_NUMBERS.MTN.label}</p>
                  <p className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900">
                    {MOMO_MERCHANT_NUMBERS.MTN.number}
                  </p>
                  <p className="text-slate-600">Name: {MOMO_MERCHANT_NUMBERS.MTN.name}</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-white p-2.5">
                  <p className="font-bold text-slate-900">{MOMO_MERCHANT_NUMBERS.Airtel.label}</p>
                  <p className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900">
                    {MOMO_MERCHANT_NUMBERS.Airtel.number}
                  </p>
                  <p className="text-slate-600">Name: {MOMO_MERCHANT_NUMBERS.Airtel.name}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Step 3: Payment Proof Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <p className="text-xs font-semibold text-slate-700">
            2. Submit Your Mobile Money Confirmation Details
          </p>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Which network did you use?
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              {(['MTN', 'Airtel'] as MobileMoneyNetwork[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setNetwork(item)}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    network === item
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item === 'MTN' ? 'MTN MoMo (0776964533)' : 'Airtel Money (0748308731)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="momo-payer-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                Phone Number Used to Pay
              </label>
              <input
                id="momo-payer-phone"
                type="tel"
                value={payerPhone}
                onChange={(e) => setPayerPhone(e.target.value)}
                placeholder="0772 123 456"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>

            <div>
              <label htmlFor="momo-amount" className="block text-xs font-semibold text-slate-700">
                Amount Sent (UGX)
              </label>
              <input
                id="momo-amount"
                type="number"
                min={5000}
                max={500000}
                step={500}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="momo-tx-id" className="block text-xs font-semibold text-slate-700">
              Transaction ID / Reference from MoMo SMS
            </label>
            <input
              id="momo-tx-id"
              type="text"
              maxLength={80}
              value={momoTransactionId}
              onChange={(e) => setMomoTransactionId(e.target.value)}
              placeholder="e.g. MP260415.1045.A12345"
              className="font-mono-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              required
            />
          </div>

          <div>
            <label
              htmlFor="momo-screenshot-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Screenshot of MoMo Confirmation SMS
            </label>
            <label
              htmlFor="momo-screenshot-input"
              className="mt-1.5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8F9FA] px-4 py-4 text-center hover:border-emerald-700"
            >
              {processingImage ? (
                <span className="text-xs font-medium text-slate-600">
                  Processing screenshot...
                </span>
              ) : screenshotUrl ? (
                <div className="w-full space-y-2">
                  <img
                    src={screenshotUrl}
                    alt="Mobile Money confirmation screenshot preview"
                    className="mx-auto max-h-40 rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{screenshotName || 'Screenshot attached'} — Tap to replace</span>
                  </p>
                </div>
              ) : (
                <>
                  <ImagePlus className="h-6 w-6 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-700">
                    Tap to upload Mobile Money SMS screenshot
                  </span>
                  <span className="text-[11px] text-slate-500">JPG, PNG, or WebP</span>
                </>
              )}
              <input
                id="momo-screenshot-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/*"
                onChange={handleScreenshotChange}
                className="sr-only"
              />
            </label>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            No automatic activation: your submission starts as <strong>Pending</strong> until
            Admin verifies the Mobile Money SMS on their phone and clicks Approve.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || processingImage}
              className="rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Submitting Proof...' : 'Submit Payment for Approval'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
