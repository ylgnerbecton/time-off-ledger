import { Column, Entity, Unique, UpdateDateColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { isoDateTransformer } from '../../common/transformers/iso-date.transformer';

@Entity('mock_hcm_balances')
@Unique('uq_mock_hcm_balances_employee_location', ['employeeId', 'locationId'])
export class MockHCMBalance extends BaseEntity {
  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'integer', default: 0 })
  availableDays: number;

  @UpdateDateColumn({ type: 'datetime', transformer: isoDateTransformer })
  updatedAt: Date;
}
