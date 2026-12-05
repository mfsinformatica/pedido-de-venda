import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search, Plus, Trash2, Barcode, RefreshCw, Download, CheckCircle,
  AlertCircle, History, Building2, ShoppingCart, Package, Send
} from 'lucide-react';
import { Route_db } from '../routes/Routes_db';
import { Clientes, ItemPedido, Pedidos } from '../modelos/Entidades';
import { CarrosselProduto, LeitorCodigoBarrasModal } from './WidgetsProduto';

/* ==================== CONSTANTES & HELPERS ==================== */
const INITIAL_CLIENTE_FORM = {
  cnpj_cpf: '',
  razao_social: '',
  nome_fantasia: '',
  cep: '',
  logradouro: '',
  numero: '',
  bairro: '',
  cidade: '',
  uf: '',
  telefone: '',
  email: '',
  limite_credito: 0,
};

const formatarMoeda = (valor) => `R$ ${Number(valor || 0).toFixed(2)}`;

const formatarData = (data, comHora = false) => {
  if (!data) return '';
  const dateObj = new Date(data);
  return comHora ? dateObj.toLocaleString('pt-BR') : dateObj.toLocaleDateString('pt-BR');
};

function FeedbackAlert({ feedback }) {
  if (!feedback?.texto) return null;
  const isOk = feedback.tipo === 'ok';
  return (
    <div
      className={`p-3 rounded text-sm font-medium flex items-center gap-2 ${
        isOk ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
      }`}
    >
      {isOk ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{feedback.texto}</span>
    </div>
  );
}

/* ==================== 1. MÓDULO CLIENTES ==================== */
export function ModuloClientes() {
  const [clientes, setClientes] = useState([]);
  const [busca, setBusca] = useState('');
  const [cnpjConsulta, setCnpjConsulta] = useState('');
  const [carregandoCnpj, setCarregandoCnpj] = useState(false);
  const [historicoModal, setHistoricoModal] = useState(null);
  const [msg, setMsg] = useState({ tipo: '', texto: '' });
  const [form, setForm] = useState(INITIAL_CLIENTE_FORM);

  const carregarClientes = useCallback(() => {
    setClientes(Route_db.listarClientes());
  }, []);

  useEffect(() => {
    carregarClientes();
  }, [carregarClientes]);

  const atualizarCampo = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const buscarCnpj = async () => {
    setMsg({ tipo: '', texto: '' });
    setCarregandoCnpj(true);
    try {
      const dados = await Route_db.consultarCnpjExterno(cnpjConsulta);
      setForm((prev) => ({ ...prev, ...dados }));
      setMsg({ tipo: 'ok', texto: 'Dados cadastrais importados via Receita Federal!' });
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.message });
    } finally {
      setCarregandoCnpj(false);
    }
  };

  const salvar = (e) => {
    e.preventDefault();
    try {
      Route_db.salvarCliente(new Clientes(form));
      setForm(INITIAL_CLIENTE_FORM);
      carregarClientes();
      setMsg({ tipo: 'ok', texto: 'Cliente salvo localmente com sucesso!' });
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.message });
    }
  };

  const abrirHistorico = (cliente) => {
    const pedidos = Route_db.historicoComprasPorCliente(cliente.id);
    setHistoricoModal({ cliente, pedidos });
  };

  const clientesFiltrados = useMemo(() => {
    const termo = busca.toLowerCase();
    return clientes.filter(
      (c) =>
        c.razao_social?.toLowerCase().includes(termo) ||
        c.cnpj_cpf?.includes(busca)
    );
  }, [clientes, busca]);

  return (
    <div className="space-y-4">
      <FeedbackAlert feedback={msg} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Formulário de Cadastro + Busca CNPJ */}
        <form onSubmit={salvar} className="bg-white p-4 rounded shadow space-y-3">
          <h3 className="font-bold text-[#628d3d] border-b pb-2 flex items-center gap-2">
            <Building2 className="w-4 h-4" /> NOVO CLIENTE
          </h3>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Consultar CNPJ (14 dígitos)"
              value={cnpjConsulta}
              onChange={(e) => setCnpjConsulta(e.target.value)}
              className="flex-1 border rounded px-2 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={buscarCnpj}
              disabled={carregandoCnpj}
              className="bg-[#628d3d] text-white px-3 py-1.5 rounded text-xs font-bold hover:bg-[#6ca843] disabled:opacity-50"
            >
              {carregandoCnpj ? '...' : 'Buscar CNPJ'}
            </button>
          </div>

          <input
            required
            placeholder="CPF ou CNPJ *"
            value={form.cnpj_cpf}
            onChange={(e) => atualizarCampo('cnpj_cpf', e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <input
            required
            placeholder="Razão Social *"
            value={form.razao_social}
            onChange={(e) => atualizarCampo('razao_social', e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <input
            placeholder="Nome Fantasia"
            value={form.nome_fantasia}
            onChange={(e) => atualizarCampo('nome_fantasia', e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="Cidade"
              value={form.cidade}
              onChange={(e) => atualizarCampo('cidade', e.target.value)}
              className="col-span-2 border rounded px-2 py-1.5 text-sm"
            />
            <input
              placeholder="UF"
              maxLength={2}
              value={form.uf}
              onChange={(e) => atualizarCampo('uf', e.target.value.toUpperCase())}
              className="border rounded px-2 py-1.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Telefone"
              value={form.telefone}
              onChange={(e) => atualizarCampo('telefone', e.target.value)}
              className="border rounded px-2 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="Limite Crédito (R$)"
              value={form.limite_credito}
              onChange={(e) => atualizarCampo('limite_credito', Number(e.target.value))}
              className="border rounded px-2 py-1.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-[#6ca843] text-white font-bold py-2 rounded hover:bg-[#628d3d]"
          >
            SALVAR CLIENTE
          </button>
        </form>

        {/* Listagem + Histórico */}
        <div className="bg-white p-4 rounded shadow space-y-3">
          <h3 className="font-bold text-[#628d3d] border-b pb-2">
            CARTEIRA DE CLIENTES ({clientesFiltrados.length})
          </h3>
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Filtrar por nome ou CNPJ..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 border rounded text-sm"
            />
          </div>

          <div className="max-h-96 overflow-y-auto divide-y">
            {clientesFiltrados.map((c) => (
              <div key={c.id} className="py-2.5 flex justify-between items-start gap-2">
                <div>
                  <p className="font-bold text-sm text-gray-800">{c.razao_social}</p>
                  <p className="text-xs text-gray-500">
                    {c.cnpj_cpf} • {c.cidade}/{c.uf}
                  </p>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                      c.sincronizado ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {c.sincronizado ? 'Sincronizado' : 'Pendente Sync'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => abrirHistorico(c)}
                  className="bg-[#628d3d] text-white text-xs px-2.5 py-1.5 rounded flex items-center gap-1 hover:bg-[#6ca843]"
                >
                  <History className="w-3.5 h-3.5" /> Histórico
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal Histórico de Compras */}
      {historicoModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-4 space-y-3">
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-bold text-[#628d3d]">
                Histórico: {historicoModal.cliente.razao_social}
              </h4>
              <button
                type="button"
                onClick={() => setHistoricoModal(null)}
                className="text-sm font-bold text-gray-500 hover:text-gray-700"
              >
                Fechar
              </button>
            </div>
            {historicoModal.pedidos.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                Nenhuma compra registrada para este cliente.
              </p>
            ) : (
              <div className="divide-y max-h-72 overflow-y-auto">
                {historicoModal.pedidos.map((p) => (
                  <div key={p.id} className="py-2 flex justify-between text-sm">
                    <div>
                      <span className="font-bold">Pedido #{p.id}</span>
                      <p className="text-xs text-gray-500">
                        {formatarData(p.data_emissao, true)} • {p.qtd_itens} itens
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#628d3d]">{formatarMoeda(p.valor_total)}</p>
                      <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded">{p.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 2. MÓDULO PEDIDOS (EMISSÃO + IMPOSTOS + BARCODE) ==================== */
export function ModuloPedidos() {
  const [clientes] = useState(() => Route_db.listarClientes());
  const [produtos, setProdutos] = useState(() => Route_db.listarProdutos());
  const [representantes] = useState(() => Route_db.listarRepresentantes());

  const [clienteId, setClienteId] = useState('');
  const [repId, setRepId] = useState(() => representantes[0]?.id || 1);
  const [produtoSelId, setProdutoSelId] = useState('');
  const [qtd, setQtd] = useState(1);
  const [itens, setItens] = useState([]);
  const [obs, setObs] = useState('');

  const [scannerAberto, setScannerAberto] = useState(false);
  const [feedback, setFeedback] = useState({ tipo: '', texto: '' });

  const adicionarItem = (produtoObj, quantidade = 1) => {
    setFeedback({ tipo: '', texto: '' });
    if (!produtoObj) return;

    const existenteIdx = itens.findIndex((i) => i.produto.id === produtoObj.id);
    const novaQtd =
      existenteIdx >= 0 ? itens[existenteIdx].quantidade + Number(quantidade) : Number(quantidade);

    if (novaQtd > produtoObj.estoque_atual) {
      setFeedback({
        tipo: 'erro',
        texto: `Estoque insuficiente! Disponível: ${produtoObj.estoque_atual}`,
      });
      return;
    }

    if (existenteIdx >= 0) {
      const copia = [...itens];
      copia[existenteIdx] = new ItemPedido({ produto: produtoObj, quantidade: novaQtd });
      setItens(copia);
    } else {
      setItens((prev) => [...prev, new ItemPedido({ produto: produtoObj, quantidade: novaQtd })]);
    }
  };

  const handleCodigoBarras = (codigo) => {
    setScannerAberto(false);
    const prod = Route_db.buscarProdutoPorCodigoBarras(codigo);

    if (!prod) {
      setFeedback({ tipo: 'erro', texto: `Produto não encontrado para o código: ${codigo}` });
      return;
    }

    adicionarItem(prod, 1);
    setFeedback({ tipo: 'ok', texto: `Adicionado via leitor: ${prod.nome}` });
  };

  const removerItem = (idProd) => {
    setItens((prev) => prev.filter((i) => i.produto.id !== idProd));
  };

  const pedidoAtual = useMemo(
    () =>
      new Pedidos({
        cliente_id: Number(clienteId),
        representante_id: Number(repId),
        observacoes: obs,
        itens,
      }),
    [clienteId, repId, obs, itens]
  );

  const finalizar = () => {
    if (!clienteId) {
      setFeedback({ tipo: 'erro', texto: 'Selecione um cliente antes de finalizar o pedido.' });
      return;
    }
    if (itens.length === 0) {
      setFeedback({ tipo: 'erro', texto: 'Adicione pelo menos um item ao pedido.' });
      return;
    }

    try {
      const idGerado = Route_db.finalizarPedido(pedidoAtual);
      setItens([]);
      setObs('');
      setProdutos(Route_db.listarProdutos());
      setFeedback({
        tipo: 'ok',
        texto: `Pedido #${idGerado} finalizado com baixa automática de estoque!`,
      });
    } catch (err) {
      setFeedback({ tipo: 'erro', texto: err.message });
    }
  };

  return (
    <div className="space-y-4">
      {scannerAberto && (
        <LeitorCodigoBarrasModal
          onDetected={handleCodigoBarras}
          onClose={() => setScannerAberto(false)}
        />
      )}

      <FeedbackAlert feedback={feedback} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Cabeçalho e Seleção de Itens */}
        <div className="bg-white p-4 rounded shadow space-y-3">
          <div className="flex justify-between items-center border-b pb-2">
            <h3 className="font-bold text-[#628d3d] flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" /> NOVO PEDIDO
            </h3>
            <button
              type="button"
              onClick={() => setScannerAberto(true)}
              className="bg-[#628d3d] text-white text-xs px-2.5 py-1.5 rounded font-bold flex items-center gap-1 hover:bg-[#6ca843]"
            >
              <Barcode className="w-3.5 h-3.5" /> Ler Barras
            </button>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-600">CLIENTE *</label>
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="w-full border rounded px-2 py-2 text-sm mt-1"
            >
              <option value="">-- Selecione o Cliente --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razao_social} ({c.cnpj_cpf})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-600">REPRESENTANTE</label>
            <select
              value={repId}
              onChange={(e) => setRepId(e.target.value)}
              className="w-full border rounded px-2 py-2 text-sm mt-1"
            >
              {representantes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.codigo} - {r.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t">
            <label className="text-xs font-bold text-gray-600">ADICIONAR PRODUTO</label>
            <select
              value={produtoSelId}
              onChange={(e) => setProdutoSelId(e.target.value)}
              className="w-full border rounded px-2 py-2 text-sm"
            >
              <option value="">-- Escolha um Produto --</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} | {formatarMoeda(p.preco_venda)} (Est: {p.estoque_atual})
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={qtd}
                onChange={(e) => setQtd(e.target.value)}
                className="w-24 border rounded px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const prod = produtos.find((x) => x.id === Number(produtoSelId));
                  adicionarItem(prod, qtd);
                }}
                className="flex-1 bg-[#6ca843] text-white font-bold py-1.5 rounded text-sm flex items-center justify-center gap-1 hover:bg-[#628d3d]"
              >
                <Plus className="w-4 h-4" /> Inserir Item
              </button>
            </div>
          </div>

          <textarea
            rows="2"
            placeholder="Observações do pedido..."
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
        </div>

        {/* Carrinho + Resumo Tributário (ICMS / IBS+CBS / IS) */}
        <div className="bg-white p-4 rounded shadow flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h3 className="font-bold text-[#628d3d] border-b pb-2">
              ITENS DO CARRINHO ({itens.length})
            </h3>

            {itens.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">
                Nenhum item adicionado ao pedido.
              </p>
            ) : (
              <div className="divide-y max-h-64 overflow-y-auto">
                {itens.map((item) => (
                  <div key={item.produto.id} className="py-2 flex justify-between items-center gap-2">
                    <div>
                      <p className="font-bold text-sm text-gray-800">{item.produto.nome}</p>
                      <p className="text-[11px] text-gray-500">
                        {item.quantidade}x {formatarMoeda(item.preco_unitario)} | ICMS:{' '}
                        {formatarMoeda(item.valorIcms)} | IBS/CBS:{' '}
                        {formatarMoeda(item.valorIbsCbs)} | IS: {formatarMoeda(item.valorIs)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-sm text-[#628d3d]">
                        {formatarMoeda(item.subtotalLiquido)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removerItem(item.produto.id)}
                        className="text-red-500 hover:text-red-700"
                        title="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal Produtos:</span>
              <span>{formatarMoeda(pedidoAtual.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Total Tributos (ICMS / IBS+CBS / IS):</span>
              <span>{formatarMoeda(pedidoAtual.totalImpostos)}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-[#628d3d] pt-1 border-t">
              <span>TOTAL DO PEDIDO:</span>
              <span>{formatarMoeda(pedidoAtual.valorTotal)}</span>
            </div>
            <button
              type="button"
              onClick={finalizar}
              className="w-full mt-2 bg-[#6ca843] text-white font-bold py-2.5 rounded hover:bg-[#628d3d]"
            >
              FINALIZAR PEDIDO
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. MÓDULO PRODUTOS (COM CARROSSEL DE FOTOS) ==================== */
export function ModuloProdutos() {
  const [produtos] = useState(() => Route_db.listarProdutos());
  const [filtro, setFiltro] = useState('');

  const listaFiltrada = useMemo(() => {
    const termo = filtro.toLowerCase();
    return produtos.filter(
      (p) =>
        p.nome?.toLowerCase().includes(termo) ||
        p.codigo_barras?.includes(filtro)
    );
  }, [produtos, filtro]);

  return (
    <div className="space-y-4">
      <div className="bg-white p-3 rounded shadow flex items-center gap-2">
        <Search className="w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar produto por descrição ou EAN..."
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          className="w-full text-sm focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {listaFiltrada.map((p) => (
          <div key={p.id} className="bg-white p-4 rounded shadow space-y-2">
            <CarrosselProduto fotos={p.fotos} nome={p.nome} />
            <div className="flex justify-between items-start gap-2 pt-1">
              <h4 className="font-bold text-sm text-gray-800">{p.nome}</h4>
              <span className="font-bold text-sm text-[#628d3d] shrink-0">
                {formatarMoeda(p.preco_venda)}
              </span>
            </div>
            <p className="text-xs text-gray-600">{p.descricao}</p>
            <div className="flex justify-between text-xs text-gray-500 pt-1 border-t">
              <span>EAN: {p.codigo_barras}</span>
              <span className="font-bold">Estoque: {p.estoque_atual} un</span>
            </div>
            <p className="text-[11px] bg-gray-50 p-1.5 rounded text-gray-600">
              Alíquotas: ICMS {p.aliq_icms}% | IBS {p.aliq_ibs}% | CBS {p.aliq_cbs}% | IS {p.aliq_is}%
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 4. DEMAIS MÓDULOS DO GRID ==================== */
export function ModuloRepresentantes() {
  const [reps] = useState(() => Route_db.listarRepresentantes());

  return (
    <div className="bg-white p-4 rounded shadow space-y-3">
      <h3 className="font-bold text-[#628d3d] border-b pb-2">REPRESENTANTES VINCULADOS</h3>
      <div className="divide-y">
        {reps.map((r) => (
          <div key={r.id} className="py-2.5 flex justify-between items-center text-sm">
            <div>
              <p className="font-bold text-gray-800">
                {r.codigo} - {r.nome}
              </p>
              <p className="text-xs text-gray-500">
                {r.email} | {r.telefone}
              </p>
            </div>
            <span className="text-xs font-bold bg-green-100 text-[#628d3d] px-2 py-1 rounded">
              Comissão Padrão: {r.percentual_comissao}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ModuloConsultas() {
  const [pedidos] = useState(() => Route_db.listarPedidos());

  const { totalVendido, pendentesSync } = useMemo(
    () => ({
      totalVendido: pedidos.reduce((acc, p) => acc + Number(p.valor_total || 0), 0),
      pendentesSync: pedidos.filter((p) => p.sincronizado === 0).length,
    }),
    [pedidos]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <p className="text-xs text-gray-500 font-bold">TOTAL VENDIDO (LOCAL)</p>
          <p className="text-xl font-bold text-[#628d3d]">{formatarMoeda(totalVendido)}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <p className="text-xs text-gray-500 font-bold">QTD. PEDIDOS</p>
          <p className="text-xl font-bold text-gray-800">{pedidos.length}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <p className="text-xs text-gray-500 font-bold">AGUARDANDO SINCRONIZAÇÃO</p>
          <p className="text-xl font-bold text-amber-600">{pendentesSync}</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded shadow space-y-2">
        <h3 className="font-bold text-[#628d3d] border-b pb-2">ÚLTIMOS PEDIDOS EMITIDOS</h3>
        <div className="divide-y max-h-80 overflow-y-auto">
          {pedidos.map((p) => (
            <div key={p.id} className="py-2 flex justify-between text-sm">
              <span>
                Pedido #{p.id} • {formatarData(p.data_emissao)}
              </span>
              <span className="font-bold text-[#628d3d]">{formatarMoeda(p.valor_total)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ModuloComunicacao() {
  const [apiUrl, setApiUrl] = useState('192.168.10');
  const [status, setStatus] = useState('');
  const [syncAuto, setSyncAuto] = useState(false);

  const executarSync = useCallback(async () => {
    setStatus('Sincronizando com a retaguarda...');
    try {
      const res = await Route_db.sincronizarComRetaguarda(apiUrl);
      setStatus(
        `Sucesso! ${res.pedidosEnviados} pedido(s) e ${res.clientesEnviados} cliente(s) enviados.`
      );
    } catch (err) {
      setStatus(`Aviso Offline: ${err.message}`);
    }
  }, [apiUrl]);

  useEffect(() => {
    if (!syncAuto) return;
    const timer = setInterval(executarSync, 60000);
    return () => clearInterval(timer);
  }, [syncAuto, executarSync]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white p-4 rounded shadow space-y-3">
        <h3 className="font-bold text-[#628d3d] border-b pb-2 flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> SINCRONIZAÇÃO RETAGUARDA
        </h3>
        <div>
          <label className="text-xs font-bold text-gray-600">SERVIDOR POSTGRESQL / API</label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-sm mt-1"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={syncAuto}
            onChange={(e) => setSyncAuto(e.target.checked)}
          />
          Sincronização automática a cada 60 segundos
        </label>
        <button
          type="button"
          onClick={executarSync}
          className="w-full bg-[#6ca843] text-white font-bold py-2 rounded flex items-center justify-center gap-2 hover:bg-[#628d3d]"
        >
          <Send className="w-4 h-4" /> SINCRONIZAR AGORA
        </button>
        {status && <p className="text-xs bg-gray-100 p-2 rounded text-gray-700">{status}</p>}
      </div>

      <div className="bg-white p-4 rounded shadow space-y-3">
        <h3 className="font-bold text-[#628d3d] border-b pb-2 flex items-center gap-2">
          <Package className="w-4 h-4" /> BACKUP SQLITE LOCAL
        </h3>
        <p className="text-xs text-gray-600">
          Exporte o banco de dados SQLite embarcado no navegador para auditoria externa ou
          contingência física.
        </p>
        <button
          type="button"
          onClick={() => Route_db.exportSqliteFile()}
          className="w-full bg-[#628d3d] text-white font-bold py-2 rounded flex items-center justify-center gap-2 hover:bg-[#6ca843]"
        >
          <Download className="w-4 h-4" /> BAIXAR ARQUIVO .SQLITE
        </button>
      </div>
    </div>
  );
}

export function ModuloMensagens() {
  const [mensagens] = useState(() => Route_db.listarMensagens());

  return (
    <div className="bg-white p-4 rounded shadow space-y-3">
      <h3 className="font-bold text-[#628d3d] border-b pb-2">COMUNICADOS DA RETAGUARDA</h3>
      <div className="divide-y">
        {mensagens.map((m) => (
          <div key={m.id} className="py-2.5 space-y-1">
            <div className="flex justify-between text-xs text-gray-500">
              <span className="font-bold">{m.remetente}</span>
              <span>{formatarData(m.criado_em)}</span>
            </div>
            <p className="font-bold text-sm text-gray-800">{m.titulo}</p>
            <p className="text-xs text-gray-600">{m.conteudo}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ModuloFerramentas() {
  const resetar = () => {
    if (window.confirm('Deseja apagar todos os dados locais e restaurar o banco inicial?')) {
      Route_db.resetDatabase();
      window.location.reload();
    }
  };

  return (
    <div className="bg-white p-4 rounded shadow space-y-3">
      <h3 className="font-bold text-[#628d3d] border-b pb-2">MANUTENÇÃO DO BANCO LOCAL</h3>
      <p className="text-xs text-gray-600">
        Utilize esta ferramenta caso precise limpar o cache do SQLite (localStorage) e recarregar a
        carga inicial.
      </p>
      <button
        type="button"
        onClick={resetar}
        className="bg-red-600 text-white text-xs font-bold px-4 py-2 rounded hover:bg-red-700"
      >
        RESETAR BANCO DE DADOS LOCAL
      </button>
    </div>
  );
}

export function ModuloInformacoes() {
  return (
    <div className="bg-white p-4 rounded shadow space-y-2 text-sm text-gray-700">
      <h3 className="font-bold text-[#628d3d] border-b pb-2">SOBRE O SISTEMA</h3>
      <p>
        <strong>Aplicação:</strong> Pedido de Venda — Força de Vendas Offline-First
      </p>
      <p>
        <strong>Desenvolvedora:</strong> MFS TECH
      </p>
      <p>
        <strong>Motor Local:</strong> SQLite WebAssembly (sql.js) com persistência local
      </p>
      <p>
        <strong>Conformidade Tributária:</strong> Cálculo preparado para ICMS, IBS, CBS e Imposto
        Seletivo (IS)
      </p>
    </div>
  );
}
