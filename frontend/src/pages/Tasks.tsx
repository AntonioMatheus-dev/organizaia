import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { toErrorMessage } from '../api/client';
import { Card } from '../components/ui/Card';
import { PriorityBadge, StatusBadge } from '../components/ui/Badge';
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { TaskFilters } from '../components/tasks/TaskFilters';
import { TaskForm } from '../components/tasks/TaskForm';
import type { Priority, Status, Task, TaskInput, TaskList, TaskQuery } from '../types';
import { formatDate } from '../utils/format';

export function Tasks() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState<TaskQuery>({ page: 1, limit: 10, sortBy: 'dueDate', order: 'asc' });
  const [data, setData] = useState<TaskList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(params.get('nova') === '1');
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await tasksApi.list(query));
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const patchQuery = (patch: Partial<TaskQuery>) => setQuery((prev) => ({ ...prev, ...patch }));

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (input: TaskInput) => {
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await tasksApi.update(editing.id, input);
      } else {
        await tasksApi.create(input);
      }
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setFormError(toErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action: () => Promise<unknown>) => {
    setActionError('');
    try {
      await action();
      await load();
    } catch (err) {
      setActionError(toErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Minhas tarefas</h1>
          <p className="mt-1 text-sm text-slate-500">Crie, acompanhe e organize suas atividades.</p>
        </div>
        <Button onClick={openCreate}><Plus size={16} /> Nova tarefa</Button>
      </div>

      <TaskFilters query={query} onChange={patchQuery} />
      {error && <Alert message={`Falha ao carregar tarefas: ${error}`} />}
      {actionError && <Alert message={actionError} />}

      {loading ? (
        <Spinner label="Carregando tarefas..." />
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState
            title="Nenhuma tarefa encontrada"
            description="Ajuste os filtros ou crie uma nova tarefa para começar."
            action={<Button onClick={openCreate}><Plus size={16} /> Nova tarefa</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((task) => (
            <Card key={task.id} className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className={`text-sm font-semibold ${task.status === 'CONCLUIDA' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                      {task.title}
                    </h2>
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    {task.isOverdue && <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">Atrasada</span>}
                  </div>
                  {task.description && <p className="mt-2 text-sm text-slate-600">{task.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><CalendarDays size={14} /> {formatDate(task.dueDate)}</span>
                    {task.category && <span>Categoria: {task.category}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label={`Status de ${task.title}`}
                    value={task.status}
                    onChange={(e) => void runAction(() => tasksApi.updateStatus(task.id, e.target.value as Status))}
                    className="w-auto py-1.5 text-xs"
                  >
                    <option value="PENDENTE">Pendente</option>
                    <option value="EM_ANDAMENTO">Em andamento</option>
                    <option value="CONCLUIDA">Concluída</option>
                  </Select>
                  <Select
                    aria-label={`Prioridade de ${task.title}`}
                    value={task.priority}
                    onChange={(e) => void runAction(() => tasksApi.updatePriority(task.id, e.target.value as Priority))}
                    className="w-auto py-1.5 text-xs"
                  >
                    <option value="BAIXA">Baixa</option>
                    <option value="MEDIA">Média</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                  </Select>
                  <Button variant="ghost" title="Editar" aria-label={`Editar ${task.title}`} onClick={() => openEdit(task)} className="px-2 py-1.5">
                    <Pencil size={16} />
                  </Button>
                  <Button variant="ghost" title="Excluir" aria-label={`Excluir ${task.title}`} onClick={() => setDeleting(task)} className="px-2 py-1.5 text-red-600 hover:bg-red-50">
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="secondary" disabled={query.page === 1} onClick={() => patchQuery({ page: (query.page ?? 1) - 1 })}>Anterior</Button>
              <span className="text-sm text-slate-600">Página {query.page} de {data.totalPages}</span>
              <Button variant="secondary" disabled={query.page === data.totalPages} onClick={() => patchQuery({ page: (query.page ?? 1) + 1 })}>Próxima</Button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Editar tarefa' : 'Nova tarefa'}
        onClose={() => setModalOpen(false)}
        footer={null}
      >
        <TaskForm initial={editing} submitting={saving} error={formError} onSubmit={handleSave} onCancel={() => setModalOpen(false)} />
      </Modal>

      <Modal
        open={Boolean(deleting)}
        title="Excluir tarefa"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button>
            <Button variant="danger" onClick={() => void runAction(async () => { await tasksApi.remove(deleting!.id); setDeleting(null); })}>Excluir</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Tem certeza de que deseja excluir “{deleting?.title}”? Esta ação não pode ser desfeita.</p>
      </Modal>
    </div>
  );
}
