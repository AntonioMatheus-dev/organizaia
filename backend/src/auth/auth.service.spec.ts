import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { MailerService } from '../common/mailer/mailer.service';
import { PrismaService } from '../database/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    passwordResetToken: {
      updateMany: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let jwt: { sign: jest.Mock };
  let mailer: { isConfigured: jest.Mock; sendPasswordReset: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      passwordResetToken: {
        updateMany: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    prisma.user.update.mockImplementation((args) => args);
    prisma.passwordResetToken.update.mockImplementation((args) => args);
    jwt = { sign: jest.fn().mockReturnValue('jwt-token') };
    mailer = {
      isConfigured: jest.fn().mockReturnValue(true),
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('1d') } },
        { provide: MailerService, useValue: mailer },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('cadastra usuário com hash bcrypt e nunca devolve passwordHash', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(({ data }) =>
      Promise.resolve({
        id: 'user-1',
        name: data.name,
        email: data.email,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const result = await service.register({
      name: 'Maria Silva',
      email: 'maria@email.com',
      password: 'Senha@123',
    });

    const hash = prisma.user.create.mock.calls[0][0].data.passwordHash;
    expect(hash).not.toBe('Senha@123');
    expect(await bcrypt.compare('Senha@123', hash)).toBe(true);
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.accessToken).toBe('jwt-token');
  });

  it('rejeita e-mail duplicado', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'outro' });

    await expect(
      service.register({ name: 'Maria', email: 'maria@email.com', password: 'Senha@123' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('autentica com senha correta', async () => {
    const passwordHash = await bcrypt.hash('Senha@123', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      name: 'Maria',
      email: 'maria@email.com',
      passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.login({ email: 'maria@email.com', password: 'Senha@123' });

    expect(result.user.id).toBe('user-1');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejeita senha incorreta', async () => {
    const passwordHash = await bcrypt.hash('Senha@123', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'maria@email.com',
      passwordHash,
    });

    await expect(
      service.login({ email: 'maria@email.com', password: 'Errada@123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejeita login de usuário inexistente sem vazar informação', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'ninguem@email.com', password: 'Senha@123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('bloqueia recuperação quando o SMTP não está configurado', async () => {
    mailer.isConfigured.mockReturnValue(false);

    await expect(
      service.forgotPassword({ email: 'maria@email.com' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('gera token com hash e envia e-mail sem expor o token no banco', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'maria@email.com' });

    const result = await service.forgotPassword({ email: 'maria@email.com' });

    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1', usedAt: null } }),
    );
    const created = prisma.passwordResetToken.create.mock.calls[0][0].data;
    expect(created.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(created.tokenHash).not.toEqual(mailer.sendPasswordReset.mock.calls[0][1]);
    expect(mailer.sendPasswordReset).toHaveBeenCalledWith('maria@email.com', expect.any(String));
    expect(result.message).toContain('Se o e-mail estiver cadastrado');
  });

  it('não cria token nem envia e-mail para usuário inexistente', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await service.forgotPassword({ email: 'ninguem@email.com' });

    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('rejeita token inválido ou expirado ao redefinir senha', async () => {
    prisma.passwordResetToken.findFirst.mockResolvedValue(null);

    await expect(
      service.resetPassword({ token: 'token-invalido', password: 'NovaSenha@456' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('redefine a senha e invalida o token em uma transação', async () => {
    prisma.passwordResetToken.findFirst.mockResolvedValue({ id: 'token-1', userId: 'user-1' });

    const result = await service.resetPassword({ token: 'token-valido', password: 'NovaSenha@456' });

    const [userUpdate, tokenUpdate] = prisma.$transaction.mock.calls[0][0];
    expect(userUpdate.where).toEqual({ id: 'user-1' });
    expect(await bcrypt.compare('NovaSenha@456', userUpdate.data.passwordHash)).toBe(true);
    expect(tokenUpdate.where).toEqual({ id: 'token-1' });
    expect(tokenUpdate.data.usedAt).toBeInstanceOf(Date);
    expect(result.message).toBe('Senha redefinida com sucesso');
  });
});
