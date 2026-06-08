import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Database } from 'better-sqlite3';
import { DataSourceOptions } from 'typeorm';
import { Balance } from '../balances/entities/balance.entity';
import { BalanceLedgerEntry } from '../balances/entities/balance-ledger-entry.entity';
import { TimeOffRequest } from '../time-off-requests/entities/time-off-request.entity';
import { MockHCMBalance } from '../mock-hcm/entities/mock-hcm-balance.entity';
import { MockHCMTransaction } from '../mock-hcm/entities/mock-hcm-transaction.entity';
import { SnakeNamingStrategy } from './snake-naming.strategy';

export interface IDataSourceParams {
  databasePath: string;
  synchronize: boolean;
  logging: boolean;
}

const MEMORY_DATABASE = ':memory:';
const BUSY_TIMEOUT_MS = 5000;

export function buildDataSourceOptions(
  params: IDataSourceParams,
): DataSourceOptions {
  if (params.databasePath !== MEMORY_DATABASE) {
    mkdirSync(dirname(params.databasePath), { recursive: true });
  }
  return {
    type: 'better-sqlite3',
    database: params.databasePath,
    synchronize: params.synchronize,
    logging: params.logging,
    namingStrategy: new SnakeNamingStrategy(),
    entities: [
      Balance,
      BalanceLedgerEntry,
      TimeOffRequest,
      MockHCMBalance,
      MockHCMTransaction,
    ],
    prepareDatabase: (db: Database): void => {
      db.pragma('foreign_keys = ON');
      db.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
      if (params.databasePath !== MEMORY_DATABASE) {
        db.pragma('journal_mode = WAL');
      }
    },
  };
}
