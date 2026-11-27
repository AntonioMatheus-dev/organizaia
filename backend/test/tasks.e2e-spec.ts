import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { Status } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Tarefas (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenA: string;
  let tokenB: string;
  let taskId: string;
  const prefix = `e2e-tasks-${Date.now()}`;
  const emailA = `${prefix}-a@example.com`;
  const emailB = `${prefix}-b@example.com`;

  async function register(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Usuário E2E', email, password: 'Senha@123' })
      .expect(201);
    return response.body.data.accessToken;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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

  it('cria uma tarefa com valores padrão', async () => {
    const response = await request(app.getHttpServer())
      .post('/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Organizar documentos' })
      .expect(201);

    taskId = response.body.data.id;
    expect(response.body.data.status).toBe(Status.PENDENTE);
    expect(response.body.data.priority).toBe('MEDIA');
    expect(taskId).toEqual(expect.any(String));
  });

  it('conclui a tarefa e preenche a data de conclusão', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: Status.CONCLUIDA })
      .expect(200);

    expect(response.body.data.status).toBe(Status.CONCLUIDA);
    expect(response.body.data.completedAt).not.toBeNull();
  });

  it('reabre a tarefa e limpa a data de conclusão', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: Status.EM_ANDAMENTO })
      .expect(200);

    expect(response.body.data.completedAt).toBeNull();
  });

  it('atualiza título e prioridade', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Organizar documentos urgentes', priority: 'URGENTE' })
      .expect(200);

    expect(response.body.data.title).toBe('Organizar documentos urgentes');
    expect(response.body.data.priority).toBe('URGENTE');
  });

  it('lista tarefas filtrando por título', async () => {
    const response = await request(app.getHttpServer())
      .get('/tasks?search=urgentes')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(response.body.data.items).toHaveLength(1);
    expect(response.body.data.items[0].id).toBe(taskId);
  });

  it('não permite que outro usuário acesse a tarefa', async () => {
    await request(app.getHttpServer())
      .get(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Invasão' })
      .expect(404);
  });

  it('mantém listas isoladas por usuário', async () => {
    const response = await request(app.getHttpServer())
      .get('/tasks')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    expect(response.body.data.items).toHaveLength(0);
  });

  it('calcula o dashboard com indicadores reais', async () => {
    const response = await request(app.getHttpServer())
      .get('/tasks/stats')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(response.body.data.total).toBe(1);
    expect(response.body.data.inProgress).toBe(1);
    expect(response.body.data.weeklyProductivity).toHaveLength(7);
  });

  it('marca tarefa vencida como atrasada e a exclui', async () => {
    const created = await request(app.getHttpServer())
      .post('/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Tarefa vencida', dueDate: '2020-01-01T00:00:00.000Z' })
      .expect(201);

    expect(created.body.data.isOverdue).toBe(true);

    const overdue = await request(app.getHttpServer())
      .get('/tasks?onlyOverdue=true')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    expect(overdue.body.data.items.some((task: { id: string }) => task.id === created.body.data.id)).toBe(true);

    await request(app.getHttpServer())
      .delete(`/tasks/${created.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });

  it('rejeita status inválido', async () => {
    await request(app.getHttpServer())
      .patch(`/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'INVALIDO' })
      .expect(400);
  });
});
