import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';

@ApiTags('Sistema')
@Controller()
export class AppController {
  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Verifica a disponibilidade da API' })
  @ApiResponse({
    status: 200,
    description: 'API operacional',
    content: {
      'application/json': {
        example: {
          success: true,
          data: { status: 'ok', service: 'organizaia-api', timestamp: '2026-11-27T12:00:00.000Z' },
          timestamp: '2026-11-27T12:00:00.000Z',
        },
      },
    },
  })
  health() {
    return { status: 'ok', service: 'organizaia-api', timestamp: new Date().toISOString() };
  }
}
