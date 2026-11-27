import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ContentType, DraftStatus, Role } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsService } from '../conversations/conversations.service';
import { GeneratedContentService } from '../generated-content/generated-content.service';
import { MessagesService } from '../messages/messages.service';
import { TasksService } from '../tasks/tasks.service';
import { AiService } from './ai.service';
import { IA_PROVIDER } from './ia-provider.interface';

describe('AiService', () => {
  let service: AiService;
  let provider: { generateText: jest.Mock };
  let conversations: { create: jest.Mock; findOwned: jest.Mock; touch: jest.Mock };
  let messages: { create: jest.Mock };
  let generated: { create: jest.Mock };
  let tasks: { create: jest.Mock };
  let jwt: { sign: jest.Mock; verify: jest.Mock };

  beforeEach(async () => {
    provider = { generateText: jest.fn() };
    conversations = {
      create: jest.fn().mockResolvedValue({ id: 'conv-1' }),
      findOwned: jest.fn().mockResolvedValue({ id: 'conv-1' }),
      touch: jest.fn().mockResolvedValue(undefined),
    };
    messages = {
      create: jest.fn().mockImplementation((_id, role, content) =>
        Promise.resolve({ id: `msg-${messages.create.mock.calls.length}`, role, content }),
      ),
    };
    generated = { create: jest.fn().mockImplementation((_userId, dto) => Promise.resolve({ id: 'draft-1', ...dto })) };
    tasks = { create: jest.fn().mockResolvedValue({ id: 'task-1' }) };
    jwt = {
      sign: jest.fn().mockReturnValue('confirmation-token'),
      verify: jest.fn().mockReturnValue({
        sub: 'user-1',
        purpose: 'task-preview',
        preview: { title: 'Entregar relatório', priority: 'ALTA' },
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: IA_PROVIDER, useValue: provider },
        { provide: ConversationsService, useValue: conversations },
        { provide: MessagesService, useValue: messages },
        { provide: GeneratedContentService, useValue: generated },
        { provide: TasksService, useValue: tasks },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('classifica a solicitação a partir da resposta JSON da IA', async () => {
    provider.generateText.mockResolvedValue('{"intent":"CRIAR_TAREFA","confidence":0.9}');

    const result = await service.classify('user-1', { message: 'Crie uma tarefa' });

    expect(result).toEqual({ intent: 'CRIAR_TAREFA', confidence: 0.9 });
  });

  it('retorna DUVIDA_GERAL quando a IA responde algo inválido', async () => {
    provider.generateText.mockResolvedValue('nao entendi');

    const result = await service.classify('user-1', { message: 'oi' });

    expect(result.intent).toBe('DUVIDA_GERAL');
  });

  it('cria conversa, salva as duas mensagens e NÃO grava tarefa sem confirmação', async () => {
    provider.generateText.mockResolvedValue(
      JSON.stringify({
        intent: 'CRIAR_TAREFA',
        response: 'Encontrei os dados da tarefa.',
        task: { title: 'Entregar relatório', priority: 'ALTA', dueDate: '2026-12-01T17:00:00Z' },
      }),
    );

    const result = await service.chat('user-1', { message: 'Crie uma tarefa para entregar o relatório' });

    expect(conversations.create).toHaveBeenCalledWith('user-1', expect.any(String));
    expect(messages.create).toHaveBeenCalledTimes(2);
    expect(messages.create).toHaveBeenNthCalledWith(1, 'conv-1', Role.USER, expect.any(String));
    expect(messages.create).toHaveBeenNthCalledWith(2, 'conv-1', Role.ASSISTANT, expect.any(String));
    expect(tasks.create).not.toHaveBeenCalled();
    expect(result.preview).toEqual(
      expect.objectContaining({
        intent: 'CRIAR_TAREFA',
        confirmationToken: 'confirmation-token',
        task: expect.objectContaining({ title: 'Entregar relatório', priority: 'ALTA' }),
      }),
    );
  });

  it('não gera prévia quando a IA não extrai um título', async () => {
    provider.generateText.mockResolvedValue(
      JSON.stringify({ intent: 'CRIAR_TAREFA', response: 'Qual é o título?', task: { title: '' } }),
    );

    const result = await service.chat('user-1', { message: 'Crie uma tarefa' });

    expect(result.preview).toBeNull();
    expect(result.message.content).toBe('Qual é o título?');
  });

  it('reusa uma conversa existente quando informada', async () => {
    provider.generateText.mockResolvedValue(JSON.stringify({ intent: 'DUVIDA_GERAL', response: 'Ok' }));

    await service.chat('user-1', { conversationId: 'conv-1', message: 'Olá' });

    expect(conversations.findOwned).toHaveBeenCalledWith('user-1', 'conv-1');
    expect(conversations.create).not.toHaveBeenCalled();
  });

  it('cria a tarefa somente após confirmar o token', async () => {
    const result = await service.confirmTask('user-1', { token: 'confirmation-token' });

    expect(jwt.verify).toHaveBeenCalledWith('confirmation-token');
    expect(tasks.create).toHaveBeenCalledWith('user-1', { title: 'Entregar relatório', priority: 'ALTA' });
    expect(result).toEqual({ id: 'task-1' });
  });

  it('rejeita token de confirmação inválido ou de outro usuário', async () => {
    jwt.verify.mockImplementation(() => {
      throw new Error('invalid');
    });
    await expect(service.confirmTask('user-1', { token: 'ruim' })).rejects.toBeInstanceOf(BadRequestException);

    jwt.verify.mockReturnValue({ sub: 'outro-usuario', purpose: 'task-preview', preview: { title: 'X' } });
    await expect(service.confirmTask('user-1', { token: 'alheio' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('gera texto e salva como rascunho', async () => {
    provider.generateText.mockResolvedValue('Prezados, segue a solicitacao.');

    const result = await service.generateContent('user-1', {
      type: ContentType.EMAIL_PROFISSIONAL,
      subject: 'Reunião',
      objective: 'Pedir confirmação',
      tone: 'FORMAL',
    });

    expect(generated.create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ status: DraftStatus.RASCUNHO, content: 'Prezados, segue a solicitacao.' }),
    );
    expect(result.content).toBe('Prezados, segue a solicitacao.');
  });
});
