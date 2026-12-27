import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Document } from './document.entity';
import { User } from './user.entity';

@Entity({ name: 'document_events' })
@Index(['documentId', 'createdAt'])
export class DocumentEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'uuid' })
  documentId!: string;

  @ManyToOne(() => Document, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documentId' })
  document?: Document;

  @Column({ type: 'varchar', length: 80 })
  eventType!: string;

  @Column({ type: 'varchar', length: 40, default: 'SYSTEM' })
  actorKind!: string;

  @Column({ type: 'uuid', nullable: true })
  actorId?: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'actorId' })
  actor?: User;

  @Column({ type: 'text', nullable: true })
  summary?: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown> | null;

  @Column({ type: 'int', nullable: true })
  durationMs?: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
