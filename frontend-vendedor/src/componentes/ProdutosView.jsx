import React, { useState, useMemo, useEffect } from 'react';
import {
  Package,
  Search,
  ScanBarcode,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Tag,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { ModuleLayout } from './ModuleLayout';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { Route_db } from '../routes/Routes_db';

export function ProdutosView({ produtos = [], onVoltar, onAdicionarAoPedido }) {
  const [busca, setBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState('TODAS');
  const [slideIdx, setSlideIdx] = useState({});
  const [scannerAberto, setScannerAberto] = useState(false);
  const [quantidades, setQuantidades] = useState({});
  const [feedback, setFeedback] = useState({ tipo: '', texto: '' });
  const [categorias, setCategorias] = useState([]);

  useEffect(() => {
  async function carregarCategorias() {
    try {
      const dados = await Route_db.listarCategorias();
      setCategorias(Array.isArray(dados) ? dados : []);
    } catch (error) {
      console.error("Erro ao listar categorias:", error);
      setCategorias([]);
    }
  }

  carregarCategorias();
}, []);

  // Filtra produtos por categoria, nome ou código de barras
  const produtosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    return produtos.filter((p) => {
      const matchCategoria =
        categoriaSelecionada === 'TODAS' ||
        String(p.categoria_id) === String(categoriaSelecionada);

      const matchBusca =
        !termo ||
        p.nome.toLowerCase().includes(termo) ||
        p.codigo_barras.toLowerCase().includes(termo);

      return matchCategoria && matchBusca;
    });
  }, [produtos, busca, categoriaSelecionada]);

  const alterarSlide = (produtoId, totalImagens, direcao) => {
    setSlideIdx((prev) => {
      const atual = prev[produtoId] || 0;
      const proximo = (atual + direcao + totalImagens) % totalImagens;
      return { ...prev, [produtoId]: proximo };
    });
  };

  const handleQuantidadeChange = (produtoId, valor, estoqueMax) => {
    const num = Math.max(1, Math.min(Number(valor) || 1, estoqueMax || 1));
    setQuantidades((prev) => ({ ...prev, [produtoId]: num }));
  };

  const handleAdicionar = (produto) => {
    const qtd = quantidades[produto.id] || 1;
    if (onAdicionarAoPedido) {
      onAdicionarAoPedido(produto, qtd);
      setFeedback({
        tipo: 'sucesso',
        texto: `${qtd}x "${produto.nome}" adicionado ao pedido.`,
      });
      setQuantidades((prev) => ({ ...prev, [produto.id]: 1 }));
    }
  };

  const handleScanCodigo = (ean) => {
    setScannerAberto(false);
    setBusca(ean);
    const encontrado = Route_db.buscarProdutoPorCodigoBarras(ean);
    if (encontrado) {
      setFeedback({
        tipo: 'sucesso',
        texto: `Produto localizado: ${encontrado.nome}`,
      });
    } else {
      setFeedback({
        tipo: 'erro',
        texto: `Nenhum produto encontrado para o código ${ean}.`,
      });
    }
  };

  return (
    <ModuleLayout
      titulo="Catálogo de Produtos"
      subtitulo={`${produtosFiltrados.length} de ${produtos.length} item(ns) exibido(s)`}
      icone={Package}
      onVoltar={onVoltar}
      colunas={1}
      acoesHeader={
        <button
          type="button"
          onClick={() => setScannerAberto(true)}
          className="bg-mfsLight hover:brightness-110 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1.5 shadow-sm"
        >
          <ScanBarcode className="w-4 h-4" />
          <span>Ler EAN</span>
        </button>
      }
    >
      {/* BARRA DE BUSCA E FILTRO DE CATEGORIAS */}
      <div className="bg-white p-3 rounded border border-gray-200 shadow-sm space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nome ou código de barras..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full border border-gray-300 rounded pl-9 pr-3 py-2 text-sm focus:outline-mfsDark"
            />
          </div>

          <div className="relative">
            <Layers className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={categoriaSelecionada}
              onChange={(e) => setCategoriaSelecionada(e.target.value)}
              className="w-full border border-gray-300 rounded pl-9 pr-3 py-2 text-sm bg-white focus:outline-mfsDark"
            >
              <option value="TODAS">Todas as Categorias</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Feedback visual */}
        {feedback.texto && (
          <div
            className={`px-3 py-2 rounded text-xs font-medium flex items-center justify-between ${
              feedback.tipo === 'erro'
                ? 'bg-red-100 text-red-700 border border-red-300'
                : 'bg-green-100 text-green-800 border border-green-300'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {feedback.texto}
            </span>
            <button
              type="button"
              onClick={() => setFeedback({ tipo: '', texto: '' })}
              className="underline ml-2 font-bold"
            >
              Fechar
            </button>
          </div>
        )}
      </div>

      {/* GRADE DE PRODUTOS EM 2 COLUNAS NO TABLET/DESKTOP */}
      {produtosFiltrados.length === 0 ? (
        <div className="bg-white p-8 rounded border border-gray-200 text-center text-sm text-gray-500">
          Nenhum produto encontrado com os filtros informados.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {produtosFiltrados.map((produto) => {
            const imagens =
              produto.imagens && produto.imagens.length > 0
                ? produto.imagens
                : ['https://placehold.co/400x240/e6e6e6/628d3d?text=Produto+Sem+Foto'];
            const idxAtual = slideIdx[produto.id] || 0;
            const semEstoque = produto.estoque <= 0;
            const qtdAtual = quantidades[produto.id] || 1;

            return (
              <div
                key={produto.id}
                className="bg-white rounded border border-gray-200 shadow-sm overflow-hidden flex flex-col justify-between"
              >
                {/* CARROSSEL DE FOTOS DO PRODUTO */}
                <div>
                  <div className="relative h-48 bg-gray-100 group select-none">
                    <img
                      src={imagens[idxAtual]}
                      alt={produto.nome}
                      className="w-full h-full object-cover"
                    />

                    {/* Badge de Estoque */}
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[11px] font-bold shadow ${
                        semEstoque
                          ? 'bg-red-600 text-white'
                          : 'bg-mfsDark text-white'
                      }`}
                    >
                      {semEstoque ? 'Sem Estoque' : `Estoque: ${produto.estoque} un`}
                    </span>

                    {/* Controles do Carrossel */}
                    {imagens.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => alterarSlide(produto.id, imagens.length, -1)}
                          aria-label="Imagem anterior"
                          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white p-1.5 rounded-full transition"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => alterarSlide(produto.id, imagens.length, 1)}
                          aria-label="Próxima imagem"
                          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white p-1.5 rounded-full transition"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        {/* Indicadores (Dots) */}
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 bg-black/40 px-2 py-1 rounded-full">
                          {imagens.map((_, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() =>
                                setSlideIdx((prev) => ({ ...prev, [produto.id]: i }))
                              }
                              className={`w-2 h-2 rounded-full transition ${
                                i === idxAtual ? 'bg-white scale-110' : 'bg-white/50'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* INFORMAÇÕES TÉCNICAS E TRIBUTÁRIAS */}
                  <div className="p-3.5">
                    <div className="flex items-center justify-between text-[11px] text-gray-500 mb-1">
                      <span className="flex items-center gap-1 font-mono">
                        <Tag className="w-3 h-3 text-mfsDark" />
                        EAN: {produto.codigo_barras}
                      </span>
                      <span>Cód. #{produto.id}</span>
                    </div>

                    <h3 className="font-bold text-gray-800 text-base leading-snug">
                      {produto.nome}
                    </h3>

                    {/* Alíquotas Fiscais */}
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded">
                        ICMS: <strong>{produto.aliquota_icms}%</strong>
                      </span>
                      <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded">
                        IBS/CBS: <strong>{produto.aliquota_ibscbs}%</strong>
                      </span>
                      <span className="bg-gray-100 border border-gray-200 text-gray-700 px-2 py-0.5 rounded">
                        IS: <strong>{produto.aliquota_is}%</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* RODAPÉ DO CARD: PREÇO + SELETOR DE QUANTIDADE + BOTÃO PEDIDO */}
                <div className="px-3.5 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-gray-500 block">Valor Unitário</span>
                    <span className="text-lg font-bold text-mfsDark">
                      R$ {produto.preco.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={produto.estoque || 1}
                      disabled={semEstoque}
                      value={qtdAtual}
                      onChange={(e) =>
                        handleQuantidadeChange(produto.id, e.target.value, produto.estoque)
                      }
                      className="w-14 border border-gray-300 rounded py-1.5 px-2 text-center text-sm font-bold disabled:bg-gray-200"
                    />
                    <button
                      type="button"
                      disabled={semEstoque}
                      onClick={() => handleAdicionar(produto)}
                      className="bg-mfsLight hover:bg-mfsDark disabled:bg-gray-400 text-white font-bold text-xs px-3 py-2 rounded flex items-center gap-1.5 transition"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL LEITOR DE CÓDIGO DE BARRAS */}
      {scannerAberto && (
        <BarcodeScannerModal
          onClose={() => setScannerAberto(false)}
          onScan={handleScanCodigo}
        />
      )}
    </ModuleLayout>
  );
}
