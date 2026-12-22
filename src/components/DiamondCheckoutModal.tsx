import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gem,
  Loader2,
  LogIn,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { isValidPaymentReference, sanitizePaymentReference } from '../game/onlineRules';
import { formatNpr } from '../game/rules';
import type {
  DiamondPackItem,
  PaymentGatewayConfig,
  PaymentMethod,
  PaymentOrderRecord,
} from '../game/types';

interface DiamondCheckoutModalProps {
  open: boolean;
  pack: DiamondPackItem | null;
  isSignedIn: boolean;
  paymentConfig: PaymentGatewayConfig;
  authBusy: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSubmitEsewaGateway: (packId: string) => Promise<void>;
  onSubmitManualOrder: (
    packId: string,
    method: PaymentMethod,
    referenceId: string,
    senderInfo: string
  ) => Promise<PaymentOrderRecord>;
}

const CopyFieldButton: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!value) return;
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className="touch-manipulation inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-sky-200 border border-white/10 active:scale-95 transition-transform shrink-0"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
};

export const DiamondCheckoutModal: React.FC<DiamondCheckoutModalProps> = ({
  open,
  pack,
  isSignedIn,
  paymentConfig,
  authBusy,
  onClose,
  onSignIn,
  onSubmitEsewaGateway,
  onSubmitManualOrder,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('esewa');
  const [referenceId, setReferenceId] = useState('');
  const [senderInfo, setSenderInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<PaymentOrderRecord | null>(null);

  useEffect(() => {
    if (open) {
      setMethod('esewa');
      setReferenceId('');
      setSenderInfo('');
      setError(null);
      setSubmittedOrder(null);
      setSubmitting(false);
    }
  }, [open, pack?.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open || !pack) return null;

  const handleGatewayPay = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmitEsewaGateway(pack.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not connect to eSewa right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanRef = sanitizePaymentReference(referenceId);
    if (!isValidPaymentReference(cleanRef)) {
      setError('Enter a valid transaction reference ID (4–64 letters/numbers, e.g. 00A8X2B).');
      return;
    }
    setSubmitting(true);
    try {
      const order = await onSubmitManualOrder(pack.id, method, cleanRef, senderInfo);
      setSubmittedOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-heading"
        data-testid="diamond-checkout-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md max-h-[92dvh] flex-col overflow-hidden rounded-[26px] bg-[#0f172a] border-[3px] border-cyan-400 text-white shadow-[0_24px_64px_rgba(2,6,23,0.92)]"
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5"
          style={{
            background: 'linear-gradient(135deg, #083344 0%, #0f172a 60%, #1e1b4b 100%)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]">
              <Gem className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="checkout-heading" className="font-display text-base sm:text-lg font-extrabold leading-tight truncate">
                {pack.name} · +{pack.diamonds} ♦
              </h3>
              <p className="font-mono-num text-xs sm:text-sm font-extrabold text-emerald-300">
                {formatNpr(pack.priceNpr)} (Real Money)
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Checkout"
            onClick={onClose}
            className="touch-manipulation flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/15 active:scale-95 transition-transform"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {submittedOrder ? (
            <div className="text-center space-y-3.5 py-2" data-testid="order-success-view">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-display text-xl font-extrabold text-white">Order Submitted!</h4>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  We received your{' '}
                  <strong className="text-emerald-300">
                    {submittedOrder.paymentMethod === 'esewa' ? 'eSewa' : 'Bank Transfer'}
                  </strong>{' '}
                  reference. Once verified, <strong className="text-cyan-300">+{submittedOrder.diamonds} Diamonds</strong> will be added to your account automatically.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-left text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Order ID</span>
                  <span className="font-mono-num font-bold text-white truncate">{submittedOrder.orderId}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Reference</span>
                  <span className="font-mono-num font-bold text-cyan-300 truncate">{submittedOrder.referenceId}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Amount</span>
                  <span className="font-mono-num font-bold text-emerald-300">{formatNpr(submittedOrder.amountNpr)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Status</span>
                  <span className="font-bold text-amber-300">Pending Verification</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="touch-manipulation w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-extrabold border-2 border-slate-950 shadow-[0_3px_0_#0f172a] active:scale-95 transition-transform"
              >
                Done
              </button>
            </div>
          ) : !isSignedIn ? (
            <div className="text-center space-y-4 py-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 border-2 border-amber-400/50 text-amber-300">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-display text-lg font-extrabold text-white">
                  Sign in Required for Real Payments
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Please sign in with Google before paying via <strong className="text-emerald-300">eSewa</strong> or{' '}
                  <strong className="text-sky-300">Bank Transfer</strong> so your purchased Diamonds are permanently tied to your account.
                </p>
              </div>
              <button
                type="button"
                data-testid="checkout-signin-btn"
                disabled={authBusy}
                onClick={onSignIn}
                className="touch-manipulation inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 px-5 py-3 font-display text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] active:scale-95 transition-transform"
              >
                {authBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Payment Method Tabs */}
              <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Payment method">
                <button
                  type="button"
                  role="tab"
                  data-testid="pay-method-esewa"
                  aria-selected={method === 'esewa'}
                  onClick={() => {
                    setMethod('esewa');
                    setError(null);
                  }}
                  className={`touch-manipulation flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-display font-extrabold border-2 transition-colors ${
                    method === 'esewa'
                      ? 'bg-[#60bb46] text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                      : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>eSewa</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="pay-method-bank"
                  aria-selected={method === 'bank_transfer'}
                  onClick={() => {
                    setMethod('bank_transfer');
                    setError(null);
                  }}
                  className={`touch-manipulation flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-display font-extrabold border-2 transition-colors ${
                    method === 'bank_transfer'
                      ? 'bg-sky-400 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                      : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Bank Transfer</span>
                </button>
              </div>

              {method === 'esewa' ? (
                <div className="space-y-3.5">
                  {paymentConfig.esewaGatewayEnabled && (
                    <div className="rounded-2xl bg-[#60bb46]/15 border border-[#60bb46]/50 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-emerald-200">
                          Instant eSewa Checkout ({paymentConfig.esewaEnv === 'prod' ? 'Live' : 'Sandbox'})
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        data-testid="esewa-gateway-pay-btn"
                        onClick={() => void handleGatewayPay()}
                        className="touch-manipulation flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#60bb46] hover:bg-[#52a73a] disabled:opacity-60 px-4 py-2.5 font-display text-sm font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] active:scale-95 transition-transform"
                      >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                        <span>Pay {formatNpr(pack.priceNpr)} with eSewa</span>
                      </button>
                    </div>
                  )}

                  <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 space-y-2 text-xs">
                    <div className="font-display font-extrabold text-emerald-300 text-xs uppercase tracking-wider">
                      eSewa Direct Transfer Details
                    </div>
                    {paymentConfig.esewaDisplayId ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-slate-400 block text-[11px]">eSewa ID</span>
                            <span className="font-mono-num font-bold text-white text-sm">
                              {paymentConfig.esewaDisplayId}
                            </span>
                          </div>
                          <CopyFieldButton value={paymentConfig.esewaDisplayId} label="eSewa ID" />
                        </div>
                        {paymentConfig.esewaAccountName && (
                          <div>
                            <span className="text-slate-400 block text-[11px]">Account Name</span>
                            <span className="font-bold text-white">{paymentConfig.esewaAccountName}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-slate-300 leading-relaxed">
                        Send <strong className="text-emerald-300">{formatNpr(pack.priceNpr)}</strong> via eSewa (configure <code className="text-cyan-200">ESEWA_MERCHANT_ID</code> / merchant keys in Secrets to display your live eSewa ID &amp; enable instant checkout).
                      </p>
                    )}
                    <div className="pt-1 border-t border-white/10 flex justify-between text-xs">
                      <span className="text-slate-400">Amount to send</span>
                      <span className="font-mono-num font-extrabold text-emerald-300">
                        {formatNpr(pack.priceNpr)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 space-y-2.5 text-xs">
                  <div className="font-display font-extrabold text-sky-300 text-xs uppercase tracking-wider">
                    Bank Transfer Details (Nepal)
                  </div>
                  {paymentConfig.bankConfigured ? (
                    <div className="space-y-2">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Bank Name</span>
                        <span className="font-bold text-white text-sm">{paymentConfig.bankName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Account Holder</span>
                        <span className="font-bold text-white text-sm">{paymentConfig.bankAccountName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-slate-400 block text-[11px]">Account Number</span>
                          <span className="font-mono-num font-bold text-white text-sm">
                            {paymentConfig.bankAccountNumber}
                          </span>
                        </div>
                        <CopyFieldButton value={paymentConfig.bankAccountNumber} label="Account Number" />
                      </div>
                      {paymentConfig.bankBranch && (
                        <div>
                          <span className="text-slate-400 block text-[11px]">Branch</span>
                          <span className="font-bold text-white">{paymentConfig.bankBranch}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-300 leading-relaxed">
                      Transfer <strong className="text-sky-300">{formatNpr(pack.priceNpr)}</strong> via mobile banking / ConnectIPS (configure <code className="text-cyan-200">BANK_NAME</code>, <code className="text-cyan-200">BANK_ACCOUNT_NAME</code>, and <code className="text-cyan-200">BANK_ACCOUNT_NUMBER</code> in Secrets to display your live bank account here).
                    </p>
                  )}
                  <div className="pt-1 border-t border-white/10 flex justify-between text-xs">
                    <span className="text-slate-400">Amount to transfer</span>
                    <span className="font-mono-num font-extrabold text-sky-300">{formatNpr(pack.priceNpr)}</span>
                  </div>
                </div>
              )}

              {/* Verification Form */}
              <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-3">
                <div>
                  <label
                    htmlFor="payment-ref-input"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                  >
                    {method === 'esewa' ? 'eSewa Reference Code *' : 'Bank Voucher / Ref ID *'}
                  </label>
                  <input
                    id="payment-ref-input"
                    data-testid="payment-reference-input"
                    type="text"
                    required
                    maxLength={64}
                    value={referenceId}
                    onChange={(e) => setReferenceId(e.target.value)}
                    placeholder={method === 'esewa' ? 'e.g. 00A8X92K' : 'e.g. IPS-928374'}
                    className="w-full rounded-xl bg-slate-900 border-2 border-slate-700 focus:border-cyan-400 px-3 py-2.5 text-sm font-mono-num font-bold text-white outline-none placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="payment-sender-input"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                  >
                    Sender Name / Phone (optional)
                  </label>
                  <input
                    id="payment-sender-input"
                    type="text"
                    maxLength={80}
                    value={senderInfo}
                    onChange={(e) => setSenderInfo(e.target.value)}
                    placeholder={method === 'esewa' ? 'e.g. 98XXXXXXXX' : 'e.g. Ram / Nabil Bank'}
                    className="w-full rounded-xl bg-slate-900 border-2 border-slate-700 focus:border-cyan-400 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="submit-payment-order-btn"
                  className="touch-manipulation flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 px-4 py-3 font-display text-sm sm:text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] active:scale-95 transition-transform"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    Submit {method === 'esewa' ? 'eSewa' : 'Bank'} Payment ({formatNpr(pack.priceNpr)})
                  </span>
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Diamonds are credited after payment verification.</span>
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
