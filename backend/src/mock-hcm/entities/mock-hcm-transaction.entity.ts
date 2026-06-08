import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { MockHCMTransactionStatus } from './mock-hcm-transaction-status.enum';

@Entity('mock_hcm_transactions')
@Index('idx_mock_hcm_transactions_request', ['requestId'])
export class MockHCMTransaction extends BaseEntity {
  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'text', nullable: true })
  requestId: string | null;

  @Column({ type: 'integer' })
  amountDays: number;

  @Column({ type: 'simple-enum', enum: MockHCMTransactionStatus })
  status: MockHCMTransactionStatus;

  @Column({ type: 'text', nullable: true })
  errorCode: string | null;
}
