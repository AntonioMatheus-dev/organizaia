export type Priority = 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type Status = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDA';
export type Intent =
  | 'CRIAR_TAREFA'
  | 'CONSULTAR_ATIVIDADES'
  | 'GERAR_DOCUMENTO'
  | 'RESUMIR_INFORMACOES'
  | 'DUVIDA_GERAL';
export type Tone = 'FORMAL' | 'PROFISSIONAL_OBJETIVO' | 'INFORMATIVO' | 'SIMPLES_DIRETO';
export type ContentType =
  | 'EMAIL_PROFISSIONAL'
  | 'COMUNICADO_ADMINISTRATIVO'
  | 'AVISO_INSTITUCIONAL'
  | 'SOLICITACAO_FORMAL'
  | 'ATA_REUNIAO'
  | 'RELATORIO_SIMPLES'
  | 'MENSAGEM_PROFISSIONAL';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  tokenType: string;
  expiresIn: string;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: Priority;
  status: Status;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
}

export interface TaskList {
  items: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TaskQuery {
  search?: string;
  status?: Status;
  priority?: Priority;
  sortBy?: 'dueDate' | 'createdAt' | 'title' | 'priority';
  order?: 'asc' | 'desc';
  onlyOverdue?: boolean;
  page?: number;
  limit?: number;
}

export interface TaskInput {
  title: string;
  description?: string;
  category?: string;
  priority?: Priority;
  status?: Status;
  dueDate?: string;
}

export interface TaskPreview {
  intent: Intent;
  task: TaskInput;
  confirmationToken: string;
}

export interface ChatMessage {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  createdAt: string;
}

export interface ChatResponse {
  conversationId: string;
  message: ChatMessage;
  intent: Intent;
  preview: TaskPreview | null;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
  _count?: { messages: number };
}

export interface GeneratedDraft {
  id: string;
  title: string;
  type: ContentType;
  content: string;
  status: 'RASCUNHO' | 'FINALIZADO';
  createdAt: string;
  updatedAt: string;
}

export interface GenerationParams {
  type: ContentType;
  subject: string;
  objective: string;
  information?: string;
  recipient?: string;
  tone?: Tone;
}

export interface GenerateResponse {
  content: string;
  draft: GeneratedDraft;
}

export interface DocumentAnalysis {
  resumo: string;
  principaisInformacoes: string[];
  datasPrazos: string[];
  acoesNecessarias: string[];
}

export interface DocumentRecord {
  id: string;
  userId: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  summary: string | null;
  status: 'PROCESSANDO' | 'CONCLUIDO' | 'ERRO';
  analysis: DocumentAnalysis | null;
  createdAt: string;
}

export type DocumentSummaryResponse = DocumentRecord & {
  analysis: DocumentAnalysis;
};

export interface DashboardData {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  overdue: number;
  upcoming: Task[];
  recent: Task[];
  weeklyProductivity: { date: string; completed: number }[];
}

export interface MessageResponse {
  message: string;
}
