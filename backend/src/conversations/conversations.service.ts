import { Injectable, NotFoundException } from '@nestjs/common';
import { Conversation } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, title: string) {
    return this.prisma.conversation.create({ data: { userId, title } });
  }

  findAll(userId: string) {
    return this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { messages: true } } },
    });
  }

  async findOne(userId: string, id: string) {
    const conversation = await this.findOwned(userId, id);
    return this.prisma.conversation.findUnique({
      where: { id: conversation.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async remove(userId: string, id: string) {
    const conversation = await this.findOwned(userId, id);
    await this.prisma.conversation.delete({ where: { id: conversation.id } });
    return { message: 'Conversa excluída com sucesso', id: conversation.id };
  }

  async touch(id: string) {
    await this.prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
  }

  async findOwned(userId: string, id: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findFirst({ where: { id, userId } });
    if (!conversation) {
      throw new NotFoundException('Conversa não encontrada');
    }
    return conversation;
  }
}
