import { Injectable } from '@nestjs/common';
import { Message, Role } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  create(conversationId: string, role: Role, content: string): Promise<Message> {
    return this.prisma.message.create({ data: { conversationId, role, content } });
  }
}
