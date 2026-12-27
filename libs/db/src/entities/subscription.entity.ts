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
import { SubscriptionInterval, SubscriptionStatus, TenantPlan } from '../enums';
import { Tenant } from './tenant.entity';

@Entity({ name: 'subscriptions' })
@Index(['tenantId', 'status'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  @Index()
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'enum', enum: TenantPlan })
  plan!: TenantPlan;

  @Column({ type: 'varchar', length: 120 })
  razorpayPlanId!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  razorpaySubscriptionId?: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  razorpayCustomerId?: string | null;

  @Column({ type: 'enum', enum: SubscriptionStatus, default: SubscriptionStatus.CREATED })
  status!: SubscriptionStatus;

  @Column({ type: 'enum', enum: SubscriptionInterval, default: SubscriptionInterval.MONTHLY })
  interval!: SubscriptionInterval;

  // Stored as paise (integer) — Razorpay's native unit.
  @Column({ type: 'integer' })
  amount!: number;

  @Column({ type: 'varchar', length: 8, default: 'INR' })
  currency!: string;

  @Column({ type: 'timestamptz', nullable: true })
  currentPeriodStart?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  currentPeriodEnd?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt?: Date | null;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
