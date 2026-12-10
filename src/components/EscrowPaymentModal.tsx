import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Lock,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  BookingRecord,
  JobPayment,
  MobileMoneyNetwork,
  UserProfile,
} from '../types/kibaruwa';
import { compressScreenshotToDataUrl } from '../utils/imageCompression';
import { MOMO_MERCHANT_NUMBERS } from './PremiumUpgradeModal';

interface EscrowPaymentModalProps {
  booking: BookingRecord | null;
  existingPayment?: JobPayment | null;
  userProfile: UserProfile | null;
  commissionPercent: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitEscrowProof: (data: {
    booking: BookingRecord;
    payment_method: MobileMoneyNetwork;
    payer_phone: string;
    employer_momo_id: string;
    screenshot_url: string;
  }) => Promise<boolean>;
}

function formatUgx(val: number): string {
  return `UGX ${Math.round(val).toLocaleString('en-US')}`;
}

export function EscrowPaymentModal({
  booking,
  existingPayment,
  userProfile,
  commissionPercent,
  isSubmitting,
  onClose,
  onSubmitEscrowProof,
}: EscrowPaymentModalProps) {
  const [network, setNetwork] = useState<MobileMoneyNetwork>('MTN');
  const [payerPhone, setPayerPhone] = useState(userProfile?.phoneNumber ?? '');
  const [momoTxId, setMomoTxId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (userProfile?.phoneNumber) {
      setPayerPhone(userProfile.phoneNumber);
    }
    setMomoTxId('');
    setScreenshotUrl('');
    setScreenshotName('');
    setError('');
  }, [booking, userProfile?.phoneNumber]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (booking) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [booking, onClose]);

  if (!booking) return null;

  const rate = booking.commissionPercent ?? commissionPercent;
  const totalAmount = booking.totalEmployerPayUgx;
  const estCommission = Math.round((totalAmount * rate) / 100);
  const estWorkerPay = Math.max(0, totalAmount - estCommission);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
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
    if (!/^[+\d\s-]{9,20}$/.test(payerPhone.trim())) {
      setError('Enter the valid MTN or Airtel phone number used to send payment.');
      return;
    }
    if (momoTxId.trim().length < 4) {
      setError('Enter the Transaction ID / Reference from your Mobile Money SMS.');
      return;
    }
    if (!screenshotUrl) {
      setError('Please upload a screenshot of your Mobile Money confirmation SMS.');
      return;
    }

    setError('');
    const ok = await onSubmitEscrowProof({
      booking,
      payment_method: network,
      payer_phone: payerPhone.trim(),
      employer_momo_id: momoTxId.trim(),
      screenshot_url: screenshotUrl,
    });

    if (ok) {
      setMomoTxId('');
      setScreenshotUrl('');
      setScreenshotName('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="escrow-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <Lock className="h-3.5 w-3.5" />
              <span>Escrow Hire Payment · {booking.shiftTitle}</span>
            </div>
            <h3 id="escrow-modal-title" className="font-display mt-1 text-lg sm:text-xl font-bold text-slate-900">
              Pay Full Job Escrow ({formatUgx(totalAmount)})
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Worker: <strong>{booking.employeeName}</strong>
              {booking.employeePhone ? (
                <>
                  {' '}
                  · <span className="font-mono-tabular">{booking.employeePhone}</span>
                </>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close escrow payment dialog"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {existingPayment?.status === 'rejected' && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <div>
                <p className="font-bold">Previous Escrow Proof Rejected</p>
                <p className="mt-0.5">
                  {existingPayment.rejection_reason ||
                    'Payment not confirmed. Verify your Mobile Money SMS and upload valid proof.'}
                </p>
              </div>
            </div>
          )}

          {/* Escrow Hold & Commission Explanation */}
          <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
            <p className="text-xs font-semibold text-slate-800">How Escrow + Commission Works</p>
            <dl className="mt-2.5 space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <dt>Full Escrow Amount You Pay Now</dt>
                <dd className="font-mono-tabular font-bold text-slate-900">
                  {formatUgx(totalAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <dt>Kibaruwa Commission ({rate}% after job confirmed)</dt>
                <dd className="font-mono-tabular font-semibold text-amber-800">
                  {formatUgx(estCommission)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-slate-800">
                <dt>Worker Receives ({100 - rate}% after you confirm Job Done)</dt>
                <dd className="font-mono-tabular font-semibold text-emerald-800">
                  {formatUgx(estWorkerPay)}
                </dd>
              </div>
            </dl>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
              Admin holds the full payment safely first. The worker is paid only after they mark
              &ldquo;Job Done&rdquo; and you click &ldquo;Confirm Job Done&rdquo;.
            </p>
          </div>

          {/* Mobile Money Instructions */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
              <div className="space-y-2 text-xs text-emerald-950">
                <p className="font-bold leading-relaxed">
                  Send {formatUgx(totalAmount)} to MTN 0776964533 OR Airtel 0748308731 - Name: Nankya
                  Hasifah. Use MTN MoMo or Airtel Money.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-white p-2.5">
                    <p className="font-semibold text-slate-900">MTN MoMo</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900">
                      {MOMO_MERCHANT_NUMBERS.MTN.number}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Name: {MOMO_MERCHANT_NUMBERS.MTN.name}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-white p-2.5">
                    <p className="font-semibold text-slate-900">Airtel Money</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900">
                      {MOMO_MERCHANT_NUMBERS.Airtel.number}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Name: {MOMO_MERCHANT_NUMBERS.Airtel.name}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Which Network Did You Use?
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['MTN', 'Airtel'] as MobileMoneyNetwork[]).map((net) => {
                  const active = network === net;
                  return (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setNetwork(net)}
                      className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {net === 'MTN' ? 'MTN MoMo' : 'Airtel Money'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="escrow-payer-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Phone Number Used to Pay
                </label>
                <input
                  id="escrow-payer-phone"
                  type="tel"
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="0772 123 456"
                  className="font-mono-tabular mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </div>
              <div>
                <label
                  htmlFor="escrow-amount"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Full Agreed Escrow Amount (UGX)
                </label>
                <input
                  id="escrow-amount"
                  type="text"
                  readOnly
                  value={formatUgx(totalAmount)}
                  className="font-mono-tabular mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="escrow-momo-id"
                className="block text-xs font-semibold text-slate-700"
              >
                MoMo Transaction ID / Reference (from SMS)
              </label>
              <input
                id="escrow-momo-id"
                type="text"
                required
                value={momoTxId}
                onChange={(e) => setMomoTxId(e.target.value)}
                placeholder="e.g. MP261210.1422.A98311"
                className="font-mono-tabular mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Upload Screenshot of MoMo Confirmation
              </label>
              <label className="mt-1 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-[#F8F9FA] px-4 py-4 text-center hover:border-emerald-700 hover:bg-emerald-50/30 transition-colors cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                {processingImage ? (
                  <p className="text-xs font-medium text-slate-600">Compressing screenshot...</p>
                ) : screenshotUrl ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    <img
                      src={screenshotUrl}
                      alt="Escrow MoMo screenshot preview"
                      className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Screenshot Ready</span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{screenshotName}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                      <Upload className="h-3 w-3" />
                      Change
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <ImagePlus className="mx-auto h-5 w-5 text-slate-500" />
                    <p className="text-xs font-semibold text-slate-800">
                      Click to upload MoMo confirmation screenshot
                    </p>
                    <p className="text-[11px] text-slate-500">JPG, PNG, or WebP from your phone</p>
                  </div>
                )}
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Pay Later
              </button>
              <button
                type="submit"
                disabled={isSubmitting || processingImage}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {isSubmitting ? 'Submitting Escrow Proof...' : 'Submit Escrow Payment Proof'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
