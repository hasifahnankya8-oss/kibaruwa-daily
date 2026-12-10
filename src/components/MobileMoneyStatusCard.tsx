import { AlertTriangle, CheckCircle2, Clock, Smartphone, Zap } from 'lucide-react';
import { MobileMoneyTransaction } from '../types/kibaruwa';

interface MobileMoneyStatusCardProps {
  transactions: MobileMoneyTransaction[];
  isPremium: boolean;
  isSuspended?: boolean;
  onOpenPremiumModal: () => void;
}

function formatUgx(val: number): string {
  return `UGX ${Math.round(val).toLocaleString('en-US')}`;
}

export function MobileMoneyStatusCard({
  transactions,
  isPremium,
  isSuspended = false,
  onOpenPremiumModal,
}: MobileMoneyStatusCardProps) {
  if (transactions.length === 0) return null;

  const latestTx = transactions[0];

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-emerald-700 shrink-0" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Premium Upgrade Mobile Money Status ({transactions.length})
          </h2>
        </div>

        {!isPremium && !isSuspended && (
          <button
            type="button"
            onClick={onOpenPremiumModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>
              {latestTx.status === 'rejected'
                ? 'Submit New Payment Proof'
                : 'Upgrade to Premium'}
            </span>
          </button>
        )}
      </div>

      <div className="space-y-4 p-5">
        {!isPremium && latestTx.status === 'pending' && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Status: Pending Admin Approval</p>
              <p className="mt-0.5 leading-relaxed">
                Your {latestTx.payment_method} submission ({latestTx.momo_transaction_id}) is waiting
                for Admin to confirm the Mobile Money SMS before activating Premium.
              </p>
            </div>
          </div>
        )}

        {!isPremium && latestTx.status === 'rejected' && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <div>
              <p className="font-bold">Status: Rejected — Payment not confirmed, contact support</p>
              <p className="mt-0.5 leading-relaxed">
                Transaction {latestTx.momo_transaction_id} was not confirmed. Premium has not been
                activated. Double-check your Mobile Money SMS and contact support or submit a new
                payment proof.
              </p>
            </div>
          </div>
        )}

        {(isPremium || latestTx.status === 'approved') && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <p className="font-bold">Status: Approved — Premium Active</p>
              <p className="mt-0.5">
                Admin confirmed your Mobile Money payment and activated Premium on your account.
              </p>
            </div>
          </div>
        )}

        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {transactions.map((tx) => (
            <li
              key={tx.id}
              className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 break-words">{tx.plan}</p>
                <p className="font-mono-tabular mt-0.5 text-xs text-slate-600 break-all">
                  {tx.payment_method === 'MTN' ? 'MTN MoMo' : 'Airtel Money'} ·{' '}
                  {formatUgx(tx.amount)} · Phone: {tx.payer_phone} · Ref: {tx.momo_transaction_id}
                </p>
                {tx.status === 'rejected' && (
                  <p className="mt-1 text-xs font-semibold text-red-700">
                    {tx.rejection_reason || 'Payment not confirmed, contact support'}
                  </p>
                )}
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  tx.status === 'approved'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : tx.status === 'rejected'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {tx.status === 'approved'
                  ? 'Approved'
                  : tx.status === 'rejected'
                  ? 'Rejected'
                  : 'Pending'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
