import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email, password });
      navigate('/');
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <span className="inline-block rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-bold text-white">IA</span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Bem-vindo ao OrganizaIA</h1>
          <p className="mt-1 text-sm text-slate-500">Organize suas rotinas com apoio da inteligência artificial.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && <Alert message={error} />}
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" required autoComplete="email" />
          </Field>
          <Field label="Senha">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha" required autoComplete="current-password" />
          </Field>
          <Button type="submit" className="w-full" loading={loading}>Entrar</Button>
          <div className="flex justify-between text-sm">
            <Link to="/cadastro" className="text-brand-700 hover:underline">Criar conta</Link>
            <Link to="/esqueci-senha" className="text-brand-700 hover:underline">Esqueci minha senha</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
