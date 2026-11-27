import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotFoundResponse, UnauthorizedResponse, ValidationErrorResponse } from '../common/swagger/responses';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ConversationsService } from './conversations.service';

const conversationExample = {
  id: 'd3b07384-d9a0-4b3f-9a3e-3f6b0a1c2d3e',
  userId: '9d7bbe67-2527-4554-a0ba-12733aa8baf1',
  title: 'Organização da semana',
  createdAt: '2026-11-27T12:00:00.000Z',
  updatedAt: '2026-11-27T12:05:00.000Z',
};

const wrapped = (data: unknown) => ({ success: true, data, timestamp: '2026-11-27T12:00:00.000Z' });

@ApiTags('Conversas')
@ApiBearerAuth()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Post()
  @ApiOperation({ summary: 'Cria uma nova conversa com o assistente' })
  @ApiResponse({ status: 201, description: 'Conversa criada', content: { 'application/json': { example: wrapped(conversationExample) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateConversationDto) {
    return this.conversationsService.create(user.id, dto.title?.trim() || 'Nova conversa');
  }

  @Get()
  @ApiOperation({ summary: 'Lista as conversas do usuário autenticado' })
  @ApiResponse({ status: 200, description: 'Conversas ordenadas por atualização', content: { 'application/json': { example: wrapped([conversationExample]) } } })
  @ApiResponse(UnauthorizedResponse)
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.conversationsService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retorna uma conversa com todas as mensagens' })
  @ApiResponse({ status: 200, description: 'Conversa e mensagens', content: { 'application/json': { example: wrapped({ ...conversationExample, messages: [] }) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.conversationsService.findOne(user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Exclui uma conversa e suas mensagens' })
  @ApiResponse({ status: 200, description: 'Conversa excluída', content: { 'application/json': { example: wrapped({ message: 'Conversa excluída com sucesso', id: conversationExample.id }) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.conversationsService.remove(user.id, id);
  }
}
