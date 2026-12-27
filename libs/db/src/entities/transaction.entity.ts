import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TransactionStatus } from '../enums';
import { Tenant } from './tenant.entity';
import { Company } from './company.entity';
import { Document } from './document.entity';
import { PaymentHead } from './payment-head.entity';
import { User } from './user.entity';

@Entity({ name: 'transactions' })
@Index(['tenantId', 'companyId', 'status'])
@Index(['companyId', 'invoiceDate'])
@Index(['documentId'])
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'uuid' })
  companyId!: string;

  @ManyToOne(() => Company, (company) => company.transactions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;

  @Column({ type: 'uuid' })
  documentId!: string;

  @ManyToOne(() => Document, (doc) => doc.transactions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documentId' })
  document?: Document;

  @Column({ type: 'varchar', length: 200, nullable: true })
  vendor?: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  vendorGstin?: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  invoiceNumber?: string;

  @Column({ type: 'date', nullable: true })
  invoiceDate?: Date;

  @Column({ type: 'date', nullable: true })
  dueDate?: Date;

  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
  taxableAmount!: string;

  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
  taxAmount!: string;

  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
  totalAmount!: string;

  @Column({ type: 'varchar', length: 8, default: 'INR' })
  currency!: string;

  @Column({ type: 'uuid', nullable: true })
  paymentHeadId?: string | null;

  @ManyToOne(() => PaymentHead, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'paymentHeadId' })
  paymentHead?: PaymentHead;

  @Column({ type: 'uuid', nullable: true })
  subHeadId?: string | null;

  @ManyToOne(() => PaymentHead, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'subHeadId' })
  subHead?: PaymentHead;

  @Column({ type: 'enum', enum: TransactionStatus, default: TransactionStatus.PENDING })
  status!: TransactionStatus;

  @Column({ type: 'float', default: 0 })
  aiConfidence!: number;

  @Column({ type: 'jsonb', nullable: true })
  aiSuggestions?: Record<string, unknown> | null;

  @Column({ type: 'jsonb', default: [] })
  lineItems!: Array<Record<string, unknown>>;

  @Column({ type: 'jsonb', default: [] })
  anomalies!: Array<Record<string, unknown>>;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'uuid', nullable: true })
  reviewerId?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reviewerId' })
  reviewer?: User;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @Column({ type: 'timestamptz', nullable: true })
  escalatedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  accountantTouchedAt?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
