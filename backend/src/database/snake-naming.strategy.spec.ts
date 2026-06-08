import { SnakeNamingStrategy } from './snake-naming.strategy';

describe('SnakeNamingStrategy', () => {
  const strategy = new SnakeNamingStrategy();

  it('converts camelCase property names to snake_case columns', () => {
    expect(strategy.columnName('hcmAvailableDays', undefined, [])).toBe(
      'hcm_available_days',
    );
    expect(strategy.columnName('lastHcmSyncAt', undefined, [])).toBe(
      'last_hcm_sync_at',
    );
    expect(strategy.columnName('reservedDays', undefined, [])).toBe(
      'reserved_days',
    );
  });

  it('prefers an explicit custom column name', () => {
    expect(strategy.columnName('whatever', 'explicit_name', [])).toBe(
      'explicit_name',
    );
  });

  it('keeps an explicit table name', () => {
    expect(
      strategy.tableName('BalanceLedgerEntry', 'balance_ledger_entries'),
    ).toBe('balance_ledger_entries');
  });

  it('derives a snake_case table name when none is provided', () => {
    expect(strategy.tableName('TimeOffRequest', undefined)).toBe(
      'time_off_request',
    );
  });
});
