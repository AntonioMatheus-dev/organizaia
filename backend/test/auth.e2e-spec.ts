import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Autenticação (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const email = `e2e-auth-${Date.now()}@example.com`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('registra, autentica e retorna o perfil do usuário', async () => {
    const registered = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Usuário E2E', email, password: 'Senha@123' })
      .expect(201);

    expect(registered.body.success).toBe(true);
    expect(registered.body.data.accessToken).toEqual(expect.any(String));
    expect(registered.body.data.user).not.toHaveProperty('passwordHash');

    const loggedIn = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'Senha@123' })
      .expect(200);

    expect(loggedIn.body.data.accessToken).toEqual(expect.any(String));

    const profile = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${loggedIn.body.data.accessToken}`)
      .expect(200);

    expect(profile.body.data.email).toBe(email);
  });

  it('bloqueia rotas privadas sem token', async () => {
    const response = await request(app.getHttpServer()).get('/auth/me').expect(401);
    expect(response.body.success).toBe(false);
  });

  it('rejeita cadastro com senha fraca', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Teste', email: `fraca-${Date.now()}@example.com`, password: '123' })
      .expect(400);
  });

  it('rejeita login com senha incorreta', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'SenhaErrada@123' })
      .expect(401);
  });
});
