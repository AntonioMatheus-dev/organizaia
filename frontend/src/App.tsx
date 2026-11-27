import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { AuthProvider } from './context/AuthContext';
import { Assistant } from './pages/Assistant';
import { Dashboard } from './pages/Dashboard';
import { Documents } from './pages/Documents';
import { History } from './pages/History';
import { ForgotPassword } from './pages/ForgotPassword';
import { Login } from './pages/Login';
import { Profile } from './pages/Profile';
import { Register } from './pages/Register';
import { ResetPassword } from './pages/ResetPassword';
import { Tasks } from './pages/Tasks';
import { TextGenerator } from './pages/TextGenerator';
import { ProtectedRoute } from './router/ProtectedRoute';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Register />} />
          <Route path="/esqueci-senha" element={<ForgotPassword />} />
          <Route path="/redefinir-senha" element={<ResetPassword />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/tarefas" element={<Tasks />} />
              <Route path="/configuracoes" element={<Profile />} />
              <Route path="/assistente" element={<Assistant />} />
              <Route path="/textos" element={<TextGenerator />} />
              <Route path="/documentos" element={<Documents />} />
              <Route path="/historico" element={<History />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
