import { Module } from '@nestjs/common';
import { BalancesModule } from '../balances/balances.module';
import { HCMController } from './hcm.controller';

@Module({
  imports: [BalancesModule],
  controllers: [HCMController],
})
export class HCMModule {}
