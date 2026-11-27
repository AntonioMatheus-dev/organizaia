import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ParsedMail, simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Recuperação de senha (e2e com SMTP real)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let smtp: SMTPServer;
  const messages: ParsedMail[] = [];
  const email = `e2e-reset-${Date.now()}@example.com`;

  beforeAll(async () => {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = '1026';
    process.env.SMTP_SECURE = 'false';
    process.env.MAIL_FROM = 'OrganizaIA <teste@organizaia.local>';
    process.env.FRONTEND_URL = 'http://localhost:5173';

    smtp = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS', 'AUTH'],
      onData(stream, _session, callback) {
        let raw = '';
        stream.on('data', (chunk) => (raw += chunk.toString()));
        stream.on('end', async () => {
          try {
            messages.push(await simpleParser(raw));
            callback(null);
          } catch (error) {
            callback(error as Error);
          }
        });
      },
    });
    await new Promise<void>((resolve) => smtp.listen(1026, '127.0.0.1', resolve));

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Usuario Reset', email, password: 'Senha@123' })
      .expect(201);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
    await new Promise<void>((resolve) => smtp.close(() => resolve()));
  });

  async function waitForMessages(count: number): Promise<void> {
    const deadline = Date.now() + 5000;
    while (messages.length < count && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  it('envia e-mail real contendo o token de redefinição', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email })
      .expect(200);

    expect(response.body.data.message).toContain('Se o e-mail estiver cadastrado');
    await waitForMessages(1);
    expect(messages).toHaveLength(1);
    expect(messages[0].subject).toContain('Redefinição de senha');
    expect(messages[0].text).toMatch(/redefinir-senha\?token=[a-f0-9]{64}/);
  });

  it('não envia e-mail para endereço não cadastrado', async () => {
    await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: `desconhecido-${Date.now()}@example.com` })
      .expect(200);

    await waitForMessages(1);
    expect(messages).toHaveLength(1);
  });

  it('redefine a senha e invalida o token', async () => {
    const token = messages[0].text.match(/redefinir-senha\?token=([a-f0-9]{64})/)[1];

    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, password: 'NovaSenha@456' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'Senha@123' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'NovaSenha@456' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, password: 'OutraSenha@789' })
      .expect(400);
  });

  it('rejeita token malformado', async () => {
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: 'token-invalido', password: 'OutraSenha@789' })
      .expect(400);
  });
});
