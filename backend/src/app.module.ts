import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BalancesModule } from './balances/balances.module';
import configuration from './config/configuration';
import { validateEnvironment } from './config/validation';
import { DatabaseModule } from './database/database.module';
import { HCMModule } from './hcm/hcm.module';
import { HealthModule } from './health/health.module';
import { MockHCMModule } from './mock-hcm/mock-hcm.module';
import { TimeOffRequestsModule } from './time-off-requests/time-off-requests.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validate: validateEnvironment,
    }),
    DatabaseModule,
    HealthModule,
    MockHCMModule,
    BalancesModule,
    HCMModule,
    TimeOffRequestsModule,
  ],
})
export class AppModule {}
