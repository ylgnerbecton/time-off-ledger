import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MockHCMBalance } from './entities/mock-hcm-balance.entity';
import { MockHCMTransaction } from './entities/mock-hcm-transaction.entity';
import { MockHCMController } from './mock-hcm.controller';
import { MockHCMService } from './mock-hcm.service';

@Module({
  imports: [TypeOrmModule.forFeature([MockHCMBalance, MockHCMTransaction])],
  controllers: [MockHCMController],
  providers: [MockHCMService],
  exports: [MockHCMService],
})
export class MockHCMModule {}
