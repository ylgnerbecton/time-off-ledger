import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BalancesModule } from '../balances/balances.module';
import { HCMClientModule } from '../hcm/hcm-client.module';
import { TimeOffRequest } from './entities/time-off-request.entity';
import { TimeOffRequestsController } from './time-off-requests.controller';
import { TimeOffRequestsService } from './time-off-requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TimeOffRequest]),
    BalancesModule,
    HCMClientModule,
  ],
  controllers: [TimeOffRequestsController],
  providers: [TimeOffRequestsService],
})
export class TimeOffRequestsModule {}
