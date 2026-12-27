'use client';

import { Suspense } from 'react';
import { ReviewCompanyFilter } from '@/components/review/review-company-filter';

export function ReviewPageActions() {
  return (
    <Suspense fallback={null}>
      <ReviewCompanyFilter />
    </Suspense>
  );
}
