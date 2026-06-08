import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthResponseDTO } from './dto/health-response.dto';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness probe for the service.' })
  @ApiOkResponse({ type: HealthResponseDTO })
  check(): HealthResponseDTO {
    return { status: 'ok' };
  }
}
