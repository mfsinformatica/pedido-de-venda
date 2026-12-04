import React, { useState } from 'react';
import {
  ArrowLeft,
  Menu,
  X,
  LogOut,
  Home,
  ShoppingCart,
  Users,
  Package,
  Briefcase,
  BarChart3,
  RefreshCw,
  MessageSquare,
  Wrench,
  Info,
} from 'lucide-react';

const MENU_ITEMS = [
  { id: 'home', label: 'Início (Painel)', icon: Home },
  { id: 'pedidos', label: 'Emissão de Pedidos', icon: ShoppingCart },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'produtos', label: 'Catálogo de Produtos', icon: Package },
  { id: 'representantes', label: 'Representantes', icon: Briefcase },
  { id: 'consultas', label: 'Consultas Gerenciais', icon: BarChart3 },
  { id: 'comunicacao', label: 'Comunicação & Sync', icon: RefreshCw },
  { id: 'mensagens', label: 'Mensagens Internas', icon: MessageSquare },
  { id: 'ferramentas', label: 'Ferramentas & Auditoria', icon: Wrench },
  { id: 'informacoes', label: 'Informações do Sistema', icon: Info },
];

export function ModuleLayout({
  title,
  titulo,
  subtitulo = '',
  icone: Icone,
  onBack,
  onVoltar,
  onNavigate,
  onLogout,
  activeModule = '',
  acoesHeader = null,
  colunas = 1,
  children,
}) {
  const [menuAberto, setMenuAberto] = useState(false);

  const textoTitulo = title || titulo || 'Módulo';
  const acaoVoltar = onBack || onVoltar;

  const handleSelectModulo = (id) => {
    setMenuAberto(false);
    if (onNavigate) {
      onNavigate(id);
    } else if (id === 'home' && acaoVoltar) {
      acaoVoltar();
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f1f5f9', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Cabeçalho Corporativo Fixo em Linha */}
      <header
        style={{
          backgroundColor: '#0f2744',
          borderBottom: '3px solid #f97316',
          color: '#ffffff',
          position: 'sticky',
          top: 0,
          zIndex: 40,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
        }}
      >
        <div
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            padding: '0.75rem 1rem',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          {/* Esquerda: Menu Hambúrguer + Voltar + Ícone + Título */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '0.65rem',
              minWidth: 0,
              textAlign: 'left',
            }}
          >
            <button
              type="button"
              onClick={() => setMenuAberto(true)}
              title="Abrir Menu de Navegação"
              aria-label="Abrir Menu"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                borderRadius: '8px',
                padding: '0.45rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Menu size={20} color="#ffffff" />
            </button>

            {acaoVoltar && (
              <button
                type="button"
                onClick={acaoVoltar}
                title="Voltar ao Menu Principal"
                aria-label="Voltar"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#ffffff',
                  borderRadius: '8px',
                  padding: '0.45rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <ArrowLeft size={20} color="#ffffff" />
              </button>
            )}

            {Icone && (
              <div
                style={{
                  backgroundColor: '#f97316',
                  borderRadius: '8px',
                  padding: '0.4rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icone size={18} color="#ffffff" />
              </div>
            )}

            <div style={{ minWidth: 0, textAlign: 'left' }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: '#ffffff',
                  letterSpacing: '0.02em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  textAlign: 'left',
                }}
              >
                {textoTitulo}
              </h1>
              {subtitulo && (
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.75rem',
                    color: '#cbd5e1',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    textAlign: 'left',
                  }}
                >
                  {subtitulo}
                </p>
              )}
            </div>
          </div>

          {/* Direita: Ações do Módulo + Botão Sair */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: '0.5rem',
              flexShrink: 0,
            }}
          >
            {acoesHeader && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {acoesHeader}
              </div>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Encerrar Sessão"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.18)',
                  border: '1px solid rgba(248, 113, 113, 0.45)',
                  color: '#fecaca',
                  borderRadius: '8px',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  cursor: 'pointer',
                }}
              >
                <LogOut size={15} />
                <span>Sair</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Gaveta Lateral (Menu Hambúrguer) */}
      {menuAberto && (
        <div
          onClick={() => setMenuAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            zIndex: 50,
            display: 'flex',
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '275px',
              maxWidth: '82vw',
              height: '100%',
              backgroundColor: '#0f2744',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '4px 0 20px rgba(0, 0, 0, 0.3)',
            }}
          >
            {/* Topo da Gaveta */}
            <div
              style={{
                padding: '1rem',
                borderBottom: '2px solid #f97316',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span
                  style={{
                    backgroundColor: '#f97316',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    padding: '0.3rem 0.5rem',
                    borderRadius: '6px',
                  }}
                >
                  FV
                </span>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#ffffff' }}>
                  Força de Vendas
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMenuAberto(false)}
                aria-label="Fechar Menu"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'inline-flex',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Lista de Módulos */}
            <nav style={{ flex: 1, overflowY: 'auto', padding: '0.75rem 0.5rem' }}>
              {MENU_ITEMS.map((item) => {
                const ItemIcon = item.icon;
                const ativo =
                  activeModule === item.id ||
                  textoTitulo.toLowerCase().includes(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectModulo(item.id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.65rem 0.85rem',
                      marginBottom: '0.25rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: ativo ? '#f97316' : 'transparent',
                      color: '#ffffff',
                      fontWeight: ativo ? 700 : 500,
                      fontSize: '0.85rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <ItemIcon size={18} color="#ffffff" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Rodapé da Gaveta */}
            {onLogout && (
              <div style={{ padding: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuAberto(false);
                    onLogout();
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(248, 113, 113, 0.45)',
                    backgroundColor: 'rgba(239, 68, 68, 0.2)',
                    color: '#fecaca',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={16} />
                  <span>Sair do Sistema</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Área de Conteúdo do Módulo */}
      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '1rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: colunas === 2 ? 'repeat(auto-fit, minmax(320px, 1fr))' : '1fr',
            gap: '1rem',
          }}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

/* Subcomponente auxiliar para cartões internos do módulo */
export function ModuleCard({ titulo, children, className = '' }) {
  return (
    <div
      className={className}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        padding: '1rem 1.25rem',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
        textAlign: 'left',
      }}
    >
      {titulo && (
        <h3
          style={{
            margin: '0 0 0.85rem 0',
            paddingBottom: '0.5rem',
            borderBottom: '1px solid #e2e8f0',
            fontSize: '0.95rem',
            fontWeight: 700,
            color: '#0f2744',
            textAlign: 'left',
          }}
        >
          {titulo}
        </h3>
      )}
      {children}
    </div>
  );
}
