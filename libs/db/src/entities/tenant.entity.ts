import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TenantPlan, TenantStatus } from '../enums';
import { Company } from './company.entity';
import { User } from './user.entity';
import { PaymentHead } from './payment-head.entity';

@Entity({ name: 'tenants' })
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 120 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  legalName?: string;

  @Column({ type: 'varchar', length: 320, nullable: true })
  primaryContactEmail?: string;

  @Column({ type: 'enum', enum: TenantPlan, default: TenantPlan.GROWTH })
  plan!: TenantPlan;

  @Column({ type: 'enum', enum: TenantStatus, default: TenantStatus.ACTIVE })
  status!: TenantStatus;

  @Column({ type: 'jsonb', default: {} })
  branding!: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Company, (company) => company.tenant)
  companies?: Company[];

  @OneToMany(() => User, (user) => user.tenant)
  users?: User[];

  @OneToMany(() => PaymentHead, (head) => head.tenant)
  paymentHeads?: PaymentHead[];
}
