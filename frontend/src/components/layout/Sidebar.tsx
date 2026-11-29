import { NavLink } from 'react-router-dom';
import {
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  ListTodo,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';

const items = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tarefas', label: 'Minhas tarefas', icon: ListTodo },
  { to: '/assistente', label: 'Assistente IA', icon: Sparkles },
  { to: '/textos', label: 'Gerador de textos', icon: FileText },
  { to: '/documentos', label: 'Documentos', icon: FolderOpen },
  { to: '/historico', label: 'Histórico', icon: History },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/[0.08] bg-[#131822] text-slate-300 transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-brand-600 px-2 py-1 text-sm font-bold text-white">IA</span>
            <span className="text-lg font-semibold text-white">OrganizaIA</span>
          </div>
          <button onClick={onClose} className="lg:hidden" aria-label="Fechar menu">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-[#5e5ce6]/20 text-white ring-1 ring-[#5e5ce6]/30' : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 px-5 py-4 text-xs text-slate-500">
          Versão 1.0 · MVP
        </div>
      </aside>
    </>
  );
}
