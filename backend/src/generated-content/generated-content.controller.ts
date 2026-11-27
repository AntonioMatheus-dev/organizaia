import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotFoundResponse, UnauthorizedResponse, ValidationErrorResponse } from '../common/swagger/responses';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateGeneratedContentDto } from './dto/create-generated-content.dto';
import { UpdateGeneratedContentDto } from './dto/update-generated-content.dto';
import { GeneratedContentService } from './generated-content.service';

const example = {
  id: 'c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f',
  userId: '9d7bbe67-2527-4554-a0ba-12733aa8baf1',
  title: 'E-mail sobre reunião',
  type: 'EMAIL_PROFISSIONAL',
  content: 'Prezados, ...',
  status: 'RASCUNHO',
  createdAt: '2026-11-27T12:00:00.000Z',
  updatedAt: '2026-11-27T12:00:00.000Z',
};
const wrapped = (data: unknown) => ({ success: true, data, timestamp: '2026-11-27T12:00:00.000Z' });

@ApiTags('Conteúdo gerado')
@ApiBearerAuth()
@Controller('generated-content')
export class GeneratedContentController {
  constructor(private readonly service: GeneratedContentService) {}

  @Post()
  @ApiOperation({ summary: 'Salva um texto gerado como rascunho' })
  @ApiResponse({ status: 201, description: 'Rascunho criado', content: { 'application/json': { example: wrapped(example) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateGeneratedContentDto) {
    return this.service.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista os rascunhos do usuário autenticado' })
  @ApiResponse({ status: 200, description: 'Rascunhos', content: { 'application/json': { example: wrapped([example]) } } })
  @ApiResponse(UnauthorizedResponse)
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retorna um rascunho' })
  @ApiResponse({ status: 200, description: 'Rascunho encontrado', content: { 'application/json': { example: wrapped(example) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita um rascunho (inclusive alterar status)' })
  @ApiResponse({ status: 200, description: 'Rascunho atualizado', content: { 'application/json': { example: wrapped(example) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateGeneratedContentDto) {
    return this.service.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Exclui um rascunho' })
  @ApiResponse({ status: 200, description: 'Rascunho excluído', content: { 'application/json': { example: wrapped({ message: 'Rascunho excluído com sucesso', id: example.id }) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user.id, id);
  }
}
