import { FormEvent, useState } from 'react';
import { toErrorMessage } from '../api/client';
import { Card, CardHeader } from '../components/ui/Card';
import { Alert } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';

export function Profile() {
  const { user, updateProfile, changePassword } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setProfileMessage('');
    setSaving(true);
    try {
      await updateProfile({ name, email });
      setProfileMessage('Dados atualizados com sucesso.');
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setPasswordMessage('');
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setPasswordMessage('Senha alterada com sucesso.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configurações</h1>
        <p className="mt-1 text-sm text-slate-500">Gerencie os dados da sua conta.</p>
      </div>

      {error && <Alert message={error} />}

      <Card>
        <CardHeader title="Dados pessoais" />
        <form onSubmit={handleProfile} className="space-y-4 p-5">
          {profileMessage && <Alert kind="success" message={profileMessage} />}
          <Field label="Nome completo">
            <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button type="submit" loading={saving}>Salvar alterações</Button>
        </form>
      </Card>

      <Card>
        <CardHeader title="Alterar senha" />
        <form onSubmit={handlePassword} className="space-y-4 p-5">
          {passwordMessage && <Alert kind="success" message={passwordMessage} />}
          <Field label="Senha atual">
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
          </Field>
          <Field label="Nova senha" hint="Mínimo de 8 caracteres, com letras e números.">
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </Field>
          <Button type="submit" variant="secondary" loading={saving}>Alterar senha</Button>
        </form>
      </Card>
    </div>
  );
}
