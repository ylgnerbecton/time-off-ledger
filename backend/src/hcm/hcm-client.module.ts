import { Module } from '@nestjs/common';
import { MockHCMModule } from '../mock-hcm/mock-hcm.module';
import { HCM_CLIENT } from './hcm-client.interface';
import { MockHCMClient } from './mock-hcm.client';

@Module({
  imports: [MockHCMModule],
  providers: [{ provide: HCM_CLIENT, useClass: MockHCMClient }],
  exports: [HCM_CLIENT],
})
export class HCMClientModule {}
