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
import { CompanyStatus } from '../enums';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';
import { Document } from './document.entity';
import { Transaction } from './transaction.entity';

@Entity({ name: 'companies' })
@Index(['tenantId', 'name'])
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.companies, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  legalName?: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  gstin?: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  pan?: string;

  @Column({ type: 'text', nullable: true })
  address?: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  industry?: string;

  @Column({ type: 'varchar', length: 8, default: 'INR' })
  defaultCurrency!: string;

  @Column({ type: 'enum', enum: CompanyStatus, default: CompanyStatus.ACTIVE })
  status!: CompanyStatus;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => User, (user) => user.company)
  users?: User[];

  @OneToMany(() => Document, (doc) => doc.company)
  documents?: Document[];

  @OneToMany(() => Transaction, (txn) => txn.company)
  transactions?: Transaction[];
}
