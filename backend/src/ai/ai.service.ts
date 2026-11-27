import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ContentType, DraftStatus, Role } from '@prisma/client';
import { parseJsonObject } from '../common/utils/json';
import { ConversationsService } from '../conversations/conversations.service';
import { GeneratedContentService } from '../generated-content/generated-content.service';
import { MessagesService } from '../messages/messages.service';
import { TasksService } from '../tasks/tasks.service';
import { ClassifyRequestDto } from './dto/classify-request.dto';
import { ConfirmTaskDto } from './dto/confirm-task.dto';
import { ChatDto } from './dto/chat.dto';
import { GenerateContentDto } from './dto/generate-content.dto';
import { IAProvider, IA_PROVIDER } from './ia-provider.interface';
import {
  buildGenerationPrompt,
  CHAT_SYSTEM,
  CLASSIFICATION_SYSTEM,
  GENERATION_SYSTEM,
  Intent,
} from './prompts/ai.prompts';
interface ProposedTask {
  title: string;
  description?: string;
  category?: string;
  priority?: 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE';
  dueDate?: string;
}

const VALID_INTENTS: Intent[] = [
  'CRIAR_TAREFA',
  'CONSULTAR_ATIVIDADES',
  'GERAR_DOCUMENTO',
  'RESUMIR_INFORMACOES',
  'DUVIDA_GERAL',
];
const VALID_PRIORITIES = ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE'];

@Injectable()
export class AiService {
  constructor(
    @Inject(IA_PROVIDER) private readonly provider: IAProvider,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly generated: GeneratedContentService,
    private readonly tasks: TasksService,
    private readonly jwt: JwtService,
  ) {}

  async classify(userId: string, dto: ClassifyRequestDto) {
    void userId;
    const raw = await this.provider.generateText({
      system: CLASSIFICATION_SYSTEM,
      prompt: `Solicitacao: ${dto.message}`,
    });
    const parsed = parseJsonObject(raw);
    const intent = VALID_INTENTS.includes(parsed.intent as Intent)
      ? (parsed.intent as Intent)
      : 'DUVIDA_GERAL';
    const confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0;
    return { intent, confidence };
  }

  async chat(userId: string, dto: ChatDto) {
    let conversationId = dto.conversationId;
    if (conversationId) {
      await this.conversations.findOwned(userId, conversationId);
    } else {
      const conversation = await this.conversations.create(userId, dto.message.slice(0, 60));
      conversationId = conversation.id;
    }

    await this.messages.create(conversationId, Role.USER, dto.message);

    const raw = await this.provider.generateText({ system: CHAT_SYSTEM, prompt: dto.message });
    const parsed = parseJsonObject(raw);
    const intent = VALID_INTENTS.includes(parsed.intent as Intent)
      ? (parsed.intent as Intent)
      : 'DUVIDA_GERAL';
    const response =
      typeof parsed.response === 'string' && parsed.response.trim()
        ? parsed.response.trim()
        : 'Não consegui interpretar sua solicitação. Poderia reformular?';

    let preview: { intent: Intent; task: ProposedTask; confirmationToken: string } | null = null;
    if (intent === 'CRIAR_TAREFA') {
      const task = this.normalizeTask(parsed.task);
      if (task) {
        preview = {
          intent,
          task,
          confirmationToken: this.jwt.sign(
            { sub: userId, purpose: 'task-preview', preview: task },
            { expiresIn: 600 },
          ),
        };
      }
    }

    const assistant = await this.messages.create(conversationId, Role.ASSISTANT, response);
    await this.conversations.touch(conversationId);

    return { conversationId, message: assistant, intent, preview };
  }

  async confirmTask(userId: string, dto: ConfirmTaskDto) {
    let payload: { sub: string; purpose: string; preview: ProposedTask };
    try {
      payload = this.jwt.verify(dto.token);
    } catch {
      throw new BadRequestException('Token de confirmação inválido ou expirado');
    }

    if (payload.purpose !== 'task-preview' || payload.sub !== userId || !this.normalizeTask(payload.preview)) {
      throw new BadRequestException('Token de confirmação inválido ou expirado');
    }

    return this.tasks.create(userId, this.normalizeTask(payload.preview)!);
  }

  async generateContent(userId: string, dto: GenerateContentDto) {
    const text = await this.provider.generateText({
      system: GENERATION_SYSTEM,
      prompt: buildGenerationPrompt(dto),
    });
    const content = text.trim();
    const draft = await this.generated.create(userId, {
      title: dto.subject.trim().slice(0, 150),
      type: dto.type as ContentType,
      content,
      status: DraftStatus.RASCUNHO,
    });
    return { content, draft };
  }

  private normalizeTask(value: unknown): ProposedTask | null {
    if (!value || typeof value !== 'object') {
      return null;
    }
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.title !== 'string' || !candidate.title.trim()) {
      return null;
    }

    let dueDate: string | undefined;
    if (typeof candidate.dueDate === 'string' && !Number.isNaN(Date.parse(candidate.dueDate))) {
      dueDate = new Date(candidate.dueDate).toISOString();
    }

    return {
      title: candidate.title.trim().slice(0, 150),
      description: typeof candidate.description === 'string' ? candidate.description.slice(0, 2000) : undefined,
      category:
        typeof candidate.category === 'string' && candidate.category.trim()
          ? candidate.category.trim().slice(0, 60)
          : undefined,
      priority: VALID_PRIORITIES.includes(candidate.priority as string)
        ? (candidate.priority as ProposedTask['priority'])
        : 'MEDIA',
      dueDate,
    };
  }
}
