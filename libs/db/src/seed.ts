import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { AppDataSource } from './data-source';
import {
  Assignment,
  Company,
  Document,
  MISReport,
  PaymentHead,
  Tenant,
  Transaction,
  User,
} from './entities';
import {
  CompanyStatus,
  DocumentStatus,
  DocumentType,
  MISReportStatus,
  TenantPlan,
  TenantStatus,
  TransactionStatus,
  UserRole,
  UserStatus,
} from './enums';

const DEMO_PASSWORD = 'password123';

async function hashPassword(): Promise<string> {
  return bcrypt.hash(DEMO_PASSWORD, 10);
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

async function seed(): Promise<void> {
  console.log('🌱 Connecting to database...');
  await AppDataSource.initialize();

  console.log('🧹 Clearing existing data...');
  const tables = [
    'transactions',
    'mis_reports',
    'documents',
    'assignments',
    'payment_heads',
    'refresh_tokens',
    'audit_logs',
    'users',
    'companies',
    'tenants',
  ];
  for (const t of tables) {
    await AppDataSource.query(`TRUNCATE TABLE "${t}" CASCADE;`).catch(() => undefined);
  }

  const pwHash = await hashPassword();

  // ============ PLATFORM ADMIN ============
  const userRepo = AppDataSource.getRepository(User);
  const platformAdmin = await userRepo.save(
    userRepo.create({
      email: 'admin@finbridge.io',
      passwordHash: pwHash,
      name: 'Platform Admin',
      role: UserRole.PLATFORM_ADMIN,
      status: UserStatus.ACTIVE,
    }),
  );

  // ============ TENANT 1: STELLAR ACCOUNTING ============
  const tenantRepo = AppDataSource.getRepository(Tenant);
  const stellar = await tenantRepo.save(
    tenantRepo.create({
      slug: 'stellar',
      name: 'Stellar Accounting',
      legalName: 'Stellar Accounting LLP',
      primaryContactEmail: 'contact@stellar.co',
      plan: TenantPlan.GROWTH,
      status: TenantStatus.ACTIVE,
      branding: { primaryColor: '#6366f1', logoUrl: null },
    }),
  );

  const apex = await tenantRepo.save(
    tenantRepo.create({
      slug: 'apex',
      name: 'Apex Books',
      legalName: 'Apex Books Pvt Ltd',
      primaryContactEmail: 'hello@apex.co',
      plan: TenantPlan.STARTER,
      status: TenantStatus.TRIAL,
      branding: { primaryColor: '#10b981', logoUrl: null },
    }),
  );

  // ============ PAYMENT HEADS (per tenant) ============
  const headRepo = AppDataSource.getRepository(PaymentHead);
  const buildHeads = async (tenantId: string): Promise<PaymentHead[]> => {
    const parents = await headRepo.save([
      headRepo.create({ tenantId, name: 'Operating Expenses', code: 'OPEX' }),
      headRepo.create({ tenantId, name: 'Salaries & Wages', code: 'PAYROLL' }),
      headRepo.create({ tenantId, name: 'Capital Expenses', code: 'CAPEX' }),
      headRepo.create({ tenantId, name: 'Cost of Goods Sold', code: 'COGS' }),
      headRepo.create({ tenantId, name: 'Sales & Marketing', code: 'SALES' }),
    ]);
    const [opex, payroll, capex, , sales] = parents;
    await headRepo.save([
      headRepo.create({ tenantId, parentId: opex.id, name: 'Office Rent', code: 'OPEX-RENT' }),
      headRepo.create({ tenantId, parentId: opex.id, name: 'Utilities', code: 'OPEX-UTIL' }),
      headRepo.create({
        tenantId,
        parentId: opex.id,
        name: 'Software Subscriptions',
        code: 'OPEX-SAAS',
      }),
      headRepo.create({ tenantId, parentId: opex.id, name: 'Travel', code: 'OPEX-TRAVEL' }),
      headRepo.create({
        tenantId,
        parentId: payroll.id,
        name: 'Full-time Salaries',
        code: 'PAY-FTE',
      }),
      headRepo.create({ tenantId, parentId: payroll.id, name: 'Contractors', code: 'PAY-CTR' }),
      headRepo.create({ tenantId, parentId: capex.id, name: 'Equipment', code: 'CAP-EQUIP' }),
      headRepo.create({ tenantId, parentId: sales.id, name: 'Advertising', code: 'SAL-ADS' }),
    ]);
    return parents;
  };

  const stellarHeads = await buildHeads(stellar.id);
  await buildHeads(apex.id);

  // ============ FIRM USERS ============
  const stellarAdmin = await userRepo.save(
    userRepo.create({
      email: 'firm@stellar.co',
      passwordHash: pwHash,
      name: 'Priya Rao',
      role: UserRole.FIRM_ADMIN,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
    }),
  );

  const accountant1 = await userRepo.save(
    userRepo.create({
      email: 'accountant@stellar.co',
      passwordHash: pwHash,
      name: 'Rahul Sharma',
      role: UserRole.ACCOUNTANT,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
    }),
  );

  const accountant2 = await userRepo.save(
    userRepo.create({
      email: 'meera@stellar.co',
      passwordHash: pwHash,
      name: 'Meera Iyer',
      role: UserRole.ACCOUNTANT,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
    }),
  );

  await userRepo.save(
    userRepo.create({
      email: 'firm@apex.co',
      passwordHash: pwHash,
      name: 'Karan Mehta',
      role: UserRole.FIRM_ADMIN,
      status: UserStatus.ACTIVE,
      tenantId: apex.id,
    }),
  );

  // ============ STELLAR CLIENT COMPANIES ============
  const companyRepo = AppDataSource.getRepository(Company);
  const lumenLabs = await companyRepo.save(
    companyRepo.create({
      tenantId: stellar.id,
      name: 'Lumen Labs',
      legalName: 'Lumen Labs Technologies Pvt Ltd',
      gstin: '29ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      industry: 'SaaS',
      address: '5th Floor, Indiranagar, Bangalore 560038',
      defaultCurrency: 'INR',
      status: CompanyStatus.ACTIVE,
    }),
  );

  const meridianRetail = await companyRepo.save(
    companyRepo.create({
      tenantId: stellar.id,
      name: 'Meridian Retail',
      legalName: 'Meridian Retail Ventures',
      gstin: '27FGHIJ5678K2Z6',
      pan: 'FGHIJ5678K',
      industry: 'Retail',
      address: 'Andheri West, Mumbai 400053',
      defaultCurrency: 'INR',
      status: CompanyStatus.ACTIVE,
    }),
  );

  const northwindEats = await companyRepo.save(
    companyRepo.create({
      tenantId: stellar.id,
      name: 'Northwind Eats',
      legalName: 'Northwind Eats Pvt Ltd',
      gstin: '07KLMNO9012P3Z7',
      pan: 'KLMNO9012P',
      industry: 'Food & Beverage',
      address: 'Connaught Place, New Delhi 110001',
      defaultCurrency: 'INR',
      status: CompanyStatus.ONBOARDING,
    }),
  );

  // ============ COMPANY USERS ============
  const lumenAdmin = await userRepo.save(
    userRepo.create({
      email: 'admin@lumenlabs.io',
      passwordHash: pwHash,
      name: 'Aditi Kapoor',
      role: UserRole.COMPANY_ADMIN,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
      companyId: lumenLabs.id,
    }),
  );

  await userRepo.save(
    userRepo.create({
      email: 'finance@lumenlabs.io',
      passwordHash: pwHash,
      name: 'Vikram Singh',
      role: UserRole.COMPANY_USER,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
      companyId: lumenLabs.id,
    }),
  );

  await userRepo.save(
    userRepo.create({
      email: 'admin@meridian.co',
      passwordHash: pwHash,
      name: 'Suresh Patil',
      role: UserRole.COMPANY_ADMIN,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
      companyId: meridianRetail.id,
    }),
  );

  await userRepo.save(
    userRepo.create({
      email: 'admin@northwind.co',
      passwordHash: pwHash,
      name: 'Neha Verma',
      role: UserRole.COMPANY_ADMIN,
      status: UserStatus.ACTIVE,
      tenantId: stellar.id,
      companyId: northwindEats.id,
    }),
  );

  // ============ ASSIGNMENTS ============
  const assignRepo = AppDataSource.getRepository(Assignment);
  await assignRepo.save([
    assignRepo.create({
      tenantId: stellar.id,
      accountantId: accountant1.id,
      companyId: lumenLabs.id,
      isPrimary: true,
    }),
    assignRepo.create({
      tenantId: stellar.id,
      accountantId: accountant1.id,
      companyId: meridianRetail.id,
      isPrimary: true,
    }),
    assignRepo.create({
      tenantId: stellar.id,
      accountantId: accountant2.id,
      companyId: northwindEats.id,
      isPrimary: true,
    }),
    assignRepo.create({
      tenantId: stellar.id,
      accountantId: accountant2.id,
      companyId: lumenLabs.id,
      isPrimary: false,
    }),
  ]);

  // ============ DOCUMENTS + TRANSACTIONS ============
  const docRepo = AppDataSource.getRepository(Document);
  const txnRepo = AppDataSource.getRepository(Transaction);

  const opexSubHead = await headRepo.findOne({
    where: { tenantId: stellar.id, code: 'OPEX-SAAS' },
  });
  const rentSubHead = await headRepo.findOne({
    where: { tenantId: stellar.id, code: 'OPEX-RENT' },
  });
  const opexParent = stellarHeads.find((h) => h.code === 'OPEX');

  // Document 1: extracted and approved
  const doc1 = await docRepo.save(
    docRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      uploaderId: lumenAdmin.id,
      type: DocumentType.INVOICE,
      originalName: 'AWS-Invoice-Apr2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 184523,
      storageKey: 'demo/lumen/aws-apr-2026.pdf',
      status: DocumentStatus.APPROVED,
      confidenceScore: 0.97,
      extractedData: {
        vendor: 'Amazon Web Services',
        invoiceNumber: 'AWS-2026-04-118923',
        invoiceDate: '2026-04-01',
        totalAmount: 184500,
        currency: 'INR',
      },
      aiMeta: { model: 'gpt-4o', latencyMs: 1240, tokensUsed: 1820 },
      reviewerId: accountant1.id,
      reviewedAt: daysAgo(8),
      createdAt: daysAgo(10),
    }),
  );

  await txnRepo.save(
    txnRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      documentId: doc1.id,
      vendor: 'Amazon Web Services',
      vendorGstin: '29AAACA8089B1ZA',
      invoiceNumber: 'AWS-2026-04-118923',
      invoiceDate: new Date('2026-04-01'),
      dueDate: new Date('2026-04-15'),
      taxableAmount: '156355.93',
      taxAmount: '28144.07',
      totalAmount: '184500.00',
      currency: 'INR',
      paymentHeadId: opexParent?.id ?? null,
      subHeadId: opexSubHead?.id ?? null,
      status: TransactionStatus.APPROVED,
      aiConfidence: 0.97,
      lineItems: [
        { description: 'EC2 compute', amount: 92340 },
        { description: 'S3 storage', amount: 31200 },
        { description: 'CloudFront', amount: 28415 },
        { description: 'RDS Postgres', amount: 32545 },
      ],
      reviewerId: accountant1.id,
      reviewedAt: daysAgo(8),
    }),
  );

  // Document 2: extracted, under review
  const doc2 = await docRepo.save(
    docRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      uploaderId: lumenAdmin.id,
      type: DocumentType.INVOICE,
      originalName: 'Office-Rent-May2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 92410,
      storageKey: 'demo/lumen/rent-may-2026.pdf',
      status: DocumentStatus.UNDER_REVIEW,
      confidenceScore: 0.89,
      extractedData: {
        vendor: 'Indiranagar Properties LLP',
        invoiceNumber: 'INV-2026-05-007',
        invoiceDate: '2026-05-01',
        totalAmount: 215000,
        currency: 'INR',
      },
      aiMeta: { model: 'gpt-4o', latencyMs: 980, tokensUsed: 1140 },
      anomalies: [
        {
          type: 'AMOUNT_DEVIATION',
          severity: 'LOW',
          message: 'Amount 8% higher than last month',
        },
      ],
      createdAt: daysAgo(2),
    }),
  );

  await txnRepo.save(
    txnRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      documentId: doc2.id,
      vendor: 'Indiranagar Properties LLP',
      invoiceNumber: 'INV-2026-05-007',
      invoiceDate: new Date('2026-05-01'),
      dueDate: new Date('2026-05-10'),
      taxableAmount: '182203.39',
      taxAmount: '32796.61',
      totalAmount: '215000.00',
      currency: 'INR',
      paymentHeadId: opexParent?.id ?? null,
      subHeadId: rentSubHead?.id ?? null,
      status: TransactionStatus.UNDER_REVIEW,
      aiConfidence: 0.89,
      lineItems: [{ description: 'Office rent - May 2026', amount: 215000 }],
      anomalies: [
        {
          type: 'AMOUNT_DEVIATION',
          severity: 'LOW',
          message: 'Amount 8% higher than last month',
        },
      ],
    }),
  );

  // Document 3: just uploaded — pending extraction
  await docRepo.save(
    docRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      uploaderId: lumenAdmin.id,
      type: DocumentType.INVOICE,
      originalName: 'Notion-Subscription-May2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 41200,
      storageKey: 'demo/lumen/notion-may-2026.pdf',
      status: DocumentStatus.UPLOADED,
      confidenceScore: 0,
      createdAt: daysAgo(0),
    }),
  );

  // Document 4: Meridian — extracted
  const doc4 = await docRepo.save(
    docRepo.create({
      tenantId: stellar.id,
      companyId: meridianRetail.id,
      uploaderId: lumenAdmin.id,
      type: DocumentType.INVOICE,
      originalName: 'Stripe-Fees-Apr2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 67450,
      storageKey: 'demo/meridian/stripe-apr-2026.pdf',
      status: DocumentStatus.EXTRACTED,
      confidenceScore: 0.94,
      extractedData: {
        vendor: 'Stripe Payments India',
        invoiceNumber: 'STR-26-04-44211',
        invoiceDate: '2026-04-30',
        totalAmount: 47820,
        currency: 'INR',
      },
      aiMeta: { model: 'gpt-4o', latencyMs: 1180, tokensUsed: 1340 },
      createdAt: daysAgo(1),
    }),
  );

  await txnRepo.save(
    txnRepo.create({
      tenantId: stellar.id,
      companyId: meridianRetail.id,
      documentId: doc4.id,
      vendor: 'Stripe Payments India',
      invoiceNumber: 'STR-26-04-44211',
      invoiceDate: new Date('2026-04-30'),
      totalAmount: '47820.00',
      taxableAmount: '40525.42',
      taxAmount: '7294.58',
      currency: 'INR',
      paymentHeadId: opexParent?.id ?? null,
      status: TransactionStatus.PENDING,
      aiConfidence: 0.94,
      lineItems: [
        { description: 'Payment processing fees', amount: 42100 },
        { description: 'Dispute fees', amount: 5720 },
      ],
    }),
  );

  // Document 5: bank statement
  await docRepo.save(
    docRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      uploaderId: lumenAdmin.id,
      type: DocumentType.BANK_STATEMENT,
      originalName: 'HDFC-Statement-Apr2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 521000,
      storageKey: 'demo/lumen/bank-apr-2026.pdf',
      status: DocumentStatus.APPROVED,
      confidenceScore: 0.92,
      createdAt: daysAgo(15),
    }),
  );

  // ============ MIS REPORTS ============
  const misRepo = AppDataSource.getRepository(MISReport);
  await misRepo.save(
    misRepo.create({
      tenantId: stellar.id,
      companyId: lumenLabs.id,
      accountantId: accountant1.id,
      title: 'Monthly MIS — April 2026',
      period: '2026-04',
      storageKey: 'demo/lumen/mis-apr-2026.pdf',
      status: MISReportStatus.PUBLISHED,
      publishedAt: daysAgo(5),
      summary: {
        totalRevenue: 4520000,
        totalExpenses: 2810000,
        netProfit: 1710000,
        burnRate: 2810000,
        runway: 18,
      },
      highlights: {
        bullets: [
          'Revenue up 12% MoM driven by enterprise tier',
          'AWS spend up 8% — consider reserved instances',
          'Headcount stable at 24',
        ],
      },
    }),
  );

  await misRepo.save(
    misRepo.create({
      tenantId: stellar.id,
      companyId: meridianRetail.id,
      accountantId: accountant1.id,
      title: 'Monthly MIS — April 2026',
      period: '2026-04',
      status: MISReportStatus.DRAFT,
      summary: {
        totalRevenue: 8920000,
        totalExpenses: 7430000,
        netProfit: 1490000,
      },
    }),
  );

  console.log('✅ Seed complete.');
  console.log('');
  console.log('Demo accounts (password: password123):');
  console.log('  Platform Admin    →  admin@finbridge.io');
  console.log('  Firm Admin        →  firm@stellar.co');
  console.log('  Accountant        →  accountant@stellar.co');
  console.log('  Company Admin     →  admin@lumenlabs.io');
  console.log('  Company User      →  finance@lumenlabs.io');

  await AppDataSource.destroy();
}

seed().catch(async (err) => {
  console.error('❌ Seed failed:', err);
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  process.exit(1);
});
