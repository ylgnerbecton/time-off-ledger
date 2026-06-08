import { Column, Entity, Index, Unique, UpdateDateColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { isoDateTransformer } from '../../common/transformers/iso-date.transformer';
import { TimeOffRequestStatus } from './time-off-request-status.enum';

@Entity('time_off_requests')
@Unique('uq_time_off_requests_idempotency_key', ['idempotencyKey'])
@Index('idx_time_off_requests_employee_location', ['employeeId', 'locationId'])
@Index('idx_time_off_requests_status', ['status'])
export class TimeOffRequest extends BaseEntity {
  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'integer' })
  requestedDays: number;

  @Column({ type: 'simple-enum', enum: TimeOffRequestStatus })
  status: TimeOffRequestStatus;

  @Column({ type: 'text', nullable: true })
  managerId: string | null;

  @Column({ type: 'text', nullable: true })
  idempotencyKey: string | null;

  @Column({ type: 'text', nullable: true })
  hcmReferenceId: string | null;

  @Column({ type: 'text', nullable: true })
  hcmError: string | null;

  @UpdateDateColumn({ type: 'datetime', transformer: isoDateTransformer })
  updatedAt: Date;

  @Column({ type: 'datetime', nullable: true, transformer: isoDateTransformer })
  approvedAt: Date | null;

  @Column({ type: 'datetime', nullable: true, transformer: isoDateTransformer })
  rejectedAt: Date | null;

  @Column({ type: 'datetime', nullable: true, transformer: isoDateTransformer })
  cancelledAt: Date | null;
}
