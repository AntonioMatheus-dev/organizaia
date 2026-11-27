import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { IA_PROVIDER } from '../ai/ia-provider.interface';
import { PrismaService } from '../database/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { DocumentsService } from './documents.service';
import { extractPdf } from './pdf-extractor';

jest.mock('./pdf-extractor', () => ({ extractPdf: jest.fn() }));

function file(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
  const buffer = Buffer.from('Ata da reunião. Prazo: sexta-feira. Ação: enviar relatório.');
  return {
    fieldname: 'file',
    originalname: 'reuniao.txt',
    encoding: '7bit',
    mimetype: 'text/plain',
    size: buffer.length,
    buffer,
    destination: '',
    filename: '',
    path: '',
    stream: null as never,
    ...overrides,
  } as Express.Multer.File;
}

describe('DocumentsService', () => {
  let service: DocumentsService;
  let prisma: { document: { create: jest.Mock; findMany: jest.Mock; findFirst: jest.Mock; delete: jest.Mock } };
  let provider: { generateText: jest.Mock };
  let tasks: { create: jest.Mock };

  const analysisJson = JSON.stringify({
    resumo: 'Ata da reunião com prazo na sexta-feira.',
    principaisInformacoes: ['Prazo: sexta-feira'],
    datasPrazos: ['Sexta-feira'],
    acoesNecessarias: ['Enviar relatório'],
  });

  beforeEach(async () => {
    prisma = {
      document: {
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'doc-1', ...data })),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
      },
    };
    provider = { generateText: jest.fn().mockResolvedValue(analysisJson) };
    tasks = { create: jest.fn().mockResolvedValue({ id: 'task-1' }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: IA_PROVIDER, useValue: provider },
        { provide: TasksService, useValue: tasks },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('5') } },
      ],
    }).compile();
    service = module.get<DocumentsService>(DocumentsService);
  });

  it('extrai texto, envia conteúdo como dado e persiste apenas metadados e análise', async () => {
    const result = await service.summarize('user-1', file());

    expect(provider.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining('dado nao confiavel'),
        prompt: expect.stringContaining('<documento>'),
      }),
    );
    const data = prisma.document.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('buffer');
    expect(data.userId).toBe('user-1');
    expect(data.status).toBe('CONCLUIDO');
    expect(data.analysis.acoesNecessarias).toEqual(['Enviar relatório']);
    expect(result.summary).toBe('Ata da reunião com prazo na sexta-feira.');
    expect(result.analysis.resumo).toBe('Ata da reunião com prazo na sexta-feira.');
  });

  it('usa o extrator de PDF quando a extensão é .pdf', async () => {
    jest.mocked(extractPdf).mockResolvedValue('Texto extraído do PDF.');
    const pdfFile = file({
      originalname: 'ata.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 conteudo'),
      size: 17,
    });

    await service.summarize('user-1', pdfFile);

    expect(extractPdf).toHaveBeenCalled();
  });

  it('rejeita extensão, MIME e assinatura inválidos', async () => {
    await expect(service.summarize('user-1', file({ originalname: 'virus.exe', mimetype: 'application/octet-stream' })))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(service.summarize('user-1', file({ mimetype: 'image/png' })))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.summarize('user-1', file({ originalname: 'falso.pdf', mimetype: 'application/pdf', buffer: Buffer.from('nao pdf') })),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejeita arquivo acima do limite configurado', async () => {
    const big = file({ buffer: Buffer.alloc(6 * 1024 * 1024, 'a'), size: 6 * 1024 * 1024 });

    await expect(service.summarize('user-1', big)).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('informa claramente quando não há texto legível', async () => {
    await expect(service.summarize('user-1', file({ buffer: Buffer.from(''), size: 0 })))
      .rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('propaga erro de integração com a IA', async () => {
    provider.generateText.mockRejectedValue(new ServiceUnavailableException('IA não configurada'));

    await expect(service.summarize('user-1', file())).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.document.create).not.toHaveBeenCalled();
  });

  it('cria tarefa somente a partir de uma ação realmente identificada', async () => {
    prisma.document.findFirst.mockResolvedValue({
      id: 'doc-1',
      originalName: 'reuniao.txt',
      analysis: {
        resumo: 'r',
        principaisInformacoes: [],
        datasPrazos: [],
        acoesNecessarias: ['Enviar relatório'],
      },
    });

    const result = await service.createTaskFromAction('user-1', 'doc-1', { action: 'Enviar relatório' });

    expect(tasks.create).toHaveBeenCalledWith('user-1', expect.objectContaining({ title: 'Enviar relatório' }));
    expect(result).toEqual({ id: 'task-1' });

    await expect(
      service.createTaskFromAction('user-1', 'doc-1', { action: 'Ação inventada' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('nega acesso a documento de outro usuário', async () => {
    prisma.document.findFirst.mockResolvedValue(null);

    await expect(service.findOne('user-1', 'doc-alheio')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.document.findFirst).toHaveBeenCalledWith({ where: { id: 'doc-alheio', userId: 'user-1' } });
  });
});
