import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, ListTodo, Plus, Timer } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { toErrorMessage } from '../api/client';
import { Card, CardHeader } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/Badge';
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import type { DashboardData } from '../types';
import { formatDate, formatShortDate, greeting } from '../utils/format';

export function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    tasksApi
      .dashboard()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(toErrorMessage(err)));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <Alert message={`Não foi possível carregar o dashboard: ${error}`} />;
  }
  if (!data) {
    return <Spinner label="Carregando seu painel..." />;
  }

  const metrics = [
    { label: 'Total de tarefas', value: data.total, icon: ListTodo, color: 'text-brand-700 bg-brand-50' },
    { label: 'Pendentes', value: data.pending, icon: Clock, color: 'text-slate-700 bg-slate-100' },
    { label: 'Em andamento', value: data.inProgress, icon: Timer, color: 'text-amber-700 bg-amber-50' },
    { label: 'Concluídas', value: data.completed, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' },
    { label: 'Atrasadas', value: data.overdue, icon: AlertCircle, color: 'text-red-700 bg-red-50' },
  ];
  const maxProductivity = Math.max(1, ...data.weeklyProductivity.map((day) => day.completed));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{greeting()}, {user?.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-slate-500">Aqui está um resumo das suas atividades.</p>
        </div>
        <Link to="/tarefas?nova=1">
          <Button><Plus size={16} /> Nova tarefa</Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-4">
            <div className={`mb-3 inline-flex rounded-lg p-2 ${color}`}><Icon size={18} /></div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Próximas do prazo" />
          {data.upcoming.length === 0 ? (
            <EmptyState title="Nenhuma tarefa próxima" description="Você não tem prazos nos próximos 7 dias." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.upcoming.map((task) => (
                <li key={task.id} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{task.title}</p>
                    <p className="text-xs text-slate-500">{formatDate(task.dueDate)}</p>
                  </div>
                  <StatusBadge status={task.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Atividades recentes" />
          {data.recent.length === 0 ? (
            <EmptyState title="Nada por aqui ainda" description="Crie sua primeira tarefa para começar." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recent.map((task) => (
                <li key={task.id} className="px-5 py-3">
                  <p className="truncate text-sm font-medium text-slate-800">{task.title}</p>
                  <p className="text-xs text-slate-500">Criada em {formatDate(task.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-800">Produtividade nos últimos 7 dias</h2>
        <div className="mt-5 flex h-32 items-end gap-2 sm:gap-4">
          {data.weeklyProductivity.map((day) => (
            <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-24 w-full items-end rounded-md bg-slate-100">
                <div
                  className="w-full rounded-md bg-brand-600 transition-all"
                  style={{ height: `${(day.completed / maxProductivity) * 100}%` }}
                  title={`${day.completed} concluídas`}
                />
              </div>
              <span className="text-[10px] text-slate-500">{formatShortDate(day.date)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
