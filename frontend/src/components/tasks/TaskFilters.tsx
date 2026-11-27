import { Input, Select } from '../ui/Field';
import type { Priority, Status, TaskQuery } from '../../types';

interface TaskFiltersProps {
  query: TaskQuery;
  onChange: (patch: Partial<TaskQuery>) => void;
}

export function TaskFilters({ query, onChange }: TaskFiltersProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Input
        aria-label="Pesquisar por título"
        placeholder="Pesquisar tarefa..."
        value={query.search ?? ''}
        onChange={(e) => onChange({ search: e.target.value, page: 1 })}
      />
      <Select aria-label="Filtrar por status" value={query.status ?? ''} onChange={(e) => onChange({ status: (e.target.value || undefined) as Status, page: 1 })}>
        <option value="">Todos os status</option>
        <option value="PENDENTE">Pendente</option>
        <option value="EM_ANDAMENTO">Em andamento</option>
        <option value="CONCLUIDA">Concluída</option>
      </Select>
      <Select aria-label="Filtrar por prioridade" value={query.priority ?? ''} onChange={(e) => onChange({ priority: (e.target.value || undefined) as Priority, page: 1 })}>
        <option value="">Todas as prioridades</option>
        <option value="BAIXA">Baixa</option>
        <option value="MEDIA">Média</option>
        <option value="ALTA">Alta</option>
        <option value="URGENTE">Urgente</option>
      </Select>
      <Select aria-label="Ordenar" value={query.sortBy ?? 'dueDate'} onChange={(e) => onChange({ sortBy: e.target.value as TaskQuery['sortBy'], page: 1 })}>
        <option value="dueDate">Ordenar: prazo</option>
        <option value="createdAt">Ordenar: criação</option>
        <option value="title">Ordenar: título</option>
        <option value="priority">Ordenar: prioridade</option>
      </Select>
      <label className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={query.onlyOverdue ?? false}
          onChange={(e) => onChange({ onlyOverdue: e.target.checked, page: 1 })}
          className="h-4 w-4 accent-brand-700"
        />
        Apenas atrasadas
      </label>
    </div>
  );
}
