import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HCMClientModule } from '../hcm/hcm-client.module';
import { BalancesController } from './balances.controller';
import { BalancesService } from './balances.service';
import { Balance } from './entities/balance.entity';
import { BalanceLedgerEntry } from './entities/balance-ledger-entry.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Balance, BalanceLedgerEntry]),
    HCMClientModule,
  ],
  controllers: [BalancesController],
  providers: [BalancesService],
  exports: [BalancesService],
})
export class BalancesModule {}
