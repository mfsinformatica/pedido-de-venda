import React from 'react';
import {
  Users,
  ShoppingCart,
  Package,
  UserCheck,
  BarChart3,
  RefreshCw,
  MessageSquare,
  Wrench,
  Info,
  LogOut,
  Wifi,
  WifiOff,
  AlertCircle,
} from 'lucide-react';

const MODULOS = [
  { id: 'clientes', titulo: 'Clientes', subtitulo: 'Cadastro do cliente', icone: Users, cor: '#2563eb' },
  { id: 'pedidos', titulo: 'Pedidos', subtitulo: 'Nova venda offline', icone: ShoppingCart, cor: '#f26522', destaque: true },
  { id: 'produtos', titulo: 'Produtos', subtitulo: 'Catálogo e preços', icone: Package, cor: '#0284c7' },
  { id: 'representantes', titulo: 'Representantes', subtitulo: 'Equipe e comissões', icone: UserCheck, cor: '#0d9488' },
  { id: 'consultas', titulo: 'Consultas', subtitulo: 'Resumo gerencial', icone: BarChart3, cor: '#4f46e5' },
  { id: 'comunicacao', titulo: 'Sincronização', subtitulo: 'Enviar e receber', icone: RefreshCw, cor: '#ea580c' },
  { id: 'mensagens', titulo: 'Mensagens', subtitulo: 'Avisos da retaguarda', icone: MessageSquare, cor: '#d97706' },
  { id: 'ferramentas', titulo: 'Ferramentas', subtitulo: 'Backup e auditoria', icone: Wrench, cor: '#475569' },
  { id: 'informacoes', titulo: 'Informações', subtitulo: 'Versão e segurança', icone: Info, cor: '#64748b' },
];

export function FormPrincipal({ session, onNavigate, onLogout, pendenteSyncCount = 0 }) {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const nomeUsuario =
    session?.user?.nome ||
    session?.user?.username ||
    session?.username ||
    'Administrador';
  const codigoRca = session?.user?.codigo || session?.codigo || 'RCA';

  return (
    <div className="max-app-shell">
      {/* Cabeçalho Corporativo Alinhado */}
      <header className="max-header">
        <div className="max-header-inner">
          {/* Esquerda: Emblema + Título e Usuário */}
          <div className="max-header-left">
            <div className="max-logo-badge">FV</div>
            <div className="max-header-titles">
              <div className="max-header-title-row">
                <span className="max-header-title">Força de Vendas</span>
                <span className="max-rca-tag">{codigoRca}</span>
              </div>
              <span className="max-header-subtitle">{nomeUsuario}</span>
            </div>
          </div>

          {/* Direita: Status Online/Offline + Botão Sair */}
          <div className="max-header-right">
            <span className={`max-status-pill ${online ? 'is-online' : 'is-offline'}`}>
              {online ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{online ? 'Online' : 'Offline'}</span>
            </span>

            <button
              type="button"
              onClick={onLogout}
              className="max-logout-btn"
              title="Encerrar sessão"
            >
              <LogOut size={15} />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="max-container">
        {pendenteSyncCount > 0 && (
          <div
            className="max-sync-banner"
            onClick={() => onNavigate('comunicacao')}
            role="button"
            tabIndex={0}
          >
            <div className="max-sync-banner-info">
              <AlertCircle size={18} />
              <span>
                <strong>{pendenteSyncCount}</strong> pedido(s) aguardando sincronização
              </span>
            </div>
            <span className="max-sync-banner-cta">Sincronizar →</span>
          </div>
        )}

        <div className="max-modules-grid">
          {MODULOS.map((mod) => {
            const Icone = mod.icone;
            const isSync = mod.id === 'comunicacao';

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className={`max-module-tile ${mod.destaque ? 'is-featured' : ''}`}
              >
                {isSync && pendenteSyncCount > 0 && (
                  <span className="max-tile-badge">{pendenteSyncCount}</span>
                )}

                <div
                  className="max-tile-icon"
                  style={{ backgroundColor: `${mod.cor}15`, color: mod.cor }}
                >
                  <Icone size={24} strokeWidth={2.2} />
                </div>

                <div className="max-tile-text">
                  <span className="max-tile-title">{mod.titulo}</span>
                  <span className="max-tile-sub">{mod.subtitulo}</span>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}

export default FormPrincipal;
