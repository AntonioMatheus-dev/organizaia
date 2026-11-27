import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Document, Prisma } from '@prisma/client';
import { IAProvider, IA_PROVIDER } from '../ai/ia-provider.interface';
import { asStringArray, parseJsonObject } from '../common/utils/json';
import { PrismaService } from '../database/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { CreateTaskFromActionDto } from './dto/create-task-from-action.dto';
import { DocumentAnalysis } from './document-analysis.interface';
import { validateUploadedFile } from './file-validator';
import { buildDocumentPrompt, DOCUMENT_ANALYSIS_SYSTEM } from './prompts/document.prompts';
import { extractPdf } from './pdf-extractor';
import { extractTxt } from './txt-extractor';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(IA_PROVIDER) private readonly provider: IAProvider,
    private readonly tasks: TasksService,
    private readonly config: ConfigService,
  ) {}

  async summarize(userId: string, file: Express.Multer.File) {
    const maxBytes = Number(this.config.get<string>('MAX_FILE_SIZE_MB') ?? 5) * 1024 * 1024;
    validateUploadedFile(file, maxBytes);

    const text = file.originalname.toLowerCase().endsWith('.pdf')
      ? await extractPdf(file.buffer)
      : extractTxt(file.buffer);

    if (!text) {
      throw new UnprocessableEntityException(
        'Não foi possível extrair texto legível do arquivo. Verifique se o documento contém texto selecionável.',
      );
    }

    let analysis: DocumentAnalysis;
    try {
      const raw = await this.provider.generateText({
        system: DOCUMENT_ANALYSIS_SYSTEM,
        prompt: buildDocumentPrompt(text),
      });
      analysis = this.normalizeAnalysis(parseJsonObject(raw));
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Não foi possível analisar o documento com a IA.');
    }

    const document = await this.prisma.document.create({
      data: {
        userId,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        summary: analysis.resumo,
        analysis: analysis as unknown as Prisma.InputJsonValue,
        status: 'CONCLUIDO',
      },
    });
    return { ...document, analysis };
  }

  findAll(userId: string) {
    return this.prisma.document.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  async findOne(userId: string, id: string) {
    return this.findOwned(userId, id);
  }

  async remove(userId: string, id: string) {
    const document = await this.findOwned(userId, id);
    await this.prisma.document.delete({ where: { id: document.id } });
    return { message: 'Documento removido com sucesso', id: document.id };
  }

  async createTaskFromAction(userId: string, id: string, dto: CreateTaskFromActionDto) {
    const document = await this.findOwned(userId, id);
    const analysis = document.analysis as unknown as DocumentAnalysis | null;
    const actions = analysis?.acoesNecessarias ?? [];
    const action = actions.find((item) => item.trim() === dto.action.trim());
    if (!action) {
      throw new BadRequestException('A ação informada não consta na análise deste documento.');
    }

    return this.tasks.create(userId, {
      title: action.slice(0, 150),
      description: `Ação extraída do documento ${document.originalName}.`.slice(0, 2000),
    });
  }

  private async findOwned(userId: string, id: string): Promise<Document> {
    const document = await this.prisma.document.findFirst({ where: { id, userId } });
    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }
    return document;
  }

  private normalizeAnalysis(parsed: Record<string, unknown>): DocumentAnalysis {
    return {
      resumo:
        typeof parsed.resumo === 'string' && parsed.resumo.trim()
          ? parsed.resumo.trim()
          : 'Não foi possível identificar um resumo no conteúdo fornecido.',
      principaisInformacoes: asStringArray(parsed.principaisInformacoes),
      datasPrazos: asStringArray(parsed.datasPrazos),
      acoesNecessarias: asStringArray(parsed.acoesNecessarias),
    };
  }
}
