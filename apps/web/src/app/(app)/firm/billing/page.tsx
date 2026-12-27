'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CreditCard, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { PlanDto } from '@fin-bridge/types';
import { PageShell } from '@/components/app/page-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi, loadRazorpayScript, openRazorpayCheckout } from '@/lib/billing-api';
import { useAuthStore } from '@/lib/auth-store';
import { extractApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export default function FirmBillingPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [interval, setInterval] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');

  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: billingApi.plans,
  });

  const { data: subData } = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: billingApi.currentSubscription,
  });

  const openCheckout = async (razorpay: { keyId: string; subscriptionId: string }) => {
    await loadRazorpayScript();
    openRazorpayCheckout({
      keyId: razorpay.keyId,
      subscriptionId: razorpay.subscriptionId,
      companyName: user?.name || 'FinBridge',
      userEmail: user?.email || '',
      userName: user?.name,
      onSuccess: async () => {
        await billingApi.syncSubscription();
        await queryClient.invalidateQueries({ queryKey: ['billing'] });
        toast.success('Payment successful', {
          description: 'Your subscription is now active.',
        });
      },
      onDismiss: () => {
        toast.message('Checkout closed', {
          description: 'Complete payment when ready, or click Pay now on your pending plan.',
        });
      },
      onError: (err) => {
        toast.error('Checkout error', { description: err });
      },
    });
  };

  const subscribe = useMutation({
    mutationFn: async (planCode: string) => {
      const res = await billingApi.subscribe({
        plan: planCode as 'STARTER' | 'GROWTH' | 'ENTERPRISE',
        interval,
      });

      if (!res.demoMode && res.razorpay) {
        await openCheckout({
          keyId: res.razorpay.keyId,
          subscriptionId: res.razorpay.subscriptionId,
        });
      } else {
        toast.success('Subscription activated (demo mode)', {
          description: `Plan: ${planCode}. Add Razorpay keys in .env for real checkout.`,
        });
      }

      return res;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
    onError: (err) => {
      toast.error('Subscription failed', { description: extractApiError(err) });
    },
  });

  const resumePay = useMutation({
    mutationFn: async () => {
      const checkout = await billingApi.checkoutResume();
      if (checkout.demoMode || !checkout.razorpay) {
        throw new Error('Razorpay is not configured');
      }
      await openCheckout(checkout.razorpay);
    },
    onError: (err) => {
      toast.error('Could not open checkout', { description: extractApiError(err) });
    },
  });

  const sync = useMutation({
    mutationFn: () => billingApi.syncSubscription(),
    onSuccess: (sub) => {
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
      toast.success('Status updated', { description: `Subscription is ${sub.status}` });
    },
    onError: (err) => {
      toast.error('Sync failed', { description: extractApiError(err) });
    },
  });

  const cancel = useMutation({
    mutationFn: () => billingApi.cancel(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
      toast.success('Subscription cancelled');
    },
    onError: (err) => {
      toast.error('Could not cancel', { description: extractApiError(err) });
    },
  });

  const currentPlan = subData?.plan;
  const isPendingPayment =
    subData &&
    !plansData?.demoMode &&
    subData.status !== 'ACTIVE' &&
    subData.razorpaySubscriptionId;

  return (
    <PageShell
      title="Billing & Plans"
      subtitle="Manage subscription and payments. Powered by Razorpay."
    >
      <div className="mb-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">Payment Processing</p>
            <p className="mt-1 text-xs text-muted-foreground">
              All payments are securely processed through <span className="font-semibold text-primary">Razorpay</span>, India's leading payment gateway.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md bg-white px-4 py-2">
            <div className="h-6 w-auto">
              <svg viewBox="0 0 100 32" className="h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
                <text x="5" y="24" fontSize="20" fontWeight="bold" fill="#1D4ED8">
                  Razorpay
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {!plansData?.demoMode && (
        <div className="mb-4 flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            disabled={sync.isPending}
            onClick={() => sync.mutate()}
          >
            {sync.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh status
          </Button>
        </div>
      )}

      {isPendingPayment && (
        <Card className="mb-6 border-warning/40 bg-warning/5">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-base">Payment required</CardTitle>
                <CardDescription>
                  Your plan is <strong>{subData.plan}</strong> but status is{' '}
                  <strong>{subData.status}</strong>. Complete Razorpay checkout to activate.
                </CardDescription>
              </div>
              <Badge className="bg-primary/20 text-primary">Razorpay</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <Button
              className="gap-2"
              disabled={resumePay.isPending || subscribe.isPending}
              onClick={() => resumePay.mutate()}
            >
              {resumePay.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              Pay now (Razorpay checkout)
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Current subscription</CardTitle>
          <CardDescription>
            {currentPlan
              ? `You're on the ${currentPlan} plan`
              : 'No subscription yet. Choose a plan below.'}
          </CardDescription>
        </CardHeader>
        {subData && (
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Plan
                </p>
                <p className="text-base font-semibold">{subData.plan}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Billing
                </p>
                <p className="text-base font-semibold">{subData.interval}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Status
                </p>
                <Badge
                  variant={
                    subData.status === 'ACTIVE'
                      ? 'success'
                      : subData.status === 'CANCELLED'
                        ? 'destructive'
                        : 'warning'
                  }
                >
                  {subData.status}
                </Badge>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Renews
                </p>
                <p className="text-base font-semibold">
                  {subData.currentPeriodEnd
                    ? new Date(subData.currentPeriodEnd).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })
                    : '—'}
                </p>
              </div>
            </div>
            {subData.status === 'ACTIVE' && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate()}
              >
                {cancel.isPending ? 'Cancelling…' : 'Cancel subscription'}
              </Button>
            )}
          </CardContent>
        )}
      </Card>

      <div className="mb-6 flex items-center justify-center gap-4">
        <div className="text-sm font-medium text-muted-foreground">Monthly</div>
        <button
          type="button"
          onClick={() => setInterval(interval === 'MONTHLY' ? 'YEARLY' : 'MONTHLY')}
          className="relative inline-flex h-7 w-12 items-center rounded-full bg-muted transition-colors hover:bg-muted/80"
        >
          <span
            className={cn(
              'inline-block h-6 w-6 rounded-full bg-background shadow-md transition-transform',
              interval === 'YEARLY' && 'translate-x-5',
            )}
          />
        </button>
        <div className="text-sm font-medium text-muted-foreground">
          Yearly <Badge className="ml-2 scale-75">Save 20%</Badge>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {plansLoading && (
          <>
            <PlanSkeleton />
            <PlanSkeleton />
            <PlanSkeleton />
          </>
        )}
        {plansData?.plans.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            interval={interval}
            isCurrentPlan={currentPlan === plan.code && subData?.status === 'ACTIVE'}
            isLoading={subscribe.isPending || resumePay.isPending}
            onSelect={() => subscribe.mutate(plan.code)}
          />
        ))}
      </div>
    </PageShell>
  );
}

function PlanCard({
  plan,
  interval,
  isCurrentPlan,
  isLoading,
  onSelect,
}: {
  plan: PlanDto;
  interval: 'MONTHLY' | 'YEARLY';
  isCurrentPlan: boolean;
  isLoading: boolean;
  onSelect: () => void;
}) {
  const price = interval === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;

  return (
    <Card
      className={cn(
        'relative flex flex-col',
        isCurrentPlan && 'ring-2 ring-primary',
        plan.highlight && 'md:scale-105',
      )}
    >
      {plan.highlight && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge className="gap-1">
            <Sparkles className="h-3 w-3" /> Most popular
          </Badge>
        </div>
      )}
      <CardHeader>
        <div className="space-y-2">
          <CardTitle className="text-2xl">{plan.name}</CardTitle>
          <CardDescription>{plan.tagline}</CardDescription>
        </div>
        <div className="mt-4 flex items-baseline gap-1">
          <span className="text-4xl font-bold">₹{price.toLocaleString('en-IN')}</span>
          <span className="text-sm text-muted-foreground">
            /{interval === 'YEARLY' ? 'year' : 'month'}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <p className="text-sm text-muted-foreground">{plan.description}</p>
        <ul className="space-y-2">
          {plan.features.map((f, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto space-y-2">
          <Button
            onClick={onSelect}
            disabled={isLoading || isCurrentPlan}
            variant={isCurrentPlan ? 'outline' : plan.highlight ? 'default' : 'secondary'}
            className="w-full gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
              </>
            ) : isCurrentPlan ? (
              <>
                <Check className="h-4 w-4" /> Current plan
              </>
            ) : (
              'Subscribe'
            )}
          </Button>
          <p className="text-center text-[10px] text-muted-foreground">
            💳 Powered by <span className="font-semibold text-primary">Razorpay</span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PlanSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="mb-4 h-8 w-32" />
        <Skeleton className="mb-2 h-4 w-48" />
        <Skeleton className="mt-4 h-10 w-40" />
      </CardHeader>
      <CardContent className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </CardContent>
    </Card>
  );
}
