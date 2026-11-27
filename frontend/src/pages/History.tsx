import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { conversationsApi } from '../api/conversations';
import { generatedContentApi } from '../api/generated-content';
import { toErrorMessage } from '../api/client';
import { Alert, EmptyState } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import type { Conversation, GeneratedDraft } from '../types';
import { formatDate } from '../utils/format';

export function History() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [drafts, setDrafts] = useState<GeneratedDraft[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [error, setError] = useState('');

  const refresh = () => {
    conversationsApi.list().then(setConversations).catch((err) => setError(toErrorMessage(err)));
    generatedContentApi.list().then(setDrafts).catch((err) => setError(toErrorMessage(err)));
  };

  useEffect(() => {
    refresh();
  }, []);

  const open = async (id: string) => {
    try {
      setSelected(await conversationsApi.get(id));
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await conversationsApi.remove(id);
      if (selected?.id === id) setSelected(null);
      refresh();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const deleteDraft = async (id: string) => {
    try {
      await generatedContentApi.remove(id);
      refresh();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Histórico</h1>
        <p className="mt-1 text-sm text-slate-500">Conversas com a IA e rascunhos de textos já gerados.</p>
      </div>

      {error && <Alert message={error} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={`Conversas (${conversations.length})`} />
          {conversations.length === 0 ? (
            <EmptyState title="Sem conversas" description="Use o Assistente IA para iniciar uma conversa." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {conversations.map((conversation) => (
                <li key={conversation.id} className="flex items-center gap-2 px-5 py-3">
                  <button onClick={() => void open(conversation.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-medium text-slate-800">{conversation.title}</p>
                    <p className="text-xs text-slate-500">{conversation._count?.messages ?? 0} mensagens · {formatDate(conversation.updatedAt)}</p>
                  </button>
                  <Button variant="ghost" onClick={() => void deleteConversation(conversation.id)} aria-label={`Excluir ${conversation.title}`} className="px-2 py-1 text-red-600">
                    <Trash2 size={15} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={`Rascunhos (${drafts.length})`} />
          {drafts.length === 0 ? (
            <EmptyState title="Sem rascunhos" description="Gere um texto no módulo Gerador de textos." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {drafts.map((draft) => (
                <li key={draft.id} className="flex items-center gap-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{draft.title}</p>
                    <p className="text-xs text-slate-500">{draft.type} · {formatDate(draft.createdAt)}</p>
                  </div>
                  <Button variant="ghost" onClick={() => void deleteDraft(draft.id)} aria-label={`Excluir ${draft.title}`} className="px-2 py-1 text-red-600">
                    <Trash2 size={15} />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {selected && (
        <Card>
          <CardHeader title={`Mensagens: ${selected.title}`} action={<Button variant="ghost" onClick={() => setSelected(null)}>Fechar</Button>} />
          <div className="max-h-80 space-y-3 overflow-y-auto p-5">
            {(selected.messages ?? []).map((message) => (
              <div key={message.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-xs font-semibold text-slate-500">{message.role}</p>
                <p className="whitespace-pre-wrap text-sm text-slate-800">{message.content}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
