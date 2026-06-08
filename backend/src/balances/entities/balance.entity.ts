import { Column, Entity, Index, Unique, UpdateDateColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { isoDateTransformer } from '../../common/transformers/iso-date.transformer';

@Entity('balances')
@Unique('uq_balances_employee_location', ['employeeId', 'locationId'])
@Index('idx_balances_employee', ['employeeId'])
export class Balance extends BaseEntity {
  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'integer', default: 0 })
  hcmAvailableDays: number;

  @Column({ type: 'integer', default: 0 })
  reservedDays: number;

  @Column({ type: 'integer', default: 0 })
  version: number;

  @Column({ type: 'datetime', nullable: true, transformer: isoDateTransformer })
  lastHcmSyncAt: Date | null;

  @UpdateDateColumn({ type: 'datetime', transformer: isoDateTransformer })
  updatedAt: Date;
}
