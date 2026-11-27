import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Priority, Status, Task } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { TasksService } from './tasks.service';

const userId = 'user-1';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    userId,
    title: 'Entregar relatório',
    description: null,
    category: null,
    priority: Priority.MEDIA,
    status: Status.PENDENTE,
    dueDate: null,
    completedAt: null,
    createdAt: new Date('2026-11-01T10:00:00.000Z'),
    updatedAt: new Date('2026-11-01T10:00:00.000Z'),
    ...overrides,
  };
}

describe('TasksService', () => {
  let service: TasksService;
  let prisma: {
    task: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      groupBy: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      task: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        groupBy: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [TasksService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('aplica prioridade e status padrão ao criar e remove espaços do título', async () => {
    prisma.task.create.mockResolvedValue(makeTask({ title: 'Entregar relatório' }));

    await service.create(userId, { title: '  Entregar relatório  ' });

    expect(prisma.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId,
          title: 'Entregar relatório',
          priority: Priority.MEDIA,
          status: Status.PENDENTE,
          completedAt: null,
        }),
      }),
    );
  });

  it('preenche completedAt quando a tarefa já é criada concluída', async () => {
    prisma.task.create.mockImplementation(({ data }) =>
      Promise.resolve(makeTask({ status: data.status, completedAt: data.completedAt })),
    );

    const result = await service.create(userId, {
      title: 'Tarefa concluída',
      status: Status.CONCLUIDA,
    });

    expect(result.completedAt).toBeInstanceOf(Date);
    expect(result.status).toBe(Status.CONCLUIDA);
  });

  it('sempre filtra pelo usuário autenticado ao listar', async () => {
    prisma.task.findMany.mockResolvedValue([]);
    prisma.task.count.mockResolvedValue(0);

    await service.findAll(userId, {});

    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId }) }),
    );
  });

  it('filtra por título, status e prioridade', async () => {
    prisma.task.findMany.mockResolvedValue([]);
    prisma.task.count.mockResolvedValue(0);

    await service.findAll(userId, {
      search: 'relatório',
      status: Status.PENDENTE,
      priority: Priority.ALTA,
    });

    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId,
          title: { contains: 'relatório', mode: 'insensitive' },
          status: Status.PENDENTE,
          priority: Priority.ALTA,
        }),
      }),
    );
  });

  it('considera atrasado quando prazo passou e status não é concluído', async () => {
    const past = new Date('2020-01-01T00:00:00.000Z');
    prisma.task.findMany.mockResolvedValue([makeTask({ dueDate: past })]);
    prisma.task.count.mockResolvedValue(1);

    const result = await service.findAll(userId, {});

    expect(result.items[0].isOverdue).toBe(true);
  });

  it('não marca como atrasada uma tarefa concluída com prazo vencido', async () => {
    const past = new Date('2020-01-01T00:00:00.000Z');
    prisma.task.findMany.mockResolvedValue([
      makeTask({ dueDate: past, status: Status.CONCLUIDA }),
    ]);
    prisma.task.count.mockResolvedValue(1);

    const result = await service.findAll(userId, {});

    expect(result.items[0].isOverdue).toBe(false);
  });

  it('ao filtrar apenas atrasadas, usa prazo no passado e exclui concluídas', async () => {
    prisma.task.findMany.mockResolvedValue([]);
    prisma.task.count.mockResolvedValue(0);

    await service.findAll(userId, { onlyOverdue: true });

    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ dueDate: { lt: expect.any(Date) }, status: { not: Status.CONCLUIDA } }],
        }),
      }),
    );
  });

  it('nega acesso a uma tarefa de outro usuário', async () => {
    prisma.task.findFirst.mockResolvedValue(null);

    await expect(service.findOne(userId, 'task-outro-usuario')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-outro-usuario', userId },
    });
  });

  it('preenche completedAt ao concluir uma tarefa', async () => {
    prisma.task.findFirst.mockResolvedValue(makeTask({ status: Status.PENDENTE }));
    prisma.task.update.mockImplementation(({ data }) =>
      Promise.resolve(makeTask({ status: data.status, completedAt: data.completedAt })),
    );

    await service.updateStatus(userId, 'task-1', { status: Status.CONCLUIDA });

    expect(prisma.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'task-1' },
        data: expect.objectContaining({
          status: Status.CONCLUIDA,
          completedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('limpa completedAt ao reabrir uma tarefa concluída', async () => {
    prisma.task.findFirst.mockResolvedValue(
      makeTask({ status: Status.CONCLUIDA, completedAt: new Date() }),
    );
    prisma.task.update.mockResolvedValue(makeTask({ status: Status.PENDENTE, completedAt: null }));

    await service.updateStatus(userId, 'task-1', { status: Status.PENDENTE });

    expect(prisma.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: Status.PENDENTE, completedAt: null }),
      }),
    );
  });

  it('não altera completedAt quando apenas a prioridade muda', async () => {
    const completedAt = new Date('2026-11-10T12:00:00.000Z');
    prisma.task.findFirst.mockResolvedValue(
      makeTask({ status: Status.CONCLUIDA, completedAt }),
    );
    prisma.task.update.mockResolvedValue(makeTask({ status: Status.CONCLUIDA, completedAt }));

    await service.updatePriority(userId, 'task-1', { priority: Priority.URGENTE });

    const call = prisma.task.update.mock.calls[0][0];
    expect(call.data).not.toHaveProperty('completedAt');
    expect(call.data.priority).toBe(Priority.URGENTE);
  });

  it('exclui somente tarefas pertencentes ao usuário', async () => {
    prisma.task.findFirst.mockResolvedValue(makeTask());
    prisma.task.delete.mockResolvedValue(makeTask());

    await service.remove(userId, 'task-1');

    expect(prisma.task.findFirst).toHaveBeenCalledWith({ where: { id: 'task-1', userId } });
    expect(prisma.task.delete).toHaveBeenCalledWith({ where: { id: 'task-1' } });
  });

  it('calcula indicadores do dashboard a partir dos dados do banco', async () => {
    prisma.task.groupBy.mockResolvedValue([
      { status: Status.PENDENTE, _count: { _all: 3 } },
      { status: Status.EM_ANDAMENTO, _count: { _all: 2 } },
      { status: Status.CONCLUIDA, _count: { _all: 5 } },
    ]);
    prisma.task.count.mockResolvedValueOnce(10).mockResolvedValueOnce(4);
    prisma.task.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const result = await service.getDashboard(userId);

    expect(result.total).toBe(10);
    expect(result.pending).toBe(3);
    expect(result.inProgress).toBe(2);
    expect(result.completed).toBe(5);
    expect(result.overdue).toBe(4);
    expect(result.weeklyProductivity).toHaveLength(7);
  });
});
