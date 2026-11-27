import { FormEvent, useEffect, useState } from 'react';
import { Field, Input, Select, Textarea } from '../ui/Field';
import { Button } from '../ui/Button';
import type { Priority, Status, Task, TaskInput } from '../../types';

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

interface TaskFormProps {
  initial?: Task | null;
  submitting?: boolean;
  onSubmit: (data: TaskInput) => Promise<void>;
  onCancel: () => void;
  error?: string;
}

export function TaskForm({ initial, submitting, onSubmit, onCancel, error }: TaskFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? 'MEDIA');
  const [status, setStatus] = useState<Status>(initial?.status ?? 'PENDENTE');
  const [dueDate, setDueDate] = useState(toLocalInput(initial?.dueDate ?? null));

  useEffect(() => {
    setTitle(initial?.title ?? '');
    setDescription(initial?.description ?? '');
    setCategory(initial?.category ?? '');
    setPriority(initial?.priority ?? 'MEDIA');
    setStatus(initial?.status ?? 'PENDENTE');
    setDueDate(toLocalInput(initial?.dueDate ?? null));
  }, [initial]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit({
      title,
      description: description || undefined,
      category: category || undefined,
      priority,
      status,
      dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-label="Formulário de tarefa">
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Field label="Título">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={150} placeholder="O que precisa ser feito?" />
      </Field>
      <Field label="Descrição">
        <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="Detalhes opcionais" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoria">
          <Input value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} placeholder="Ex.: Relatórios" />
        </Field>
        <Field label="Prazo">
          <Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
        <Field label="Prioridade">
          <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            <option value="BAIXA">Baixa</option>
            <option value="MEDIA">Média</option>
            <option value="ALTA">Alta</option>
            <option value="URGENTE">Urgente</option>
          </Select>
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            <option value="PENDENTE">Pendente</option>
            <option value="EM_ANDAMENTO">Em andamento</option>
            <option value="CONCLUIDA">Concluída</option>
          </Select>
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={submitting}>{initial ? 'Salvar alterações' : 'Criar tarefa'}</Button>
      </div>
    </form>
  );
}
