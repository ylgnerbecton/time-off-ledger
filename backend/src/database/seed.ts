import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { uuidv7 } from 'uuidv7';
import { Balance } from '../balances/entities/balance.entity';
import { MockHCMBalance } from '../mock-hcm/entities/mock-hcm-balance.entity';
import configuration from '../config/configuration';
import { buildDataSourceOptions } from './data-source';

interface ISeedBalance {
  employeeId: string;
  locationId: string;
  availableDays: number;
}

const SEED_BALANCES: ISeedBalance[] = [
  { employeeId: 'emp-001', locationId: 'loc-us', availableDays: 10 },
  { employeeId: 'emp-001', locationId: 'loc-br', availableDays: 6 },
  { employeeId: 'emp-002', locationId: 'loc-us', availableDays: 20 },
  { employeeId: 'emp-002', locationId: 'loc-br', availableDays: 8 },
  { employeeId: 'emp-003', locationId: 'loc-ca', availableDays: 15 },
  { employeeId: 'emp-003', locationId: 'loc-us', availableDays: 12 },
];

async function upsertMockHcmBalance(
  dataSource: DataSource,
  seed: ISeedBalance,
): Promise<void> {
  const repository = dataSource.getRepository(MockHCMBalance);
  const existing = await repository.findOne({
    where: { employeeId: seed.employeeId, locationId: seed.locationId },
  });
  if (existing) {
    existing.availableDays = seed.availableDays;
    await repository.save(existing);
    return;
  }
  await repository.save(
    repository.create({
      id: uuidv7(),
      employeeId: seed.employeeId,
      locationId: seed.locationId,
      availableDays: seed.availableDays,
    }),
  );
}

async function upsertLocalBalance(
  dataSource: DataSource,
  seed: ISeedBalance,
): Promise<void> {
  const repository = dataSource.getRepository(Balance);
  const existing = await repository.findOne({
    where: { employeeId: seed.employeeId, locationId: seed.locationId },
  });
  if (existing) {
    existing.hcmAvailableDays = seed.availableDays;
    existing.lastHcmSyncAt = new Date();
    await repository.save(existing);
    return;
  }
  await repository.save(
    repository.create({
      id: uuidv7(),
      employeeId: seed.employeeId,
      locationId: seed.locationId,
      hcmAvailableDays: seed.availableDays,
      reservedDays: 0,
      version: 0,
      lastHcmSyncAt: new Date(),
    }),
  );
}

async function seed(): Promise<void> {
  const logger = new Logger('Seed');
  const config = configuration();
  const dataSource = new DataSource(
    buildDataSourceOptions({
      databasePath: config.database.path,
      synchronize: true,
      logging: false,
    }),
  );
  await dataSource.initialize();
  for (const item of SEED_BALANCES) {
    await upsertMockHcmBalance(dataSource, item);
    await upsertLocalBalance(dataSource, item);
  }
  logger.log(
    `Seeded ${SEED_BALANCES.length} HCM balances and mirrored local balances at ${config.database.path}`,
  );
  await dataSource.destroy();
}

seed().catch((error: unknown) => {
  new Logger('Seed').error(
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
