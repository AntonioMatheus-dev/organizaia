import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { toErrorMessage } from '../api/client';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!token) {
      setError('Link inválido: token não encontrado.');
      return;
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token, password });
      navigate('/login');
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
          <h1 className="text-2xl font-bold text-slate-900">Nova senha</h1>
          <p className="mt-1 text-sm text-slate-500">Escolha uma senha segura para sua conta.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {error && <Alert message={error} />}
          <Field label="Nova senha" hint="Mínimo de 8 caracteres, com letras e números.">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          </Field>
          <Field label="Confirmar senha">
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          </Field>
          <Button type="submit" className="w-full" loading={loading}>Redefinir senha</Button>
          <p className="text-center text-sm">
            <Link to="/login" className="text-brand-700 hover:underline">Voltar para o login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
