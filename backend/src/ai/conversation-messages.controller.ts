import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  NotFoundResponse,
  ServiceUnavailableResponse,
  TooManyRequestsResponse,
  UnauthorizedResponse,
  ValidationErrorResponse,
} from '../common/swagger/responses';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AiService } from './ai.service';
import { SendMessageDto } from './dto/send-message.dto';

@ApiTags('Inteligência Artificial')
@ApiBearerAuth()
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
@Controller()
export class ConversationMessagesController {
  constructor(private readonly aiService: AiService) {}

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Envia uma mensagem em uma conversa existente e recebe a resposta da IA' })
  @ApiResponse({
    status: 201,
    description: 'Mensagem processada',
    content: {
      'application/json': {
        example: {
          success: true,
          data: { conversationId: 'd3b07384', intent: 'DUVIDA_GERAL', preview: null },
          timestamp: '2026-11-27T12:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  @ApiResponse(ServiceUnavailableResponse)
  @ApiResponse(TooManyRequestsResponse)
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.aiService.chat(user.id, { conversationId: id, message: dto.message });
  }
}
