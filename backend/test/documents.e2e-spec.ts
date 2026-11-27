import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { unlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { IA_PROVIDER } from '../src/ai/ia-provider.interface';
import { PrismaService } from '../src/database/prisma.service';

jest.mock('../src/documents/pdf-extractor', () => ({
  extractPdf: jest.fn().mockResolvedValue('Ata da reuniao mensal com pauta de relatorios.'),
}));

describe('Documentos (e2e com provedor falso)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenA: string;
  let tokenB: string;
  let documentId: string;
  const prefix = `e2e-docs-${Date.now()}`;
  const emailA = `${prefix}-a@example.com`;
  const emailB = `${prefix}-b@example.com`;

  const fakeProvider = {
    generateText: jest.fn(async ({ prompt }: { prompt: string }) => {
      const extracted = prompt.match(/<documento>\n([\s\S]*?)\n<\/documento>/)?.[1] ?? '';
      return JSON.stringify({
        resumo: `Texto extraído: ${extracted.slice(0, 120)}`,
        principaisInformacoes: ['Pauta: relatório mensal'],
        datasPrazos: ['Sexta-feira'],
        acoesNecessarias: ['Enviar o relatório até sexta-feira'],
      });
    }),
  };

  function buildPdf(text: string): Buffer {
    const stream = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, '\\$&')}) Tj ET\n`;
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ];

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [];
    objects.forEach((body, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((offset) => {
      pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    return Buffer.from(pdf, 'latin1');
  }

  async function register(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Usuario E2E', email, password: 'Senha@123' })
      .expect(201);
    return response.body.data.accessToken;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'chave-temporaria-para-testes-e2e-123456789';
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(IA_PROVIDER)
      .useValue(fakeProvider)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    tokenA = await register(emailA);
    tokenB = await register(emailB);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    }
    if (app) {
      await app.close();
    }
  });

  it('envia um TXT e recebe a análise em seções', async () => {
    const response = await request(app.getHttpServer())
      .post('/documents/summarize')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('Ata da reunião. Relatório mensal. Prazo: sexta-feira.'), {
        filename: 'ata.txt',
        contentType: 'text/plain',
      })
      .expect(201);

    documentId = response.body.data.id;
    expect(response.body.data.status).toBe('CONCLUIDO');
    expect(response.body.data.analysis.resumo).toContain('Ata da reunião');
    expect(response.body.data.analysis.acoesNecessarias).toHaveLength(1);
    expect(response.body.data.originalName).toBe('ata.txt');
  });

  it('extrai texto de um PDF real e apresenta o resumo', async () => {
    const pdfPath = join(tmpdir(), `organizaia-e2e-${Date.now()}.pdf`);
    writeFileSync(pdfPath, buildPdf('Ata da reuniao mensal com pauta de relatorios.'));

    try {
      const response = await request(app.getHttpServer())
        .post('/documents/summarize')
        .set('Authorization', `Bearer ${tokenA}`)
        .attach('file', pdfPath, 'ata.pdf')
        .expect(201);

      expect(response.body.data.status).toBe('CONCLUIDO');
      expect(response.body.data.analysis.resumo).toContain('Ata da reuniao');
    } finally {
      unlinkSync(pdfPath);
    }
  });

  it('lista e consulta o documento salvo', async () => {
    const list = await request(app.getHttpServer())
      .get('/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(list.body.data).toHaveLength(2);

    const detail = await request(app.getHttpServer())
      .get(`/documents/${documentId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(detail.body.data.analysis.datasPrazos).toContain('Sexta-feira');
  });

  it('transforma uma ação identificada em tarefa', async () => {
    await request(app.getHttpServer())
      .post(`/documents/${documentId}/actions`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'Enviar o relatório até sexta-feira' })
      .expect(201);

    const tasks = await request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(tasks.body.data.items[0].title).toBe('Enviar o relatório até sexta-feira');

    await request(app.getHttpServer())
      .post(`/documents/${documentId}/actions`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'Ação que não existe no documento' })
      .expect(400);
  });

  it('rejeita formato, assinatura e conteúdo inválidos', async () => {
    await request(app.getHttpServer())
      .post('/documents/summarize')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('teste'), { filename: 'script.exe', contentType: 'application/octet-stream' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/documents/summarize')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('nao é pdf'), { filename: 'falso.pdf', contentType: 'application/pdf' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/documents/summarize')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from(''), { filename: 'vazio.txt', contentType: 'text/plain' })
      .expect(422);
  });

  it('mantém documentos isolados por usuário', async () => {
    await request(app.getHttpServer())
      .get(`/documents/${documentId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    const list = await request(app.getHttpServer())
      .get('/documents')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(list.body.data).toHaveLength(0);
  });

  it('bloqueia upload sem autenticação e exclui o documento', async () => {
    await request(app.getHttpServer())
      .post('/documents/summarize')
      .attach('file', Buffer.from('teste'), { filename: 'a.txt', contentType: 'text/plain' })
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/documents/${documentId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });
});
