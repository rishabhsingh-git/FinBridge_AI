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
import { DocumentStatus, DocumentType } from '../enums';
import { Tenant } from './tenant.entity';
import { Company } from './company.entity';
import { User } from './user.entity';
import { Transaction } from './transaction.entity';

@Entity({ name: 'documents' })
@Index(['tenantId', 'companyId', 'status'])
@Index(['companyId', 'createdAt'])
export class Document {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenantId' })
  tenant?: Tenant;

  @Column({ type: 'uuid' })
  companyId!: string;

  @ManyToOne(() => Company, (company) => company.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;

  @Column({ type: 'uuid' })
  uploaderId!: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploaderId' })
  uploader?: User;

  @Column({ type: 'enum', enum: DocumentType, default: DocumentType.INVOICE })
  type!: DocumentType;

  @Column({ type: 'varchar', length: 300 })
  originalName!: string;

  @Column({ type: 'varchar', length: 120 })
  mimeType!: string;

  @Column({ type: 'bigint' })
  sizeBytes!: number;

  @Column({ type: 'varchar', length: 600 })
  storageKey!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  storageBucket?: string;

  @Column({ type: 'enum', enum: DocumentStatus, default: DocumentStatus.UPLOADED })
  status!: DocumentStatus;

  @Column({ type: 'float', default: 0 })
  confidenceScore!: number;

  @Column({ type: 'jsonb', nullable: true })
  extractedData?: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  aiMeta?: Record<string, unknown> | null;

  @Column({ type: 'jsonb', default: [] })
  anomalies!: Array<Record<string, unknown>>;

  @Column({ type: 'text', nullable: true })
  reviewerNotes?: string;

  @Column({ type: 'uuid', nullable: true })
  reviewerId?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reviewerId' })
  reviewer?: User;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Transaction, (txn) => txn.document)
  transactions?: Transaction[];
}
