import { FormEvent, useEffect, useState } from 'react';
import { Bot, Check, Plus, Send, Trash2, User } from 'lucide-react';
import { aiApi } from '../api/ai';
import { conversationsApi } from '../api/conversations';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Field';
import type { ChatMessage, Conversation, TaskPreview } from '../types';
import { formatDate } from '../utils/format';

export function Assistant() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [preview, setPreview] = useState<TaskPreview | null>(null);

  const refreshConversations = () => conversationsApi.list().then(setConversations).catch(() => undefined);

  useEffect(() => {
    void refreshConversations();
  }, []);

  const select = async (id: string) => {
    try {
      const conversation = await conversationsApi.get(id);
      setActiveId(id);
      setMessages(conversation.messages ?? []);
      setPreview(null);
      setError('');
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const startNew = () => {
    setActiveId(null);
    setMessages([]);
    setPreview(null);
    setError('');
    setSuccess('');
  };

  const remove = async (id: string) => {
    try {
      await conversationsApi.remove(id);
      if (activeId === id) startNew();
      await refreshConversations();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!input.trim() || sending) return;

    const text = input.trim();
    setInput('');
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const response = activeId ? await aiApi.sendMessage(activeId, text) : await aiApi.chat(text);
      setActiveId(response.conversationId);
      setMessages((current) => [
        ...current,
        { id: `local-user-${Date.now()}`, role: 'USER', content: text, createdAt: new Date().toISOString() },
        response.message,
      ]);
      setPreview(response.preview);
      await refreshConversations();
    } catch (err) {
      setError(toErrorMessage(err));
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setSending(true);
    setError('');
    try {
      await aiApi.confirmTask(preview.confirmationToken);
      setSuccess('Tarefa criada com sucesso. Ela já aparece em Minhas tarefas.');
      setPreview(null);
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assistente IA</h1>
          <p className="mt-1 text-sm text-slate-500">Escreva o que precisa. A IA interpreta, mas nunca salva sem sua confirmação.</p>
        </div>
        <Button variant="secondary" onClick={startNew}><Plus size={16} /> Nova conversa</Button>
      </div>

      {error && <Alert message={error} />}
      {success && <Alert kind="success" message={success} />}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit p-3">
          <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Conversas</p>
          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">Nenhuma conversa ainda.</p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conversation) => (
                <li key={conversation.id} className="flex items-center gap-1">
                  <button
                    onClick={() => void select(conversation.id)}
                    className={`flex-1 truncate rounded-lg px-2 py-2 text-left text-sm ${activeId === conversation.id ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-50'}`}
                  >
                    {conversation.title}
                  </button>
                  <button onClick={() => void remove(conversation.id)} aria-label={`Excluir ${conversation.title}`} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex min-h-[520px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <Bot size={28} className="text-brand-600" />
                <p className="text-sm font-medium text-slate-700">Como posso ajudar?</p>
                <p className="max-w-sm text-xs text-slate-500">Ex.: “Crie uma tarefa para entregar o relatório até sexta-feira.”</p>
              </div>
            ) : (
              messages.map((message) => (
                <div key={message.id} className={`flex gap-2 ${message.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`flex max-w-[85%] gap-2 rounded-xl px-3 py-2 text-sm ${message.role === 'USER' ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-800'}`}>
                    {message.role === 'USER' ? <User size={16} className="mt-0.5 shrink-0" /> : <Bot size={16} className="mt-0.5 shrink-0" />}
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                </div>
              ))
            )}

            {preview && (
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Prévia da tarefa — confirme para salvar</p>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{preview.task.title}</h3>
                {preview.task.description && <p className="mt-1 text-sm text-slate-600">{preview.task.description}</p>}
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                  <span>Prioridade: {preview.task.priority ?? 'MÉDIA'}</span>
                  <span>Prazo: {formatDate(preview.task.dueDate ?? null)}</span>
                  {preview.task.category && <span>Categoria: {preview.task.category}</span>}
                </div>
                <div className="mt-4 flex gap-2">
                  <Button onClick={() => void confirm()} loading={sending} className="px-3 py-1.5 text-xs"><Check size={14} /> Confirmar criação</Button>
                  <Button variant="secondary" onClick={() => setPreview(null)} className="px-3 py-1.5 text-xs">Descartar</Button>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={(event) => void send(event)} className="flex gap-2 border-t border-slate-100 p-4">
            <Input
              aria-label="Mensagem para o assistente"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Escreva sua solicitação..."
              disabled={sending}
            />
            <Button type="submit" disabled={sending || !input.trim()} aria-label="Enviar mensagem">
              <Send size={16} />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
