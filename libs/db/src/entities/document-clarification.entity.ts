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
import { Document } from './document.entity';
import { User } from './user.entity';

@Entity({ name: 'document_clarifications' })
@Index(['documentId', 'status'])
export class DocumentClarification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'uuid' })
  documentId!: string;

  @ManyToOne(() => Document, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documentId' })
  document?: Document;

  @Column({ type: 'uuid', nullable: true })
  transactionId?: string | null;

  @Column({ type: 'uuid' })
  requestedById!: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requestedById' })
  requestedBy?: User;

  @Column({ type: 'varchar', length: 60 })
  requestType!: string;

  @Column({ type: 'varchar', length: 20, default: 'MEDIUM' })
  priority!: string;

  @Column({ type: 'varchar', length: 20, default: 'OPEN' })
  status!: string;

  @Column({ type: 'text' })
  message!: string;

  @Column({ type: 'text', nullable: true })
  reply?: string | null;

  @Column({ type: 'uuid', nullable: true })
  repliedById?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'repliedById' })
  repliedBy?: User;

  @Column({ type: 'timestamptz', nullable: true })
  repliedAt?: Date | null;

  @Column({ type: 'uuid', nullable: true })
  resolvedById?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'resolvedById' })
  resolvedBy?: User;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
