import { INestApplication } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Server } from 'node:http';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { HCMUnavailableException } from '../src/common/exceptions/domain.exceptions';
import {
  IHCMBalanceSnapshot,
  IHCMClient,
  IHCMFileTimeOffReceipt,
} from '../src/hcm/hcm-client.interface';

export async function createTestApp(
  customize?: (builder: TestingModuleBuilder) => void,
): Promise<INestApplication> {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_PATH = ':memory:';
  process.env.DATABASE_SYNCHRONIZE = 'true';
  process.env.DATABASE_LOGGING = 'false';
  process.env.SWAGGER_ENABLED = 'false';

  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (customize) {
    customize(builder);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app);
  await app.listen(0);
  return app;
}

export function httpServer(app: INestApplication): Server {
  return app.getHttpServer() as Server;
}

export async function resetDatabase(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.query('DELETE FROM balance_ledger_entries');
  await dataSource.query('DELETE FROM time_off_requests');
  await dataSource.query('DELETE FROM balances');
  await dataSource.query('DELETE FROM mock_hcm_transactions');
  await dataSource.query('DELETE FROM mock_hcm_balances');
}

export function createTechnicalFailureHcmClient(
  availableDays: number,
): IHCMClient {
  return {
    getBalance(
      employeeId: string,
      locationId: string,
    ): Promise<IHCMBalanceSnapshot> {
      return Promise.resolve({ employeeId, locationId, availableDays });
    },
    fileTimeOff(): Promise<IHCMFileTimeOffReceipt> {
      return Promise.reject(new HCMUnavailableException());
    },
    getBatchCorpus(): Promise<IHCMBalanceSnapshot[]> {
      return Promise.resolve([]);
    },
  };
}
