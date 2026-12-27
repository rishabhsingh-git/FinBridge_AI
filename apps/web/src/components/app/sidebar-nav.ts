import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Building2,
  CreditCard,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Receipt,
  ScrollText,
  Settings,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { ROLES, type UserRole } from '@fin-bridge/types';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavSection {
  heading?: string;
  items: NavItem[];
}

export const NAV_BY_ROLE: Record<UserRole, NavSection[]> = {
  [ROLES.PLATFORM_ADMIN]: [
    {
      items: [
        { label: 'Overview', href: '/platform', icon: LayoutDashboard },
        { label: 'Firms', href: '/platform/firms', icon: Building2 },
        { label: 'Agreements', href: '/platform/agreements', icon: FileSignature, badge: 'AI' },
        { label: 'Users', href: '/platform/users', icon: Users },
        { label: 'Audit Log', href: '/platform/audit', icon: ScrollText },
        { label: 'Subscriptions', href: '/platform/billing', icon: CreditCard },
      ],
    },
  ],
  [ROLES.FIRM_ADMIN]: [
    {
      items: [
        { label: 'Dashboard', href: '/firm', icon: LayoutDashboard },
        { label: 'Companies', href: '/firm/companies', icon: Building2 },
        { label: 'Accountants', href: '/firm/team', icon: Users },
        { label: 'Transaction Oversight', href: '/firm/transactions', icon: Receipt },
        { label: 'Escalation Queue', href: '/firm/review-queue', icon: Inbox, badge: 'AI' },
        { label: 'Operations', href: '/firm/operations', icon: BarChart3 },
      ],
    },
    {
      heading: 'Configuration',
      items: [
        { label: 'Expense categories', href: '/firm/payment-heads', icon: ListChecks },
        { label: 'Reports overview', href: '/firm/reports', icon: FileSpreadsheet },
        { label: 'Audit Log', href: '/firm/audit', icon: ScrollText },
      ],
    },
    {
      heading: 'Account',
      items: [
        { label: 'Plans & Billing', href: '/firm/billing', icon: CreditCard },
        { label: 'Settings', href: '/firm/settings', icon: Settings },
      ],
    },
  ],
  [ROLES.ACCOUNTANT]: [
    {
      items: [
        { label: 'Review Queue', href: '/review', icon: Inbox, badge: 'AI' },
        { label: 'Assigned Companies', href: '/review/companies', icon: Building2 },
        { label: 'Documents', href: '/review/documents', icon: FileText },
        { label: 'Transactions', href: '/review/transactions', icon: ListChecks },
        { label: 'Reports', href: '/review/reports', icon: FileSpreadsheet },
        { label: 'AI Copilot', href: '/review/copilot', icon: Sparkles },
      ],
    },
  ],
  [ROLES.COMPANY_ADMIN]: [
    {
      items: [
        { label: 'Overview', href: '/workspace', icon: LayoutDashboard },
        { label: 'Upload', href: '/workspace/upload', icon: Upload, badge: 'AI' },
        { label: 'Documents', href: '/workspace/documents', icon: FileText },
        { label: 'Transactions', href: '/workspace/transactions', icon: ListChecks },
        { label: 'Reports', href: '/workspace/reports', icon: BarChart3 },
      ],
    },
  ],
  [ROLES.COMPANY_USER]: [
    {
      items: [
        { label: 'Overview', href: '/workspace', icon: LayoutDashboard },
        { label: 'Upload', href: '/workspace/upload', icon: Upload, badge: 'AI' },
        { label: 'Documents', href: '/workspace/documents', icon: FileText },
      ],
    },
  ],
};

export function navForRole(role: UserRole): NavSection[] {
  return NAV_BY_ROLE[role] ?? [];
}
