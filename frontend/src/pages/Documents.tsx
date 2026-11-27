import { FormEvent, useEffect, useState } from 'react';
import { Clipboard, FileText, ListChecks, Plus, Trash2, Upload } from 'lucide-react';
import { documentsApi } from '../api/documents';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import type { DocumentRecord, DocumentSummaryResponse } from '../types';
import { formatDate } from '../utils/format';

export function Documents() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<DocumentSummaryResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const refresh = () => documentsApi.list().then(setDocuments).catch((err) => setError(toErrorMessage(err)));
  useEffect(() => {
    refresh();
  }, []);

  const analyze = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      setResult(await documentsApi.summarize(file));
      setFile(null);
      await refresh();
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const open = async (id: string) => {
    setError('');
    try {
      const document = await documentsApi.get(id);
      if (!document.analysis) {
        setError('Este documento não possui análise disponível.');
        return;
      }
      setResult(document as DocumentSummaryResponse);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const remove = async (id: string) => {
    try {
      await documentsApi.remove(id);
      if (result?.id === id) setResult(null);
      await refresh();
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  const copySummary = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.analysis.resumo);
      setSuccess('Resumo copiado para a área de transferência.');
    } catch {
      setError('Não foi possível copiar o resumo neste navegador.');
    }
  };

  const createTask = async (action: string) => {
    if (!result) return;
    setError('');
    try {
      await documentsApi.createTask(result.id, action);
      setSuccess(`Tarefa criada: “${action}”.`);
    } catch (err) {
      setError(toErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Documentos</h1>
        <p className="mt-1 text-sm text-slate-500">
          Envie PDFs ou TXTs com texto selecionável. O arquivo não é armazenado — conservamos apenas metadados e a análise.
        </p>
      </div>

      {error && <Alert message={error} />}
      {success && <Alert kind="success" message={success} />}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Enviar documento" />
            <form onSubmit={analyze} className="space-y-4 p-5">
              <input
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                aria-label="Arquivo PDF ou TXT"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-800 hover:file:bg-brand-100"
              />
              <Button type="submit" loading={loading} disabled={!file} className="w-full">
                <Upload size={16} /> Analisar documento
              </Button>
              <p className="text-xs text-slate-500">Formatos aceitos: PDF e TXT. Limite configurado no backend.</p>
            </form>
          </Card>

          <Card>
            <CardHeader title={`Documentos analisados (${documents.length})`} />
            {documents.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-500">Nenhum documento ainda.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {documents.map((document) => (
                  <li key={document.id} className="flex items-center gap-2 px-5 py-3">
                    <button onClick={() => void open(document.id)} className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-medium text-slate-800">{document.originalName}</p>
                      <p className="text-xs text-slate-500">{formatDate(document.createdAt)} · {document.status}</p>
                    </button>
                    <Button variant="ghost" onClick={() => void remove(document.id)} aria-label={`Excluir ${document.originalName}`} className="px-2 py-1 text-red-600">
                      <Trash2 size={15} />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {result ? (
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText size={18} className="text-brand-700" />
                  <span className="text-sm font-semibold text-slate-900">{result.originalName}</span>
                </div>
                <Button variant="secondary" onClick={() => void copySummary()} className="px-3 py-1.5 text-xs">
                  <Clipboard size={14} /> Copiar resumo
                </Button>
              </div>
            </Card>

            <Card>
              <CardHeader title="Resumo" />
              <p className="whitespace-pre-wrap px-5 py-4 text-sm text-slate-700">{result.analysis.resumo}</p>
            </Card>

            <Card>
              <CardHeader title="Principais informações" />
              <ul className="list-disc space-y-1 px-8 py-4 text-sm text-slate-700">
                {result.analysis.principaisInformacoes.length === 0 && <li className="list-none text-slate-500">Nenhuma informação identificada.</li>}
                {result.analysis.principaisInformacoes.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Datas e prazos" />
              <ul className="list-disc space-y-1 px-8 py-4 text-sm text-slate-700">
                {result.analysis.datasPrazos.length === 0 && <li className="list-none text-slate-500">Nenhuma data identificada.</li>}
                {result.analysis.datasPrazos.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Ações necessárias" />
              <ul className="divide-y divide-slate-100">
                {result.analysis.acoesNecessarias.length === 0 && (
                  <li className="px-5 py-4 text-sm text-slate-500">Nenhuma ação identificada.</li>
                )}
                {result.analysis.acoesNecessarias.map((action, index) => (
                  <li key={index} className="flex items-center gap-3 px-5 py-3">
                    <ListChecks size={16} className="shrink-0 text-brand-600" />
                    <span className="flex-1 text-sm text-slate-700">{action}</span>
                    <Button variant="secondary" onClick={() => void createTask(action)} className="px-3 py-1.5 text-xs">
                      <Plus size={14} /> Criar tarefa
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ) : (
          <Card className="flex min-h-[320px] flex-col items-center justify-center gap-2 text-center">
            <FileText size={28} className="text-brand-600" />
            <p className="text-sm font-medium text-slate-700">Nenhuma análise aberta</p>
            <p className="max-w-sm text-xs text-slate-500">Envie um documento ou selecione um item da lista para ver o resumo.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
