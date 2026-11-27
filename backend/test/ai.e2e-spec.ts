import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { IA_PROVIDER } from '../src/ai/ia-provider.interface';
import { PrismaService } from '../src/database/prisma.service';

describe('Inteligência Artificial (e2e com provedor falso)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenA: string;
  let tokenB: string;
  const prefix = `e2e-ai-${Date.now()}`;
  const emailA = `${prefix}-a@example.com`;
  const emailB = `${prefix}-b@example.com`;

  const fakeProvider = {
    generateText: jest.fn(async ({ system }: { system: string }) => {
      if (system.includes('classificador')) {
        return JSON.stringify({ intent: 'CRIAR_TAREFA', confidence: 0.95 });
      }
      if (system.includes('redige textos')) {
        return 'Prezados, segue a solicitacao de informacoes sobre a reuniao.';
      }
      return JSON.stringify({
        intent: 'CRIAR_TAREFA',
        response: 'Identifiquei os dados da tarefa. Confirme para salvar.',
        task: {
          title: 'Entregar relatório',
          description: 'Relatório mensal',
          priority: 'ALTA',
          dueDate: '2026-12-01T17:00:00.000Z',
          category: 'Relatórios',
        },
      });
    }),
  };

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
    await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await app.close();
  });

  it('classifica uma solicitação', async () => {
    const response = await request(app.getHttpServer())
      .post('/ai/classify-request')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Crie uma tarefa para entregar o relatório' })
      .expect(201);

    expect(response.body.data.intent).toBe('CRIAR_TAREFA');
  });

  it('faz chat, devolve prévia e NÃO cria a tarefa automaticamente', async () => {
    const response = await request(app.getHttpServer())
      .post('/ai/chat')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Crie uma tarefa para entregar o relatório' })
      .expect(201);

    expect(response.body.data.conversationId).toEqual(expect.any(String));
    expect(response.body.data.intent).toBe('CRIAR_TAREFA');
    expect(response.body.data.preview.task.title).toBe('Entregar relatório');
    expect(response.body.data.preview.confirmationToken).toEqual(expect.any(String));

    const tasks = await request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(tasks.body.data.total).toBe(0);
  });

  it('cria a tarefa somente após confirmação explícita', async () => {
    const chat = await request(app.getHttpServer())
      .post('/ai/chat')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Crie outra tarefa' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/ai/confirm-task')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ token: chat.body.data.preview.confirmationToken })
      .expect(201);

    const tasks = await request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(tasks.body.data.total).toBe(1);
    expect(tasks.body.data.items[0].title).toBe('Entregar relatório');
  });

  it('rejeita token de confirmação inválido', async () => {
    await request(app.getHttpServer())
      .post('/ai/confirm-task')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ token: 'token-invalido' })
      .expect(400);
  });

  it('gera conteúdo, salva rascunho e permite editar e excluir', async () => {
    const generated = await request(app.getHttpServer())
      .post('/ai/generate-content')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'EMAIL_PROFISSIONAL',
        subject: 'Informações sobre reunião',
        objective: 'Solicitar confirmação da pauta',
        tone: 'FORMAL',
      })
      .expect(201);

    expect(generated.body.data.draft.status).toBe('RASCUNHO');

    const list = await request(app.getHttpServer())
      .get('/generated-content')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);

    await request(app.getHttpServer())
      .patch(`/generated-content/${generated.body.data.draft.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ content: 'Texto revisado pelo usuario.' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/generated-content/${generated.body.data.draft.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });

  it('mantém conversas e mensagens isoladas por usuário', async () => {
    const created = await request(app.getHttpServer())
      .post('/conversations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Minha conversa' })
      .expect(201);
    const conversationId = created.body.data.id;

    await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/messages`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Organize minhas atividades' })
      .expect(201);

    const detail = await request(app.getHttpServer())
      .get(`/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(detail.body.data.messages).toHaveLength(2);

    await request(app.getHttpServer())
      .get(`/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });

  it('bloqueia uso da IA sem token', async () => {
    await request(app.getHttpServer())
      .post('/ai/chat')
      .send({ message: 'Olá' })
      .expect(401);
  });
});
