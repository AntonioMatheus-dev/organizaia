import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres, com letras e números.');
      return;
    }
    setLoading(true);
    try {
      await register({ name, email, password });
      navigate('/');
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <span className="inline-block rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-bold text-white">IA</span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Crie sua conta</h1>
          <p className="mt-1 text-sm text-slate-500">Comece a organizar suas atividades agora.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && <Alert message={error} />}
          <Field label="Nome completo">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" required maxLength={100} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" required autoComplete="email" />
          </Field>
          <Field label="Senha" hint="Mínimo de 8 caracteres, com letras e números.">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Crie uma senha" required autoComplete="new-password" />
          </Field>
          <Button type="submit" className="w-full" loading={loading}>Cadastrar</Button>
          <p className="text-center text-sm text-slate-500">
            Já tem conta? <Link to="/login" className="text-brand-700 hover:underline">Entrar</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
