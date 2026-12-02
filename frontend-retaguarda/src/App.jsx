import React, { useState } from 'react';
import {
  LayoutDashboard, Package, DollarSign, MessageSquare, LogOut, ShieldCheck
} from 'lucide-react';
import { SecurityGuard } from './security/SecurityGuard';
import { LoginAdmin } from './componentes/LoginAdmin';
import { DashboardGerencial } from './componentes/DashboardGerencial';
import { ModuloEstoque, ModuloFinanceiro, ModuloOperacional } from './componentes/ModulosAdmin';

export default function App() {
  const [sessao, setSessao] = useState(() => SecurityGuard.validateSession());
  const [abaAtiva, setAbaAtiva] = useState('DASHBOARD');

  const handleLogout = () => {
    SecurityGuard.destroySession();
    setSessao(null);
  };

  if (!sessao) {
    return <LoginAdmin onLoginSuccess={(s) => setSessao(s)} />;
  }

  const menuItens = [
    { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ESTOQUE', label: 'Estoque', icon: Package },
    { id: 'FINANCEIRO', label: 'Financeiro', icon: DollarSign },
    { id: 'OPERACIONAL', label: 'Operacional', icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-[#e6e6e6] flex flex-col justify-between">
      {/* Cabeçalho e Navegação Moderna */}
      <header className="bg-[#628d3d] text-white shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-7 h-7" />
            <div>
              <h1 className="font-bold text-base sm:text-lg leading-none">RETAGUARDA PEDIDO DE VENDA</h1>
              <span className="text-[11px] opacity-80">Logado como: {sessao.user.nome}</span>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 sm:gap-2">
            {menuItens.map((item) => {
              const Icone = item.icon;
              const ativo = abaAtiva === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setAbaAtiva(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded text-xs sm:text-sm font-bold transition ${
                    ativo
                      ? 'bg-[#6ca843] text-white shadow'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <Icone className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              onClick={handleLogout}
              className="ml-2 flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded text-xs font-bold transition"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {abaAtiva === 'DASHBOARD' && <DashboardGerencial />}
        {abaAtiva === 'ESTOQUE' && <ModuloEstoque />}
        {abaAtiva === 'FINANCEIRO' && <ModuloFinanceiro />}
        {abaAtiva === 'OPERACIONAL' && <ModuloOperacional />}
      </main>

      {/* Rodapé Fixo MFS TECH */}
      <footer className="bg-[#628d3d] text-white text-center py-3 text-xs font-bold tracking-widest">
        MFS TECH
      </footer>
    </div>
  );
}
