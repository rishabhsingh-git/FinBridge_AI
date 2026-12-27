'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/brand/logo';
import { LoginTransition } from '@/components/auth/login-transition';
import { authApi } from '@/lib/auth-api';
import { useAuthStore } from '@/lib/auth-store';
import { homeForRole, ROLE_HOME } from '@/lib/roles';
import { extractApiError } from '@/lib/api-client';
import { prefetchDashboardForRole } from '@/lib/prefetch-dashboard';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Min 6 characters'),
});

type FormValues = z.infer<typeof schema>;

const ROLE_ROUTES = Object.values(ROLE_HOME);

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const hydrated = useAuthStore((s) => s.hydrated);
  const user = useAuthStore((s) => s.user);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    ROLE_ROUTES.forEach((route) => router.prefetch(route));
  }, [router]);

  useEffect(() => {
    if (hydrated && user) {
      router.replace(homeForRole(user.role));
    }
  }, [hydrated, user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: 'password123' },
  });

  const completeLogin = useCallback(
    (data: Awaited<ReturnType<typeof authApi.login>>) => {
      setRedirecting(true);
      setSession({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      prefetchDashboardForRole(queryClient, data.user.role);
      router.replace(homeForRole(data.user.role));
      window.setTimeout(() => {
        toast.success(`Welcome back, ${data.user.name.split(' ')[0]}`);
      }, 0);
    },
    [queryClient, router, setSession],
  );

  const mutation = useMutation({
    mutationFn: (values: FormValues) => authApi.login(values),
    onSuccess: completeLogin,
    onError: (err) => {
      setRedirecting(false);
      toast.error('Sign in failed', { description: extractApiError(err) });
    },
  });

  const isBusy = mutation.isPending || redirecting;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <BackgroundFx />

      <AnimatePresence>
        {isBusy && (
          <LoginTransition
            message={
              redirecting ? 'Opening your dashboard…' : 'Signing you in…'
            }
          />
        )}
      </AnimatePresence>

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <div className="mb-10 flex justify-center scale-125">
          <Logo />
        </div>

        <Card className="glass-strong border-border/70 shadow-2xl shadow-primary/5">
          <CardHeader className="space-y-1.5">
            <CardTitle className="text-xl">Sign in to FinBridge</CardTitle>
            <CardDescription>
              AI-powered accounting collaboration for firms and the companies
              they serve.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((values) => {
                if (!isBusy) mutation.mutate(values);
              })}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@firm.com"
                  disabled={isBusy}
                  {...register('email')}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Forgot?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  disabled={isBusy}
                  {...register('password')}
                />
                {errors.password && (
                  <p className="text-xs text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <motion.button
                type="submit"
                disabled={isBusy}
                className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60"
                whileTap={isBusy ? undefined : { scale: 0.98 }}
                animate={
                  mutation.isPending && !redirecting
                    ? { boxShadow: ['0 0 0 0 hsl(var(--primary)/0.4)', '0 0 0 8px hsl(var(--primary)/0)'] }
                    : undefined
                }
                transition={
                  mutation.isPending && !redirecting
                    ? { repeat: Infinity, duration: 1.2 }
                    : undefined
                }
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {redirecting ? 'Opening dashboard…' : 'Signing in…'}
                  </>
                ) : (
                  <>
                    Continue <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </motion.button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="h-3 w-3 text-primary" />
          AI invoice extraction · Side-by-side review · Audit trails
        </p>
      </div>
    </div>
  );
}

function BackgroundFx() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute left-1/2 top-1/3 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[120px]" />
      <div className="absolute right-1/4 bottom-1/4 h-[28rem] w-[28rem] rounded-full bg-primary/10 blur-[100px]" />
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, hsl(var(--foreground)) 1px, transparent 0)',
          backgroundSize: '32px 32px',
        }}
      />
    </div>
  );
}
