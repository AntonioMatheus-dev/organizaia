import { Injectable, NotFoundException } from '@nestjs/common';
import { GeneratedContent } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateGeneratedContentDto } from './dto/create-generated-content.dto';
import { UpdateGeneratedContentDto } from './dto/update-generated-content.dto';

@Injectable()
export class GeneratedContentService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateGeneratedContentDto) {
    return this.prisma.generatedContent.create({
      data: {
        userId,
        title: dto.title.trim(),
        type: dto.type,
        content: dto.content,
        status: dto.status ?? 'RASCUNHO',
      },
    });
  }

  findAll(userId: string) {
    return this.prisma.generatedContent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    const item = await this.findOwned(userId, id);
    return item;
  }

  async update(userId: string, id: string, dto: UpdateGeneratedContentDto) {
    const item = await this.findOwned(userId, id);
    return this.prisma.generatedContent.update({
      where: { id: item.id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.content !== undefined && { content: dto.content }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
  }

  async remove(userId: string, id: string) {
    const item = await this.findOwned(userId, id);
    await this.prisma.generatedContent.delete({ where: { id: item.id } });
    return { message: 'Rascunho excluído com sucesso', id: item.id };
  }

  private async findOwned(userId: string, id: string): Promise<GeneratedContent> {
    const item = await this.prisma.generatedContent.findFirst({ where: { id, userId } });
    if (!item) {
      throw new NotFoundException('Rascunho não encontrado');
    }
    return item;
  }
}
