import { Body, Controller, Post, UseGuards } from '@nestjs/common';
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
import { ChatDto } from './dto/chat.dto';
import { ClassifyRequestDto } from './dto/classify-request.dto';
import { ConfirmTaskDto } from './dto/confirm-task.dto';
import { GenerateContentDto } from './dto/generate-content.dto';

const wrapped = (data: unknown) => ({ success: true, data, timestamp: '2026-11-27T12:00:00.000Z' });

@ApiTags('Inteligência Artificial')
@ApiBearerAuth()
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @ApiOperation({ summary: 'Envia uma mensagem ao assistente e mantém o contexto da conversa' })
  @ApiResponse({
    status: 201,
    description: 'Resposta da IA. Quando há criação de tarefa, traz prévia e token de confirmação (a tarefa NÃO é salva).',
    content: {
      'application/json': {
        example: wrapped({
          conversationId: 'd3b07384-d9a0-4b3f-9a3e-3f6b0a1c2d3e',
          message: { id: 'm1', role: 'ASSISTANT', content: 'Encontrei os seguintes dados...' },
          intent: 'CRIAR_TAREFA',
          preview: {
            intent: 'CRIAR_TAREFA',
            task: { title: 'Entregar relatório', priority: 'ALTA', dueDate: '2026-11-27T17:00:00.000Z' },
            confirmationToken: 'eyJhbGciOiJIUzI1NiJ9...',
          },
        }),
      },
    },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  @ApiResponse(ServiceUnavailableResponse)
  @ApiResponse(TooManyRequestsResponse)
  chat(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChatDto) {
    return this.aiService.chat(user.id, dto);
  }

  @Post('classify-request')
  @ApiOperation({ summary: 'Classifica a intenção de uma solicitação em linguagem natural' })
  @ApiResponse({
    status: 201,
    description: 'Intenção identificada',
    content: { 'application/json': { example: wrapped({ intent: 'CRIAR_TAREFA', confidence: 0.92 }) } },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(ServiceUnavailableResponse)
  @ApiResponse(TooManyRequestsResponse)
  classify(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClassifyRequestDto) {
    return this.aiService.classify(user.id, dto);
  }

  @Post('generate-content')
  @ApiOperation({ summary: 'Gera um texto profissional e o salva como rascunho' })
  @ApiResponse({
    status: 201,
    description: 'Texto gerado e rascunho persistido',
    content: {
      'application/json': {
        example: wrapped({
          content: 'Prezados, ...',
          draft: { id: 'c1d2e3f4', type: 'EMAIL_PROFISSIONAL', status: 'RASCUNHO' },
        }),
      },
    },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(ServiceUnavailableResponse)
  @ApiResponse(TooManyRequestsResponse)
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateContentDto) {
    return this.aiService.generateContent(user.id, dto);
  }

  @Post('confirm-task')
  @ApiOperation({ summary: 'Confirma explicitamente uma prévia e cria a tarefa via regra de negócio' })
  @ApiResponse({
    status: 201,
    description: 'Tarefa criada após confirmação do usuário',
    content: { 'application/json': { example: wrapped({ id: 'task-1', title: 'Entregar relatório', status: 'PENDENTE' }) } },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(TooManyRequestsResponse)
  confirm(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConfirmTaskDto) {
    return this.aiService.confirmTask(user.id, dto);
  }
}
