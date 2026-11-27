import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { extname } from 'path';
import { BadRequestException } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  NotFoundResponse,
  ServiceUnavailableResponse,
  UnauthorizedResponse,
  ValidationErrorResponse,
} from '../common/swagger/responses';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateTaskFromActionDto } from './dto/create-task-from-action.dto';
import { DocumentsService } from './documents.service';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const wrapped = (data: unknown) => ({ success: true, data, timestamp: '2026-11-27T12:00:00.000Z' });

const analysisExample = {
  id: 'e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b',
  userId: '9d7bbe67-2527-4554-a0ba-12733aa8baf1',
  originalName: 'reuniao.pdf',
  mimeType: 'application/pdf',
  fileSize: 20480,
  summary: 'O documento trata do planejamento da reunião mensal.',
  status: 'CONCLUIDO',
  createdAt: '2026-11-27T12:00:00.000Z',
  analysis: {
    resumo: 'O documento trata do planejamento da reunião mensal.',
    principaisInformacoes: ['A pauta inclui o relatório de atividades.'],
    datasPrazos: ['Sexta-feira, às 14h.'],
    acoesNecessarias: ['Enviar o relatório até sexta-feira.'],
  },
};

@ApiTags('Documentos')
@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('summarize')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
      fileFilter: (_request, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        if (extension === '.pdf' || extension === '.txt') {
          callback(null, true);
          return;
        }
        callback(new BadRequestException('Formato não aceito. Envie um arquivo PDF ou TXT.'), false);
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'Envia PDF/TXT, extrai o texto e retorna a análise em seções' })
  @ApiResponse({ status: 201, description: 'Documento analisado', content: { 'application/json': { example: wrapped(analysisExample) } } })
  @ApiResponse({ status: 400, description: 'Arquivo inválido (formato, MIME ou conteúdo)', content: { 'application/json': { example: { success: false, statusCode: 400, message: 'Formato não aceito. Envie um arquivo PDF ou TXT.' } } } })
  @ApiResponse({ status: 413, description: 'Arquivo acima do limite configurado' })
  @ApiResponse({ status: 422, description: 'Texto ilegível ou não extraível', content: { 'application/json': { example: { success: false, statusCode: 422, message: 'Não foi possível extrair texto legível do arquivo.' } } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(ServiceUnavailableResponse)
  summarize(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Express.Multer.File) {
    return this.documentsService.summarize(user.id, file);
  }

  @Get()
  @ApiOperation({ summary: 'Lista metadados e resumos dos documentos do usuário' })
  @ApiResponse({ status: 200, description: 'Documentos processados', content: { 'application/json': { example: wrapped([analysisExample]) } } })
  @ApiResponse(UnauthorizedResponse)
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.documentsService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retorna a análise completa de um documento' })
  @ApiResponse({ status: 200, description: 'Documento encontrado', content: { 'application/json': { example: wrapped(analysisExample) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documentsService.findOne(user.id, id);
  }

  @Post(':id/actions')
  @ApiOperation({ summary: 'Transforma uma ação identificada na análise em tarefa' })
  @ApiResponse({
    status: 201,
    description: 'Tarefa criada a partir da ação selecionada',
    content: { 'application/json': { example: wrapped({ id: 'task-1', title: 'Enviar o relatório até sexta-feira.' }) } },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  createTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateTaskFromActionDto,
  ) {
    return this.documentsService.createTaskFromAction(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove os metadados e a análise de um documento' })
  @ApiResponse({ status: 200, description: 'Documento removido', content: { 'application/json': { example: wrapped({ message: 'Documento removido com sucesso', id: analysisExample.id }) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documentsService.remove(user.id, id);
  }
}
