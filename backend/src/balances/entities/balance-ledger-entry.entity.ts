import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { BalanceLedgerEntryType } from './balance-ledger-entry-type.enum';
import { LedgerSource } from './ledger-source.enum';

@Entity('balance_ledger_entries')
@Index('idx_ledger_employee_location', ['employeeId', 'locationId'])
@Index('idx_ledger_related_request', ['relatedRequestId'])
export class BalanceLedgerEntry extends BaseEntity {
  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'simple-enum', enum: BalanceLedgerEntryType })
  type: BalanceLedgerEntryType;

  @Column({ type: 'integer' })
  amountDays: number;

  @Column({ type: 'integer' })
  balanceBefore: number;

  @Column({ type: 'integer' })
  balanceAfter: number;

  @Column({ type: 'text', nullable: true })
  relatedRequestId: string | null;

  @Column({ type: 'simple-enum', enum: LedgerSource })
  source: LedgerSource;

  @Column({ type: 'text', nullable: true })
  reason: string | null;
}
