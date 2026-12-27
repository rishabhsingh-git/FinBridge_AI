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
import { MISReportStatus } from '../enums';
import { Tenant } from './tenant.entity';
import { Company } from './company.entity';
import { User } from './user.entity';

@Entity({ name: 'mis_reports' })
@Index(['tenantId', 'companyId', 'period'])
export class MISReport {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'uuid' })
  companyId!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;

  @Column({ type: 'uuid' })
  accountantId!: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'accountantId' })
  accountant?: User;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'varchar', length: 16 })
  period!: string;

  @Column({ type: 'varchar', length: 600, nullable: true })
  storageKey?: string;

  @Column({ type: 'enum', enum: MISReportStatus, default: MISReportStatus.DRAFT })
  status!: MISReportStatus;

  @Column({ type: 'jsonb', nullable: true })
  summary?: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  highlights?: Record<string, unknown> | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt?: Date;

  @Column({ type: 'uuid', nullable: true })
  publishedById?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'publishedById' })
  publishedBy?: User;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
