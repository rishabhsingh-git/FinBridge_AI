import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';

@Entity({ name: 'payment_heads' })
@Index(['tenantId', 'code'], { unique: true })
export class PaymentHead {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.paymentHeads, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 60 })
  code!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'uuid', nullable: true })
  parentId?: string | null;

  @ManyToOne(() => PaymentHead, (head) => head.children, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'parentId' })
  parent?: PaymentHead;

  @OneToMany(() => PaymentHead, (head) => head.parent)
  children?: PaymentHead[];

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ type: 'varchar', length: 80, nullable: true })
  businessType?: string | null;

  /** Internal — derived on save; not exposed in business UI. */
  @Column({ type: 'simple-array', nullable: true })
  aiKeywords?: string[];

  @Column({ type: 'simple-array', nullable: true })
  vendorPatterns?: string[];

  /** Industries where this category applies (e.g. Manufacturing, SaaS). */
  @Column({ type: 'simple-array', nullable: true })
  applicableIndustries?: string[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
