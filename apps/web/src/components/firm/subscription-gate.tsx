'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CircleAlert,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  billingApi,
  loadRazorpayScript,
  openRazorpayOrderCheckout,
} from '@/lib/billing-api';
import { useAuthStore } from '@/lib/auth-store';
import { extractApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { PlanCode, PlanDto } from '@fin-bridge/types';

interface SubscriptionGateProps {
  children: ReactNode;
}

/**
 * Wraps firm dashboard routes. When the firm's subscription is anything other
 * than ACTIVE, renders a non-dismissable premium payment modal that drives the
 * Razorpay checkout flow. Dashboard content is rendered underneath but covered
 * by the modal — once payment succeeds the modal animates out and the
 * dashboard becomes accessible.
 */
export function SubscriptionGate({ children }: SubscriptionGateProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Only firm-side users are gated. Platform admins / unauthenticated bypass.
  const shouldGate =
    user?.role === 'FIRM_ADMIN' ||
    user?.role === 'ACCOUNTANT' ||
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'COMPANY_USER';

  const { data: sub, isLoading: subLoading } = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: billingApi.currentSubscription,
    enabled: shouldGate,
    refetchInterval: (q) =>
      // Poll while pending so the modal closes promptly after webhook updates.
      q.state.data?.status === 'PENDING' || q.state.data?.status === 'CREATED'
        ? 4000
        : false,
  });

  const { data: plansData } = useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: billingApi.plans,
    enabled: shouldGate,
  });

  const plan: PlanDto | undefined = useMemo(
    () => plansData?.plans.find((p) => p.code === (sub?.plan as PlanCode | undefined)),
    [plansData, sub?.plan],
  );

  const needsPayment =
    shouldGate &&
    sub != null &&
    sub.status !== 'ACTIVE' &&
    sub.status !== 'CANCELLED';

  // Preload Razorpay script in the background so checkout opens instantly.
  useEffect(() => {
    if (needsPayment && !plansData?.demoMode) {
      void loadRazorpayScript().catch(() => undefined);
    }
  }, [needsPayment, plansData?.demoMode]);

  const handlePay = async () => {
    if (!sub) return;
    setPaymentError(null);
    setPaying(true);
    try {
      const order = await billingApi.createOrder();

      // Demo mode: no real Razorpay overlay is possible, so verify immediately
      // with the demo signature server-side. Keeps the UX consistent.
      if (order.demoMode) {
        await billingApi.verifyPayment({
          orderId: order.orderId,
          paymentId: `pay_demo_${Date.now()}`,
          signature: 'demo_signature',
        });
        await queryClient.invalidateQueries({ queryKey: ['billing'] });
        toast.success('Payment successful', {
          description: 'Your FinBridge workspace is now active.',
        });
        setPaying(false);
        return;
      }

      await loadRazorpayScript();
      openRazorpayOrderCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        planName: plan?.name ?? order.planCode,
        userEmail: user?.email || '',
        userName: user?.name,
        onSuccess: async ({ orderId, paymentId, signature }) => {
          await billingApi.verifyPayment({ orderId, paymentId, signature });
          await queryClient.invalidateQueries({ queryKey: ['billing'] });
          toast.success('Payment successful', {
            description: 'Your FinBridge workspace is now active.',
          });
          setPaying(false);
        },
        onDismiss: () => {
          setPaying(false);
          toast.message('Checkout closed', {
            description: 'Complete payment when ready to unlock your workspace.',
          });
        },
        onError: (err) => {
          setPaying(false);
          setPaymentError(err);
          toast.error('Payment failed', { description: err });
        },
      });
    } catch (err) {
      setPaying(false);
      const msg = extractApiError(err);
      setPaymentError(msg);
      toast.error('Could not start payment', { description: msg });
    }
  };

  if (!shouldGate) return <>{children}</>;
  // Don't flash the modal during initial load — wait for the first response.
  if (subLoading) return <>{children}</>;

  const showModal = needsPayment;

  return (
    <>
      <div className={cn(showModal && 'pointer-events-none select-none blur-sm')}>{children}</div>

      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ type: 'spring', damping: 24, stiffness: 240 }}
              className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border/70 bg-card shadow-2xl"
            >
              {/* Decorative gradient header */}
              <div className="relative h-32 overflow-hidden bg-gradient-to-br from-primary via-primary/80 to-violet-500">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15, type: 'spring' }}
                  className="absolute -right-8 -top-8 h-48 w-48 rounded-full bg-white/15 blur-2xl"
                />
                <motion.div
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                  className="relative flex h-full items-center gap-3 px-6 text-white"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-white/80">
                      Firm activation
                    </p>
                    <p className="text-lg font-semibold">
                      Welcome to FinBridge
                    </p>
                  </div>
                </motion.div>
              </div>

              <div className="space-y-5 p-6">
                <motion.div
                  initial={{ y: 6, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="space-y-2"
                >
                  <Badge variant="success" className="gap-1">
                    <Check className="h-3 w-3" /> Firm created
                  </Badge>
                  <h2 className="text-xl font-semibold tracking-tight">
                    Your firm has been successfully created.
                  </h2>
                  {sub && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      You have opted for the{' '}
                      <span className="font-semibold text-foreground">
                        {plan?.name ?? sub.plan} plan
                      </span>{' '}
                      as mentioned in the signed agreement. Please proceed with payment to
                      activate your workspace and access FinBridge services.
                    </p>
                  )}
                </motion.div>

                {plan && sub && (
                  <motion.div
                    initial={{ y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.28 }}
                    className="rounded-xl border border-border/60 bg-muted/30 p-4"
                  >
                    <div className="flex items-baseline justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-muted-foreground">
                          {plan.name} · {sub.interval}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{plan.tagline}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold tabular-nums">
                          ₹{(sub.amount / 100).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          per {sub.interval === 'YEARLY' ? 'year' : 'month'}
                        </p>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {plan.features.slice(0, 4).map((f, i) => (
                        <motion.li
                          key={i}
                          initial={{ opacity: 0, x: -4 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.32 + i * 0.04 }}
                          className="flex items-start gap-2 text-xs text-muted-foreground"
                        >
                          <Check className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          <span>{f}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </motion.div>
                )}

                <AnimatePresence>
                  {paymentError && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                    >
                      <CircleAlert className="h-4 w-4 shrink-0" />
                      <span>{paymentError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.div
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="space-y-2"
                >
                  <Button
                    className="w-full gap-2"
                    size="lg"
                    disabled={paying}
                    onClick={() => void handlePay()}
                  >
                    {paying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Opening secure checkout…
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" /> Proceed to Payment
                      </>
                    )}
                  </Button>
                  <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-primary" />
                    Powered by Razorpay · 256-bit SSL · PCI-DSS compliant
                  </p>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
