import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Priority, Status, Task } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateTaskPriorityDto } from './dto/update-task-priority.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateTaskDto) {
    const status = dto.status ?? Status.PENDENTE;
    const task = await this.prisma.task.create({
      data: {
        userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || null,
        priority: dto.priority ?? Priority.MEDIA,
        status,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        completedAt: status === Status.CONCLUIDA ? new Date() : null,
      },
    });
    return this.toResponse(task);
  }

  async findAll(userId: string, query: QueryTasksDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.TaskWhereInput = { userId };

    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.priority) {
      where.priority = query.priority;
    }
    if (query.onlyOverdue) {
      where.AND = [{ dueDate: { lt: new Date() }, status: { not: Status.CONCLUIDA } }];
    }

    const orderBy = {
      [query.sortBy ?? 'dueDate']: query.order ?? 'asc',
    } as Prisma.TaskOrderByWithRelationInput;

    const [items, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      items: items.map((task) => this.toResponse(task)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(userId: string, id: string) {
    const task = await this.findOwnedTaskOrFail(userId, id);
    return this.toResponse(task);
  }

  async update(userId: string, id: string, dto: UpdateTaskDto) {
    const current = await this.findOwnedTaskOrFail(userId, id);

    let completedAt: Date | null | undefined;
    if (dto.status !== undefined && dto.status !== current.status) {
      completedAt = dto.status === Status.CONCLUIDA ? new Date() : null;
    }

    const task = await this.prisma.task.update({
      where: { id: current.id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && { description: dto.description?.trim() || null }),
        ...(dto.category !== undefined && { category: dto.category?.trim() || null }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.dueDate !== undefined && { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }),
        ...(completedAt !== undefined && { completedAt }),
      },
    });
    return this.toResponse(task);
  }

  async updateStatus(userId: string, id: string, dto: UpdateTaskStatusDto) {
    return this.update(userId, id, { status: dto.status });
  }

  async updatePriority(userId: string, id: string, dto: UpdateTaskPriorityDto) {
    return this.update(userId, id, { priority: dto.priority });
  }

  async remove(userId: string, id: string) {
    const task = await this.findOwnedTaskOrFail(userId, id);
    await this.prisma.task.delete({ where: { id: task.id } });
    return { message: 'Tarefa excluída com sucesso', id: task.id };
  }

  async getDashboard(userId: string) {
    const now = new Date();
    const inSevenDays = new Date(now);
    inSevenDays.setDate(now.getDate() + 7);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);

    const [statusGroups, total, overdue, upcoming, recent, completedThisWeek] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.task.count({ where: { userId } }),
      this.prisma.task.count({
        where: { userId, status: { not: Status.CONCLUIDA }, dueDate: { lt: now } },
      }),
      this.prisma.task.findMany({
        where: {
          userId,
          status: { not: Status.CONCLUIDA },
          dueDate: { gte: now, lte: inSevenDays },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
      this.prisma.task.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.task.findMany({
        where: { userId, status: Status.CONCLUIDA, completedAt: { gte: weekStart } },
        select: { completedAt: true },
      }),
    ]);

    const counts: Record<Status, number> = {
      [Status.PENDENTE]: 0,
      [Status.EM_ANDAMENTO]: 0,
      [Status.CONCLUIDA]: 0,
    };
    for (const group of statusGroups) {
      counts[group.status] = group._count._all;
    }

    const weeklyProductivity = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + index);
      const key = day.toISOString().slice(0, 10);
      const count = completedThisWeek.filter(
        (item) => item.completedAt && item.completedAt.toISOString().slice(0, 10) === key,
      ).length;
      return { date: key, completed: count };
    });

    return {
      total,
      pending: counts[Status.PENDENTE],
      inProgress: counts[Status.EM_ANDAMENTO],
      completed: counts[Status.CONCLUIDA],
      overdue,
      upcoming: upcoming.map((task) => this.toResponse(task)),
      recent: recent.map((task) => this.toResponse(task)),
      weeklyProductivity,
    };
  }

  private async findOwnedTaskOrFail(userId: string, id: string): Promise<Task> {
    const task = await this.prisma.task.findFirst({ where: { id, userId } });
    if (!task) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    return task;
  }

  private toResponse(task: Task) {
    return {
      ...task,
      isOverdue: Boolean(task.dueDate && task.dueDate < new Date() && task.status !== Status.CONCLUIDA),
    };
  }
}
