import React, { useState, useMemo } from 'react';
import {
  ShoppingCart,
  ScanBarcode,
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Receipt,
  UserCheck,
  Building2,
} from 'lucide-react';
import { ModuleLayout, ModuleCard } from './ModuleLayout';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { VendaRepository } from '../repositorios/VendaRepository';
import { ItemPedido } from '../modelos/Entidades';
import { SecurityGuard } from '../security/SecurityGuard';

export function PedidosView({
  clientes = [],
  produtos = [],
  representantes = [],
  carrinho = [],
  setCarrinho,
  onVoltar,
  onAtualizarDados,
}) {
  const [clienteId, setClienteId] = useState('');
  const [representanteId, setRepresentanteId] = useState(
    representantes[0]?.id ? String(representantes[0].id) : '1'
  );
  const [buscaProduto, setBuscaProduto] = useState('');
  const [scannerAberto, setScannerAberto] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Filtra catálogo de produtos para inclusão rápida
  const produtosFiltrados = useMemo(() => {
    const termo = buscaProduto.toLowerCase().trim();
    if (!termo) return produtos;
    return produtos.filter(
      (p) =>
        p.nome.toLowerCase().includes(termo) ||
        p.codigo_barras.toLowerCase().includes(termo)
    );
  }, [produtos, buscaProduto]);

  // Totalizadores do Pedido (Subtotal, Impostos detalhados e Total Geral)
  const resumoFinanceiro = useMemo(() => {
    return carrinho.reduce(
      (acc, item) => ({
        subtotal: +(acc.subtotal + item.subtotal).toFixed(2),
        icms: +(acc.icms + item.valor_icms).toFixed(2),
        ibscbs: +(acc.ibscbs + item.valor_ibscbs).toFixed(2),
        is: +(acc.is + item.valor_is).toFixed(2),
        totalImpostos: +(acc.totalImpostos + item.total_impostos).toFixed(2),
        totalGeral: +(acc.totalGeral + item.total_item).toFixed(2),
      }),
      { subtotal: 0, icms: 0, ibscbs: 0, is: 0, totalImpostos: 0, totalGeral: 0 }
    );
  }, [carrinho]);

  const limparMensagens = () => {
    setErro('');
    setSucesso('');
  };

  // Adiciona ou altera quantidade validando estoque via modelo ItemPedido
  const atualizarQuantidadeItem = (produto, novaQuantidade) => {
    limparMensagens();
    try {
      if (novaQuantidade <= 0) {
        setCarrinho((prev) => prev.filter((i) => i.produto_id !== produto.id));
        return;
      }

      const itemAtualizado = new ItemPedido({
        produto,
        quantidade: novaQuantidade,
      });

      setCarrinho((prev) => {
        const existe = prev.some((i) => i.produto_id === produto.id);
        return existe
          ? prev.map((i) => (i.produto_id === produto.id ? itemAtualizado : i))
          : [...prev, itemAtualizado];
      });
    } catch (e) {
      setErro(e.message);
    }
  };

  const removerItem = (produtoId) => {
    limparMensagens();
    setCarrinho((prev) => prev.filter((i) => i.produto_id !== produtoId));
  };

  // Leitura via câmera (BarcodeScannerModal)
  const handleScanEAN = (ean) => {
    setScannerAberto(false);
    limparMensagens();
    const produto = VendaRepository.buscarProdutoPorCodigoBarras(ean);
    if (!produto) {
      setErro(`Produto com código de barras "${ean}" não encontrado.`);
      return;
    }
    const itemAtual = carrinho.find((i) => i.produto_id === produto.id);
    const qtdDesejada = itemAtual ? itemAtual.quantidade + 1 : 1;
    atualizarQuantidadeItem(produto, qtdDesejada);
    setSucesso(`Item bipado: ${produto.nome}`);
  };

  // Finaliza o pedido no SQLite e realiza baixa automática no estoque
  const handleFinalizarPedido = () => {
    limparMensagens();
    try {
      const pedidoId = VendaRepository.finalizarPedido({
        cliente_id: clienteId,
        representante_id: representanteId || representantes[0]?.id || 1,
        itens: carrinho,
      });

      setCarrinho([]);
      setClienteId('');
      if (onAtualizarDados) onAtualizarDados();
      setSucesso(
        `Pedido #${pedidoId} finalizado com sucesso! Estoque atualizado localmente.`
      );
    } catch (e) {
      SecurityGuard.logSecurityEvent('PEDIDO_FINALIZE_ERROR', e.message);
      setErro(e.message || 'Erro ao finalizar o pedido.');
    }
  };

  return (
    <ModuleLayout
      titulo="Emissão de Pedido"
      subtitulo={`${carrinho.length} item(ns) no carrinho`}
      icone={ShoppingCart}
      onVoltar={onVoltar}
      colunas={2}
      acoesHeader={
        <button
          type="button"
          onClick={() => setScannerAberto(true)}
          className="bg-mfsLight hover:brightness-110 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1.5 shadow-sm"
        >
          <ScanBarcode className="w-4 h-4" />
          <span>Bipar EAN</span>
        </button>
      }
    >
      {/* COLUNA 1: DADOS DO CABEÇALHO DO PEDIDO + SELEÇÃO DE PRODUTOS */}
      <ModuleCard titulo="1. Cliente & Seleção de Produtos">
        {erro && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-3 text-xs font-medium flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{erro}</span>
          </div>
        )}
        {sucesso && (
          <div className="bg-green-100 border border-green-400 text-green-800 px-3 py-2 rounded mb-3 text-xs font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sucesso}</span>
          </div>
        )}

        <div className="space-y-3 text-sm">
          {/* Seleção de Cliente */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-mfsDark" /> Cliente *
            </label>
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="w-full border border-gray-300 rounded p-2 text-sm bg-white focus:outline-mfsDark"
            >
              <option value="">-- Selecione o Cliente --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razao_social} ({c.cnpj})
                </option>
              ))}
            </select>
          </div>

          {/* Seleção de Representante */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-mfsDark" /> Representante
            </label>
            <select
              value={representanteId}
              onChange={(e) => setRepresentanteId(e.target.value)}
              className="w-full border border-gray-300 rounded p-2 text-sm bg-white focus:outline-mfsDark"
            >
              {representantes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome} (Comissão: {r.percentual_comissao}%)
                </option>
              ))}
            </select>
          </div>

          {/* Busca de Produtos */}
          <div className="pt-2 border-t border-gray-200">
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Adicionar Produtos
            </label>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar produto ou código EAN..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                className="w-full border border-gray-300 rounded pl-9 pr-3 py-1.5 text-sm focus:outline-mfsDark"
              />
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {produtosFiltrados.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-4">
                  Nenhum produto encontrado.
                </p>
              ) : (
                produtosFiltrados.map((prod) => {
                  const semEstoque = prod.estoque <= 0;
                  const itemNoCarrinho = carrinho.find(
                    (i) => i.produto_id === prod.id
                  );
                  const qtdAtual = itemNoCarrinho ? itemNoCarrinho.quantidade : 0;

                  return (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between border border-gray-200 rounded p-2 bg-gray-50/70 hover:border-mfsDark transition"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-bold text-gray-800 text-xs truncate">
                          {prod.nome}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          R$ {prod.preco.toFixed(2)} • Estoque:{' '}
                          <strong className={semEstoque ? 'text-red-600' : ''}>
                            {prod.estoque} un
                          </strong>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={semEstoque}
                        onClick={() => atualizarQuantidadeItem(prod, qtdAtual + 1)}
                        className="bg-mfsLight hover:bg-mfsDark disabled:bg-gray-400 text-white text-xs font-bold px-2.5 py-1.5 rounded flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </ModuleCard>

      {/* COLUNA 2: CARRINHO MULTI-ITENS, TRIBUTAÇÃO E FECHAMENTO */}
      <ModuleCard titulo="2. Itens do Pedido & Tributação">
        <div className="flex flex-col justify-between h-full">
          {/* Lista de Itens no Carrinho */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {carrinho.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-xs border border-dashed border-gray-300 rounded">
                <Receipt className="w-8 h-8 mx-auto mb-1 opacity-50" />
                Nenhum item adicionado ao pedido.
              </div>
            ) : (
              carrinho.map((item) => {
                const produtoRef = produtos.find((p) => p.id === item.produto_id);
                return (
                  <div
                    key={item.produto_id}
                    className="border border-gray-200 rounded p-2.5 bg-white text-xs space-y-1.5"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-bold text-gray-800 text-sm leading-tight">
                        {item.produto_nome}
                      </span>
                      <button
                        type="button"
                        onClick={() => removerItem(item.produto_id)}
                        title="Remover item"
                        className="text-red-500 hover:text-red-700 p-0.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Controle de Quantidade e Valor Total do Item */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            produtoRef &&
                            atualizarQuantidadeItem(produtoRef, item.quantidade - 1)
                          }
                          className="p-1 bg-gray-200 hover:bg-gray-300 rounded"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-bold w-6 text-center">
                          {item.quantidade}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            produtoRef &&
                            atualizarQuantidadeItem(produtoRef, item.quantidade + 1)
                          }
                          className="p-1 bg-gray-200 hover:bg-gray-300 rounded"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="text-gray-500 ml-1">
                          x R$ {item.preco_unitario.toFixed(2)}
                        </span>
                      </div>

                      <span className="font-bold text-mfsDark text-sm">
                        R$ {item.total_item.toFixed(2)}
                      </span>
                    </div>

                    {/* Detalhamento Fiscal por Item */}
                    <div className="bg-gray-50 px-2 py-1 rounded text-[10px] text-gray-600 flex flex-wrap justify-between gap-1 border border-gray-100">
                      <span>Base: R$ {item.subtotal.toFixed(2)}</span>
                      <span>ICMS: R$ {item.valor_icms.toFixed(2)}</span>
                      <span>IBS/CBS: R$ {item.valor_ibscbs.toFixed(2)}</span>
                      <span>IS: R$ {item.valor_is.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quadro de Resumo Financeiro e Fiscal */}
          {carrinho.length > 0 && (
            <div className="mt-4 pt-3 border-t-2 border-gray-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal Produtos:</span>
                <span className="font-semibold">
                  R$ {resumoFinanceiro.subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-gray-500 text-[11px]">
                <span>• ICMS Estimado:</span>
                <span>R$ {resumoFinanceiro.icms.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-500 text-[11px]">
                <span>• IBS / CBS (Reforma Tributária):</span>
                <span>R$ {resumoFinanceiro.ibscbs.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-500 text-[11px]">
                <span>• Imposto Seletivo (IS):</span>
                <span>R$ {resumoFinanceiro.is.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-amber-700 font-semibold pt-1 border-t border-dashed border-gray-200">
                <span>Total de Impostos:</span>
                <span>R$ {resumoFinanceiro.totalImpostos.toFixed(2)}</span>
              </div>

              <div className="flex justify-between items-center text-base font-bold text-mfsDark bg-mfsBg/70 p-2.5 rounded mt-2">
                <span>TOTAL GERAL:</span>
                <span className="text-lg">
                  R$ {resumoFinanceiro.totalGeral.toFixed(2)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleFinalizarPedido}
                className="w-full mt-2 bg-mfsDark hover:brightness-110 text-white font-bold py-3 rounded shadow transition tracking-wide"
              >
                FINALIZAR PEDIDO
              </button>
            </div>
          )}
        </div>
      </ModuleCard>

      {/* MODAL LEITOR DE CÓDIGO DE BARRAS */}
      {scannerAberto && (
        <BarcodeScannerModal
          onClose={() => setScannerAberto(false)}
          onScan={handleScanEAN}
        />
      )}
    </ModuleLayout>
  );
}
