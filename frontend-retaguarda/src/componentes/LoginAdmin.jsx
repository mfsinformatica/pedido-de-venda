import React, { useState } from 'react';
import { ShieldCheck, User, Lock, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { SecurityGuard } from '../security/SecurityGuard';

export function LoginAdmin({ onLoginSuccess }) {
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    const cleanLogin = SecurityGuard.sanitizeInput(login);

    try {
      SecurityGuard.checkBruteForce(cleanLogin);
      SecurityGuard.validateSqlSafe(cleanLogin);

      const { data } = await api.post('/auth/login', { login: cleanLogin, senha });
      SecurityGuard.resetLoginAttempts(cleanLogin);
      const sessao = SecurityGuard.createSession(data.token, data.usuario);
      onLoginSuccess(sessao);
    } catch (err) {
      SecurityGuard.registerLoginFailure(cleanLogin);
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#e6e6e6] flex flex-col justify-between">
      <header className="bg-[#628d3d] text-white py-4 px-6 shadow flex items-center justify-center gap-2">
        <ShieldCheck className="w-7 h-7" />
        <h1 className="text-xl font-bold tracking-wider">RETAGUARDA ADMINISTRATIVA</h1>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md rounded-lg shadow-lg overflow-hidden">
          <div className="bg-[#6ca843] text-white p-4 text-center">
            <h2 className="font-bold text-lg">PAINEL GERENCIAL</h2>
            <p className="text-xs opacity-90">Acesso exclusivo para administradores</p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {erro && (
              <div className="bg-red-50 border-l-4 border-red-600 text-red-700 p-3 text-sm flex items-center gap-2 rounded">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{erro}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Usuário Admin</label>
              <div className="relative">
                <User className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="admin"
                  className="w-full pl-10 pr-3 py-2 border rounded focus:outline-none focus:border-[#628d3d]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Senha</label>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3 py-2 border rounded focus:outline-none focus:border-[#628d3d]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={carregando}
              className="w-full bg-[#628d3d] hover:bg-[#6ca843] text-white font-bold py-3 rounded transition shadow"
            >
              {carregando ? 'VERIFICANDO...' : 'ACESSAR RETAGUARDA'}
            </button>
          </form>
        </div>
      </main>

      <footer className="bg-[#628d3d] text-white text-center py-3 text-xs font-bold tracking-widest">
        MFS TECH
      </footer>
    </div>
  );
}

