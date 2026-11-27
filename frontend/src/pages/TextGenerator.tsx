import { FormEvent, useEffect, useState } from 'react';
import { Clipboard, FilePlus2, RefreshCw, Save, Trash2 } from 'lucide-react';
import { aiApi } from '../api/ai';
import { generatedContentApi } from '../api/generated-content';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import type { ContentType, GeneratedDraft, GenerationParams, Tone } from '../types';

const contentTypes: { value: ContentType; label: string }[] = [
  { value: 'EMAIL_PROFISSIONAL', label: 'E-mail profissional' },
  { value: 'COMUNICADO_ADMINISTRATIVO', label: 'Comunicado administrativo' },
  { value: 'AVISO_INSTITUCIONAL', label: 'Aviso institucional' },
  { value: 'SOLICITACAO_FORMAL', label: 'Solicitação formal' },
  { value: 'ATA_REUNIAO', label: 'Ata de reunião' },
  { value: 'RELATORIO_SIMPLES', label: 'Relatório simples' },
  { value: 'MENSAGEM_PROFISSIONAL', label: 'Mensagem profissional' },
];

const tones: { value: Tone; label: string }[] = [
  { value: 'FORMAL', label: 'Formal' },
  { value: 'PROFISSIONAL_OBJETIVO', label: 'Profissional e objetivo' },
  { value: 'INFORMATIVO', label: 'Informativo' },
  { value: 'SIMPLES_DIRETO', label: 'Simples e direto' },
];

export function TextGenerator() {
  const [params, setParams] = useState<GenerationParams>({
    type: 'EMAIL_PROFISSIONAL',
    subject: '',
    objective: '',
    tone: 'PROFISSIONAL_OBJETIVO',
  });
  const [content, setContent] = useState('');
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [drafts, setDrafts] = useState<GeneratedDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const refreshDrafts = () => generatedContentApi.list().then(setDrafts).catch(() => undefined);
  useEffect(() => {
    void refreshDrafts();
  }, []);

  const patch = (values: Partial<GenerationParams>) => setParams((current) => ({ ...current, ...values }));

  const generate = async (override: Partial<GenerationParams> = {}) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const result = await aiApi.generate({ ...params, ...override });
      setContent(result.content);
      setDraft(result.draft);
      await refreshDrafts();
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void generate();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setMessage('Texto copiado para a área de transferência.');
    } catch {
      setError('Não foi possível copiar o texto neste navegador.');
    }
  };

  const save = async () => {
    if (!draft) return;
    try {
      await aiApi.updateDraft(draft.id, content);
      setMessage('Rascunho atualizado com sucesso.');
      await refreshDrafts();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const removeDraft = async (id: string) => {
    try {
      await generatedContentApi.remove(id);
      if (draft?.id === id) {
        setDraft(null);
        setContent('');
      }
      await refreshDrafts();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Gerador de textos</h1>
        <p className="mt-1 text-sm text-slate-500">Documentos são gerados como rascunhos. Nenhum e-mail é enviado automaticamente.</p>
      </div>

      {error && <Alert message={error} />}
      {message && <Alert kind="success" message={message} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Parâmetros de geração" />
          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            <Field label="Tipo de conteúdo">
              <Select value={params.type} onChange={(e) => patch({ type: e.target.value as ContentType })}>
                {contentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </Field>
            <Field label="Assunto">
              <Input value={params.subject} onChange={(e) => patch({ subject: e.target.value })} required maxLength={150} placeholder="Ex.: Solicitação de informações" />
            </Field>
            <Field label="Objetivo da mensagem">
              <Input value={params.objective} onChange={(e) => patch({ objective: e.target.value })} required maxLength={1000} placeholder="O que você quer comunicar?" />
            </Field>
            <Field label="Informações que devem aparecer">
              <Textarea rows={3} value={params.information ?? ''} onChange={(e) => patch({ information: e.target.value })} maxLength={4000} />
            </Field>
            <Field label="Destinatário">
              <Input value={params.recipient ?? ''} onChange={(e) => patch({ recipient: e.target.value })} maxLength={150} placeholder="Opcional" />
            </Field>
            <Field label="Tom de comunicação">
              <Select value={params.tone} onChange={(e) => patch({ tone: e.target.value as Tone })}>
                {tones.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </Field>
            <Button type="submit" loading={loading}><FilePlus2 size={16} /> Gerar texto</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Texto gerado" action={draft && <span className="text-xs text-slate-400">Rascunho salvo automaticamente</span>} />
          <div className="space-y-4 p-5">
            <Textarea
              aria-label="Texto gerado"
              rows={14}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="O texto gerado aparecerá aqui e poderá ser editado."
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void copy()} disabled={!content}><Clipboard size={15} /> Copiar</Button>
              <Button variant="secondary" onClick={() => void generate()} disabled={loading || !params.subject || !params.objective}><RefreshCw size={15} /> Regenerar</Button>
              <Button variant="secondary" onClick={() => void generate({ objective: `${params.objective}. Revise gramática e redação.` })} disabled={loading || !params.subject || !params.objective}>Corrigir gramática</Button>
              <Button variant="secondary" onClick={() => void generate({ tone: 'FORMAL' })} disabled={loading || !params.subject || !params.objective}>Versão formal</Button>
              <Button variant="secondary" onClick={() => void generate({ objective: `${params.objective}. Seja breve e direto.` })} disabled={loading || !params.subject || !params.objective}>Versão resumida</Button>
              <Button onClick={() => void save()} disabled={!draft || !content}><Save size={15} /> Salvar alterações</Button>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title={`Rascunhos salvos (${drafts.length})`} />
        {drafts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Nenhum rascunho salvo ainda.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {drafts.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                <button
                  onClick={() => { setDraft(item); setContent(item.content); }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium text-slate-800">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.type} · {item.status}</p>
                </button>
                <Button variant="ghost" onClick={() => void removeDraft(item.id)} aria-label={`Excluir ${item.title}`} className="px-2 py-1 text-red-600">
                  <Trash2 size={15} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
