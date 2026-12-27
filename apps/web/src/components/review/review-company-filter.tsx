'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { companiesApi } from '@/lib/companies-api';
import { useAuthStore } from '@/lib/auth-store';
import { ROLES } from '@fin-bridge/types';

export function ReviewCompanyFilter() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const companyId = searchParams.get('companyId') ?? '';

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
    enabled: user?.role === ROLES.ACCOUNTANT,
  });

  if (user?.role !== ROLES.ACCOUNTANT || !companies?.length) return null;

  return (
    <div className="flex items-center gap-2">
      <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
      <select
        className="flex h-9 min-w-[180px] rounded-md border border-input bg-background px-3 text-sm"
        value={companyId}
        onChange={(e) => {
          const params = new URLSearchParams(searchParams.toString());
          const value = e.target.value;
          if (value) params.set('companyId', value);
          else params.delete('companyId');
          const qs = params.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname);
        }}
        aria-label="Filter by company"
      >
        <option value="">All companies</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
