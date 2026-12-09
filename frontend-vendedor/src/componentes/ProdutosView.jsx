import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Menu,
  Filter,
  FunnelX,
  MoreVertical,
  Search,
  ArrowRight,
  Check,
  Users,
  Plus,
  X,
  Edit3,
  History,
  CheckCircle2,
  Home,
  ShoppingCart,
  Package,
  Briefcase,
  BarChart3,
  RefreshCw,
  MessageSquare,
  Wrench,
  Info,
  LogOut,
  Loader2,
} from 'lucide-react';
import { Route_db } from '../routes/Routes_db';
import { SecurityGuard } from '../security/SecurityGuard';

const PAGE_SIZE = 20;

const FORM_INICIAL = {
  id: null,
  ean: '',
  nome: '',
  categoria: '',
  estoque: '',
  preco: ''
};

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

export function ProdutosView({ onVoltar, onNavigate, onLogout }) {
  // Responsividade dinâmica (Mobile / Tablet / Desktop)
  const [larguraTela, setLarguraTela] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );

  useEffect(() => {
    const handleResize = () => setLarguraTela(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = larguraTela < 640;
  const isDesktop = larguraTela >= 1024;

  // Estados de navegação e UI
  const [menuLateralAberto, setMenuLateralAberto] = useState(false);
  const [modalFormAberto, setModalFormAberto] = useState(false);
  const [cardMenuAbertoId, setCardMenuAbertoId] = useState(null);

  // Estados de paginação e infinite scroll no SQLite
  const [produtosLista, setProdutosLista] = useState([]);
  const [totalRegistros, setTotalRegistros] = useState(0);
  const [offset, setOffset] = useState(0);
  const [temMais, setTemMais] = useState(true);
  const [carregando, setCarregando] = useState(false);

  // Estados de busca e filtros (Chips)
  const [categoriaSelecionada, setCategoriaSelecionada] = useState('TODAS');
  const [categorias, setCategorias] = useState([]);
  const [filtroTexto, setFiltroTexto] = useState('');
  const [termoDebounced, setTermoDebounced] = useState('');
  const [tipoFiltroChip, setTipoFiltroChip] = useState('TODOS'); // 'TODOS' | 'CIDADE'
  const [ordenacaoAsc, setOrdenacaoAsc] = useState(true);

  // Estados do formulário e feedback
  const [form, setForm] = useState(FORM_INICIAL);
  const [buscandoEan, setBuscandoEan] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Estado do Histórico de Compras
  const [produtoHistorico, setProdutoHistorico] = useState(null);
  const [pedidosHistorico, setPedidosHistorico] = useState([]);

  // Referências para controle do infinite scroll
  const sentinelaRef = useRef(null);
  const carregandoRef = useRef(false);

  // Carrega as categorias uma única vez ao montar o componente
  useEffect(() => {
    let ativo = true;

    async function carregarCategorias() {
      try {
        const dados = await Route_db.listarCategorias();
        if (ativo) {
          setCategorias(Array.isArray(dados) ? dados : []);
        }
      } catch (error) {
        console.error('Erro ao listar categorias:', error);
        if (ativo) {
          setCategorias([]);
        }
      }
    }

    carregarCategorias();

    return () => {
      ativo = false;
    };
  }, []);

  // Debounce da busca para evitar múltiplas queries ao digitar
  useEffect(() => {
    const timer = setTimeout(() => {
      setTermoDebounced(filtroTexto);
    }, 300);

    return () => clearTimeout(timer);
  }, [filtroTexto]);


  // Busca paginada diretamente no banco de dados (20 registros por vez)
  const carregarPagina = useCallback(
    async (novoOffset, reiniciar = false) => {
      if (carregandoRef.current) return;
      carregandoRef.current = true;
      setCarregando(true);

      try {
        const resultado = await Route_db.listarProdutosPaginado({
          limit: PAGE_SIZE,
          offset: novoOffset,
          termo: termoDebounced,
          categoriaId: categoriaSelecionada, // Substitua pelo estado da sua categoria (ex: tipoFiltroChip)
          ordenacaoAsc,
        });
        

        // A rota retorna { items, total }, e não { dados, total }
        const novosItens = Array.isArray(resultado?.items) ? resultado.items : [];
        const total = Number(resultado?.total || 0);

        setProdutosLista((prev) =>
          reiniciar ? novosItens : [...prev, ...novosItens]
        );
        setTotalRegistros(total);

        const proximoOffset = novoOffset + novosItens.length;
        setOffset(proximoOffset);
        setTemMais(
          novosItens.length === PAGE_SIZE && proximoOffset < total
        );
      } catch (e) {
        if (typeof SecurityGuard?.logSecurityEvent === 'function') {
          SecurityGuard.logSecurityEvent('PRODUTOS_PAGINACAO_ERROR', e.message);
        } else {
          console.error('PRODUTOS_PAGINACAO_ERROR:', e);
        }
      } finally {
        carregandoRef.current = false;
        setCarregando(false);
      }
    },
    [termoDebounced, categoriaSelecionada, ordenacaoAsc] // Atualize a dependência aqui também
  );


  // Reinicia a listagem na página 1 sempre que busca, chip ou ordenação mudar
  useEffect(() => {
    setProdutosLista([]);
    setOffset(0);
    setTemMais(true);
    carregarPagina(0, true);
  }, [carregarPagina]);

  // IntersectionObserver: dispara busca dos próximos 20 registros quando o scroll chega ao fim
  useEffect(() => {
    const elemento = sentinelaRef.current;
    if (!elemento) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const alvo = entries[0];
        if (alvo.isIntersecting && temMais && !carregandoRef.current) {
          carregarPagina(offset, false);
        }
      },
      {
        root: null,
        rootMargin: '180px',
        threshold: 0.1,
      }
    );

    observer.observe(elemento);
    return () => observer.disconnect();
  }, [temMais, offset, carregarPagina]);

  // Monta o endereço completo compatível com o form e com as colunas do SQLite
  const formatarDetalheProduto = (p) => {
  if (!p) return 'Detalhes não informados';

  const ean = (p.ean || p.ean)?.toString().trim();

  const categoria = p.categoria_nome || p.categoria;

  const estoque =
    p.estoque !== undefined && p.estoque !== null
      ? 'Estoque: ${p.estoque}' : 'Sem estoque';

  const valorNumerico = Number(p.preco ?? p.valor);

  const preco =
    p.preco !== undefined && p.preco !== null && !Number.isNaN(valorNumerico)
      ? valorNumerico.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        })
      : null;

  const partes = [
    ean ? `EAN: ${ean}` : 'Sem EAN',
    categoria,
    estoque,
    preco,
  ].filter(Boolean);

  return partes.length > 0 ? partes.join(' • ') : 'Detalhes não informados';
};

  const limparMensagens = () => {
    setErro('');
    setSucesso('');
  };

  const handleLimparFiltros = () => {
    setFiltroTexto('');
    setTermoDebounced('');
    setTipoFiltroChip('TODOS');
    setOrdenacaoAsc(true);
    setCardMenuAbertoId(null);
  };

  // Consulta EAN
  const handleBuscarEAN = async () => {
    limparMensagens();
    setBuscandoEan(true);
    try {
      let dados = await Route_db.buscarProdutoPorEAN(form.ean);

      const vazio =
        !dados ||
        (Array.isArray(dados) ? dados.length === 0 : Object.keys(dados).length === 0);

      const produto = Array.isArray(dados) ? dados[0] : dados;

      const produtoMontado =
        produto.nome ||
        [produto.ean, produto.categoria].filter(Boolean).join(', ');

      setForm((prev) => ({
        ...prev,
        ...produto,
        ean: produto.ean || prev.ean,
        nome: produtoMontado,
      }));
      setSucesso('Dados cadastrais preenchidos via consulta EAN.');
    } catch (e) {
      if (typeof SecurityGuard?.logSecurityEvent === 'function') {
        SecurityGuard.logSecurityEvent('EAN_LOOKUP_ERROR', e.message);
      } else {
        console.error('EAN_LOOKUP_ERROR:', e);
      }
      setErro(e.message || 'Não foi possível consultar o EAN.');
    } finally {
      setBuscandoEan(false);
    }
  };

  // Salvar ou atualizar produto
  const handleSalvar = async (e) => {
    e.preventDefault();
    limparMensagens();
    try {
      await Route_db.salvarProduto(form);
      setSucesso(form.id ? 'Produto atualizado com sucesso!' : 'Produto cadastrado com sucesso!');
      setForm(FORM_INICIAL);

      // Recarrega a primeira página para refletir o cadastro/edição
      setOffset(0);
      setTemMais(true);
      await carregarPagina(0, true);

      //    if (onAtualizarDados) {
      //      await onAtualizarDados();
      //    }
      setTimeout(() => {
        setModalFormAberto(false);
        limparMensagens();
      }, 700);
    } catch (err) {
      if (typeof SecurityGuard?.logSecurityEvent === 'function') {
        SecurityGuard.logSecurityEvent('PRODUTO_SAVE_ERROR', err.message);
      } else {
        console.error('PRODUTO_SAVE_ERROR:', err);
      }
      setErro(err.message || 'Erro ao salvar produto.');
    }
  };

  const handleAbrirNovo = () => {
    limparMensagens();
    setForm(FORM_INICIAL);
    setCardMenuAbertoId(null);
    setModalFormAberto(true);
  };

  const handleEditar = (produto) => {
    limparMensagens();
    setCardMenuAbertoId(null);
    setForm({
      id: produto.id,
      ean: produto.ean || '',
      nome: produto.nome || '',
      categoria: produto.categoria || '',
      estoque: produto.estoque || '',
      preco: produto.preco || '',
    });
    setModalFormAberto(true);
  };

  const handleAbrirHistorico = async (produto) => {
    limparMensagens();
    setCardMenuAbertoId(null);
    try {
      const lista = await Route_db.historicoComprasPorProduto(produto.id);
      setProdutopHistorico(produto);
      setPedidosHistorico(Array.isArray(lista) ? lista : []);
    } catch (e) {
      setErro('Não foi possível carregar o histórico de compras.');
    }
  };

  const handleSelectModulo = (id) => {
    setMenuLateralAberto(false);
    if (onNavigate) {
      onNavigate(id);
    } else if (id === 'home' && onVoltar) {
      onVoltar();
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#f1f5f9',
        fontFamily: 'Roboto, Inter, system-ui, -apple-system, sans-serif',
        color: '#090101',
        paddingBottom: '92px',
        boxSizing: 'border-box',
      }}
      onClick={() => setCardMenuAbertoId(null)}
    >
      {/* 1. CABEÇALHO SUPERIOR AZUL RESPONSIVO */}
      <header
        style={{
          backgroundColor: '#0f2744',
          borderBottom: '3px solid #f97316',
          color: '#ffffff',
          position: 'sticky',
          top: 0,
          zIndex: 30,
          boxShadow: '0 2px 4px rgba(0,0,0,0.12)',
          width: '100%',
        }}
      >
        <div
          style={{
            maxWidth: '1120px',
            margin: '0 auto',
            height: isMobile ? '56px' : '62px',
            padding: isMobile ? '0 12px' : '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Esquerda: Hambúrguer + Título */}
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '14px' : '18px', minWidth: 0 }}>
            <button
              type="button"
              onClick={() => setMenuLateralAberto(true)}
              aria-label="Menu"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                padding: '6px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
              }}
            >
              <Menu size={22} />
            </button>
            <h1
              style={{
                margin: 0,
                fontSize: isMobile ? '1.15rem' : '1.25rem',
                fontWeight: 500,
                letterSpacing: '0.01em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Produtos
            </h1>
          </div>

          {/* Direita: Ícones de Ação (Filtro, Limpar, Mais opções) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '4px' : '8px' }}>
            <button
              type="button"
              onClick={() => setOrdenacaoAsc((prev) => !prev)}
              title={ordenacaoAsc ? 'Ordenar: Mais recentes primeiro' : 'Ordenar: Mais antigos primeiro'}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                padding: '8px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Filter size={20} />
              {!isMobile && <span style={{ fontSize: '0.82rem' }}>Ordenar</span>}
            </button>

            <button
              type="button"
              onClick={handleLimparFiltros}
              title="Limpar Busca e Filtros"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                padding: '8px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <FunnelX size={20} />
              {!isMobile && <span style={{ fontSize: '0.82rem' }}>Limpar</span>}
            </button>

            {onVoltar && (
              <button
                type="button"
                onClick={onVoltar}
                title="Voltar ao Painel"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  padding: '8px',
                  borderRadius: '50%',
                  display: 'flex',
                  cursor: 'pointer',
                }}
              >
                <MoreVertical size={20} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CONTAINER CENTRAL RESPONSIVO */}
      <main
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
          padding: isMobile ? '12px 14px' : '20px 24px',
        }}
      >
        {/* 2. BARRA DE PESQUISA EM PÍLULA */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '28px',
            border: '1px solid #d1d5db',
            height: isMobile ? '46px' : '50px',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
          }}
        >
          <Search size={19} color="#4b5563" style={{ flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Produto (Nome, ID, Categoria ou EAN)"
            value={filtroTexto}
            onChange={(e) => setFiltroTexto(e.target.value)}
            style={{
              border: 'none',
              outline: 'none',
              flex: 1,
              fontSize: '0.95rem',
              color: '#111827',
              backgroundColor: 'transparent',
              minWidth: 0,
            }}
          />
          {filtroTexto ? (
            <button
              type="button"
              onClick={() => setFiltroTexto('')}
              aria-label="Limpar busca"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#6b7280',
                display: 'flex',
                cursor: 'pointer',
                padding: '4px',
              }}
            >
              <X size={18} />
            </button>
          ) : (
            <ArrowRight size={19} color="#4b5563" style={{ flexShrink: 0 }} />
          )}
        </div>

        {/* 3. CHIPS DE FILTRO HORIZONTAIS */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            padding: '12px 0 8px 0',
            scrollbarWidth: 'none',
          }}
        >
          <button
            type="button"
            onClick={() => setTipoFiltroChip('TODOS')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: tipoFiltroChip === 'TODOS' ? '#dce6f7' : '#e5e7eb',
              color: '#1e293b',
              fontSize: '0.82rem',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {tipoFiltroChip === 'TODOS' && <Check size={15} strokeWidth={2.5} />}
            <span>Filtro: Todos os Produtos</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setTipoFiltroChip((prev) => (prev === 'CATEGORIA' ? 'TODOS' : 'CATEGORIA'))
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: tipoFiltroChip === 'CATEGORIA' ? '#dce6f7' : '#e5e7eb',
              color: '#1e293b',
              fontSize: '0.82rem',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {tipoFiltroChip === 'CATEGORIA' && <Check size={15} strokeWidth={2.5} />}
            <span>Categoria</span>
          </button>
        </div>

        {/* 4. CONTADOR DE REGISTROS */}
        <div
          style={{
            fontSize: '0.84rem',
            color: '#4b5563',
            margin: '4px 2px 12px 2px',
            fontWeight: 400,
          }}
        >
          Exibindo {produtosLista.length} de {totalRegistros}{' '}
          {totalRegistros === 1 ? 'registro' : 'registros'}
        </div>

        {/* 5. LISTA / GRID RESPONSIVO DE CARDS DE PRODUTOS */}
        {!carregando && produtosLista.length === 0 ? (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              padding: '36px 16px',
              textAlign: 'center',
              color: '#6b7280',
              fontSize: '0.92rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            }}
          >
            Nenhum produto encontrado. Toque no botão <strong>+</strong> para cadastrar.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile
                ? '1fr'
                : 'repeat(auto-fill, minmax(330px, 1fr))',
              gap: isMobile ? '10px' : '14px',
            }}
          >
            {produtosLista.map((p) => {
              const nomeExibicao = p.ean || p.nome || 'Sem nome';
              const detalheProdutoExibicao = formatarDetalheProduto(p);
              const precoExibicao = p.preco || 'Preço não informado';

              return (
                <div
                  key={p.id}
                  onClick={() => handleEditar(p)}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '16px',
                    padding: '14px 12px 14px 14px',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                  }}
                >
                  {/* Ícone Circular Azul à Esquerda */}
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      backgroundColor: '#0b57d0',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '2px',
                    }}
                  >
                    <Users size={18} />
                  </div>

                  {/* Bloco Central */}
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div
                      style={{
                        fontSize: '0.98rem',
                        fontWeight: 700,
                        color: '#111827',
                        lineHeight: 1.3,
                        marginBottom: '2px',
                      }}
                    >
                      Produto {p.id}
                    </div>

                    <div
                      style={{
                        fontSize: '0.88rem',
                        color: '#374151',
                        lineHeight: 1.35,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {nomeExibicao}
                    </div>

                    <div
                      style={{
                        fontSize: '0.85rem',
                        color: '#4b5563',
                        lineHeight: 1.35,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {detalheProdutoExibicao}
                    </div>

                    <div
                      style={{
                        fontSize: '0.85rem',
                        color: '#374151',
                        lineHeight: 1.35,
                        marginTop: '1px',
                      }}
                    >
                      {precoExibicao}
                    </div>
                  </div>

                  {/* Menu Três Pontos à Direita */}
                  <div
                    style={{ position: 'relative', flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCardMenuAbertoId((prev) => (prev === p.id ? null : p.id))
                      }
                      aria-label="Opções do produto"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#4b5563',
                        padding: '6px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <MoreVertical size={19} />
                    </button>

                    {cardMenuAbertoId === p.id && (
                      <div
                        style={{
                          position: 'absolute',
                          right: 0,
                          top: '32px',
                          backgroundColor: '#ffffff',
                          borderRadius: '10px',
                          boxShadow: '0 4px 16px rgba(0,0,0,0.16)',
                          border: '1px solid #e5e7eb',
                          zIndex: 20,
                          minWidth: '170px',
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleEditar(p)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: 'none',
                            background: 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '0.85rem',
                            color: '#1f2937',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <Edit3 size={15} color="#0b57d0" />
                          <span>Editar Produto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAbrirHistorico(p)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: 'none',
                            borderTop: '1px solid #f3f4f6',
                            background: 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '0.85rem',
                            color: '#1f2937',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <History size={15} color="#0b57d0" />
                          <span>Histórico Compras</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* SENTINELA DE SCROLL INFINITO E FEEDBACK DE CARREGAMENTO */}
        <div
          ref={sentinelaRef}
          style={{
            padding: '20px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            color: '#4b5563',
            fontSize: '0.85rem',
          }}
        >
          {carregando && (
            <>
              <Loader2
                size={18}
                color="#0b57d0"
                style={{ animation: 'spin 1s linear infinite' }}
              />
              <span>Carregando mais produtos...</span>
            </>
          )}
          {!carregando && !temMais && produtosLista.length > 0 && (
            <span style={{ color: '#6b7280', fontSize: '0.8rem' }}>
              Todos os {totalRegistros} produtos foram carregados.
            </span>
          )}
        </div>
      </main>

      {/* 6. BOTÃO FLUTUANTE (FAB +) RESPONSIVO */}
      <button
        type="button"
        onClick={handleAbrirNovo}
        title="Novo Produto"
        aria-label="Novo Produto"
        style={{
          position: 'fixed',
          right: isDesktop ? '32px' : '20px',
          bottom: isDesktop ? '32px' : '22px',
          height: '56px',
          padding: isMobile ? '0' : '0 20px',
          width: isMobile ? '56px' : 'auto',
          borderRadius: '16px',
          backgroundColor: '#dce6f7',
          color: '#0b57d0',
          border: 'none',
          boxShadow: '0 4px 12px rgba(11, 87, 208, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          fontWeight: 600,
          fontSize: '0.92rem',
          cursor: 'pointer',
          zIndex: 25,
        }}
      >
        <Plus size={25} strokeWidth={2.2} />
        {!isMobile && <span>Novo Produto</span>}
      </button>

      {/* MODAL DE CADASTRO / EDIÇÃO DE PRODUTO */}
      {modalFormAberto && (
        <div
          onClick={() => setModalFormAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            zIndex: 50,
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobile ? '0' : '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '16px',
              width: '100%',
              maxWidth: '520px',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: isMobile ? '20px 16px 24px 16px' : '22px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px',
                paddingBottom: '10px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0b57d0' }}>
                {form.id ? `Editando Produto ${form.id}` : 'Novo Produto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalFormAberto(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {erro && (
              <div
                style={{
                  backgroundColor: '#fee2e2',
                  border: '1px solid #f87171',
                  color: '#b91c1c',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                }}
              >
                {erro}
              </div>
            )}
            {sucesso && (
              <div
                style={{
                  backgroundColor: '#dcfce7',
                  border: '1px solid #4ade80',
                  color: '#166534',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <CheckCircle2 size={16} />
                <span>{sucesso}</span>
              </div>
            )}

            <form
              onSubmit={handleSalvar}
              style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.88rem' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  EAN *
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    placeholder="000000000000000"
                    value={form.ean}
                    onChange={(e) => setForm({ ...form, ean: e.target.value })}
                    style={{
                      border: '1px solid #d1d5db',
                      padding: '9px 10px',
                      borderRadius: '8px',
                      flex: 1,
                      minWidth: 0,
                      fontSize: '0.9rem',
                    }}
                    required
                  />
                  <button
                    type="button"
                    disabled={buscandoEan}
                    onClick={handleBuscarEAN}
                    style={{
                      backgroundColor: '#0b57d0',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      flexShrink: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <Search size={15} />
                    <span>{buscandoEan ? 'Buscando...' : 'Consultar'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  Nome *
                </label>
                <input
                  type="text"
                  placeholder="Nome do produto"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  style={{
                    border: '1px solid #d1d5db',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    width: '100%',
                    boxSizing: 'border-box',
                    fontSize: '0.9rem',
                  }}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  Categoria
                </label>
                <input
                  type="text"
                  placeholder="Nome da categoria"
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                  style={{
                    border: '1px solid #d1d5db',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    width: '100%',
                    boxSizing: 'border-box',
                    fontSize: '0.9rem',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '85px 1fr', gap: '8px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                    Estoque *
                  </label>
                  <input
                    type="number"
                    maxLength={2}
                    placeholder="0"
                    value={form.estoque}
                    onChange={(e) => setForm({ ...form, estoque: e.target.value})}
                    style={{
                      border: '1px solid #d1d5db',
                      padding: '9px 10px',
                      borderRadius: '8px',
                      display: 'block',
                      width: '100%',
                      boxSizing: 'border-box',
                      fontVariantNumeric: 'tabular-nums', 
                      fontSize: '0.9rem',
                    }}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                    Preço
                  </label>
                  <input
                    type="text"
                    placeholder="Preço"
                    value={form.preco}
                    onChange={(e) => setForm({ ...form, preco: e.target.value })}
                    style={{
                      border: '1px solid #d1d5db',
                      padding: '9px 10px',
                      borderRadius: '8px',
                      width: '100%',
                      boxSizing: 'border-box',
                      fontSize: '0.9rem',
                    }}
                  />
                </div>
              </div>

              <div style={{ paddingTop: '8px', display: 'flex', gap: '8px' }}>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    backgroundColor: '#0b57d0',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    padding: '11px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                  }}
                >
                  {form.id ? 'ATUALIZAR PRODUTO' : 'SALVAR PRODUTO'}
                </button>

                <button
                  type="button"
                  onClick={() => setModalFormAberto(false)}
                  style={{
                    backgroundColor: '#e5e7eb',
                    color: '#374151',
                    border: 'none',
                    fontWeight: 600,
                    padding: '0 16px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE HISTÓRICO DE COMPRAS */}
      {produtoHistorico && (
        <div
          onClick={() => setProdutopHistorico(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            zIndex: 50,
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center',
            padding: isMobile ? '0' : '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '16px',
              width: '100%',
              maxWidth: '480px',
              maxHeight: '82vh',
              overflowY: 'auto',
              padding: '20px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
                paddingBottom: '8px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#1f2937' }}>
                Histórico • Produto {produtoHistorico.id} ({produtoHistorico.nome || produtoHistorico.ean || 'Sem nome'})
              </h3>
              <button
                type="button"
                onClick={() => setProdutopHistorico(null)}
                style={{ background: 'transparent', border: 'none', color: '#6b7280', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {pedidosHistorico.length === 0 ? (
              <p
                style={{
                  fontSize: '0.82rem',
                  color: '#6b7280',
                  backgroundColor: '#f3f4f6',
                  padding: '14px',
                  borderRadius: '10px',
                  textAlign: 'center',
                }}
              >
                Este produto ainda não possui pedidos registrados.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pedidosHistorico.map((ped) => (
                  <div
                    key={ped.id}
                    style={{
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      padding: '12px',
                      borderRadius: '12px',
                      fontSize: '0.82rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <p style={{ margin: 0, fontWeight: 700, color: '#1f2937' }}>
                        Pedido #{ped.id} • {new Date(ped.data_emissao).toLocaleDateString('pt-BR')}
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#4b5563' }}>
                        {ped.qtd_itens} item(ns) • Status: <strong>{ped.status}</strong>
                      </p>
                    </div>
                    <span style={{ fontWeight: 700, color: '#0b57d0', fontSize: '0.92rem' }}>
                      R$ {Number(ped.valor_total || ped.total_geral || 0).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* GAVETA LATERAL DO MENU HAMBÚRGUER */}
      {menuLateralAberto && (
        <div
          onClick={() => setMenuLateralAberto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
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
              backgroundColor: '#0b57d0',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                padding: '16px',
                borderBottom: '1px solid rgba(255,255,255,0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontWeight: 700, fontSize: '1rem' }}>Força de Vendas</span>
              <button
                type="button"
                onClick={() => setMenuLateralAberto(false)}
                style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <nav style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
              {MENU_ITEMS.map((item) => {
                const ItemIcon = item.icon;
                const ativo = item.id === 'produtos';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectModulo(item.id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 12px',
                      marginBottom: '4px',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: ativo ? 'rgba(255,255,255,0.2)' : 'transparent',
                      color: '#ffffff',
                      fontWeight: ativo ? 700 : 400,
                      fontSize: '0.88rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <ItemIcon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {onLogout && (
              <div style={{ padding: '12px', borderTop: '1px solid rgba(255,255,255,0.18)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuLateralAberto(false);
                    onLogout();
                  }}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.35)',
                    background: 'transparent',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    fontSize: '0.85rem',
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
    </div>
  );
}
