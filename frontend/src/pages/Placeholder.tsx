import { Construction } from 'lucide-react';
import { Card } from '../components/ui/Card';

export function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="rounded-full bg-brand-50 p-4 text-brand-700"><Construction size={28} /></span>
        <h2 className="text-base font-semibold text-slate-800">Módulo em preparação</h2>
        <p className="max-w-md text-sm text-slate-500">
          Esta área será habilitada em uma fase seguinte do projeto. Nenhuma funcionalidade simulada foi ativada.
        </p>
      </Card>
    </div>
  );
}
