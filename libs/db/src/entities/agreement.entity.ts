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
import { AgreementStatus, TenantPlan } from '../enums';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';

@Entity({ name: 'agreements' })
@Index(['status', 'createdAt'])
export class Agreement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  firmName!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  businessAddress?: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  gstNumber?: string | null;

  @Column({ type: 'enum', enum: TenantPlan })
  plan!: TenantPlan;

  @Column({ type: 'varchar', length: 120 })
  primaryAdminName!: string;

  @Column({ type: 'varchar', length: 320 })
  primaryAdminEmail!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  signedBy?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  signedAt?: Date | null;

  @Column({ type: 'varchar', length: 600, nullable: true })
  agreementPdfKey?: string | null;

  @Column({ type: 'varchar', length: 600, nullable: true })
  signedPdfKey?: string | null;

  @Column({ type: 'enum', enum: AgreementStatus, default: AgreementStatus.DRAFT })
  status!: AgreementStatus;

  @Column({ type: 'timestamptz' })
  startDate!: Date;

  @Column({ type: 'timestamptz' })
  endDate!: Date;

  @Column({ type: 'jsonb', nullable: true })
  aiExtraction?: Record<string, unknown> | null;

  @Column({ type: 'float', default: 0 })
  extractionConfidence!: number;

  @Column({ type: 'text', nullable: true })
  failureReason?: string | null;

  @Column({ type: 'uuid', nullable: true })
  createdById?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'createdById' })
  createdBy?: User;

  @Column({ type: 'uuid', nullable: true })
  provisionedTenantId?: string | null;

  @ManyToOne(() => Tenant, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'provisionedTenantId' })
  provisionedTenant?: Tenant;

  @Column({ type: 'uuid', nullable: true })
  provisionedAdminUserId?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  provisionedAt?: Date | null;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
