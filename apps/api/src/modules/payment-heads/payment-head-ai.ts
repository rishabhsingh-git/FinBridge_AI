import type { PaymentHead } from '@fin-bridge/db';

const BUSINESS_HINTS: Record<string, string[]> = {
  Manufacturing: ['machinery', 'industrial', 'fabrication', 'production'],
  'IT Services': ['software', 'saas', 'cloud', 'licensing'],
  Consulting: ['professional', 'advisory', 'consulting', 'services'],
  Retail: ['inventory', 'merchandise', 'store', 'sales'],
  Construction: ['materials', 'contractor', 'site', 'civil'],
  Healthcare: ['medical', 'clinical', 'pharmacy', 'hospital'],
  Logistics: ['freight', 'shipping', 'transport', 'warehouse'],
  'Real Estate': ['rent', 'property', 'lease', 'facilities'],
  Hospitality: ['hotel', 'catering', 'events', 'guest'],
  Other: [],
};

export function deriveInternalKeywords(input: {
  name: string;
  code: string;
  description?: string | null;
  businessType?: string | null;
  applicableIndustries?: string[] | null;
}): string[] {
  const industryHints = (input.applicableIndustries ?? []).flatMap(
    (i) => BUSINESS_HINTS[i] ?? [i.toLowerCase()],
  );
  const fromText = [
    input.name,
    input.description,
    input.businessType,
    ...(input.applicableIndustries ?? []),
    input.code.replace(/_/g, ' '),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .split(/[\s,/]+/)
    .map((t) => t.replace(/[^a-z0-9]/gi, ''))
    .filter((t) => t.length > 2);

  const fromBusiness = input.businessType ? (BUSINESS_HINTS[input.businessType] ?? []) : [];

  return [...new Set([...fromText, ...fromBusiness, ...industryHints])].slice(0, 24);
}

export function buildClassificationPreview(input: {
  name: string;
  code: string;
  description?: string | null;
  businessType?: string | null;
  commonVendors?: string[];
}): { likelyVendors: string[]; classificationHints: string[] } {
  const likelyVendors = (input.commonVendors ?? []).slice(0, 6);
  const classificationHints = deriveInternalKeywords(input)
    .filter((k) => !likelyVendors.some((v) => v.toLowerCase().includes(k)))
    .slice(0, 6)
    .map((k) => k.charAt(0).toUpperCase() + k.slice(1));

  return { likelyVendors, classificationHints };
}

export function applyInternalClassification(
  head: Partial<PaymentHead> & {
    name: string;
    code: string;
    description?: string | null;
    businessType?: string | null;
    applicableIndustries?: string[] | null;
    vendorPatterns?: string[];
    isActive?: boolean;
  },
  commonVendors: string[],
): void {
  head.vendorPatterns = commonVendors;
  if (head.isActive !== false) {
    head.aiKeywords = deriveInternalKeywords({
      name: head.name,
      code: head.code,
      description: head.description,
      businessType: head.businessType,
      applicableIndustries: head.applicableIndustries,
    });
  } else {
    head.aiKeywords = [];
  }
}
