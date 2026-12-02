import React, { useState, useEffect } from 'react';
import {
  Search, Plus, Trash2, Barcode, RefreshCw, Download, CheckCircle,
  AlertCircle, History, Building2, ShoppingCart, Package, Send
} from 'lucide-react';
import { VendaRepository } from '../repositorios/VendaRepository';
import { sqliteService } from '../database/sqliteService';
import { Clientes, ItemPedido, Pedidos } from '../modelos/Entidades';
import { CarrosselProduto, LeitorCodigoBarrasModal } from './WidgetsProduto';

/* ==================== 1. MÓDULO CLIENTES ==================== */
export function ModuloClientes() {
  const [clientes, setClientes] = useState([]);
  const [busca, setBusca] = useState('');
  const [cnpjConsulta, setCnpjConsulta] = useState('');
  const [carregandoCnpj, setCarregandoCnpj] = useState(false);
  const [historicoModal, setHistoricoModal] = useState(null);
  const [msg, setMsg] = useState({ tipo: '', texto: '' });

  const [form, setForm] = useState({
    cnpj_cpf: '', razao_social: '', nome_fantasia: '', cep: '',
    logradouro: '', numero: '', bairro: '', cidade: '', uf: '',
    telefone: '', email: '', limite_credito: 0
  });

  const carregar = () => setClientes(VendaRepository.listarClientes());
  useEffect(() => { carregar(); }, []);

  const buscarCnpj = async () => {
    setMsg({ tipo: '', texto: '' });
    setCarregandoCnpj(true);
    try {
      const dados = await VendaRepository.consultarCnpjExterno(cnpjConsulta);
      setForm({ ...form, ...dados });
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
      VendaRepository.salvarCliente(new Clientes(form));
      setForm({
        cnpj_cpf: '', razao_social: '', nome_fantasia: '', cep: '',
        logradouro: '', numero: '', bairro: '', cidade: '', uf: '',
        telefone: '', email: '', limite_credito: 0
      });
      carregar();
      setMsg({ tipo: 'ok', texto: 'Cliente salvo localmente com sucesso!' });
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err.message });
    }
  };

  const abrirHistorico = (cliente) => {
    const pedidos = VendaRepository.historicoComprasPorCliente(cliente.id);
    setHistoricoModal({ cliente, pedidos });
  };

  const filtrados = clientes.filter(
    (c) =>
      c.razao_social.toLowerCase().includes(busca.toLowerCase()) ||
      c.cnpj_cpf.includes(busca)
  );

  return (
    <div className="space-y-4">
      {msg.texto && (
        <div className={`p-3 rounded text-sm font-medium ${msg.tipo === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {msg.texto}
        </div>
      )}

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
              className="bg-[#628d3d] text-white px-3 py-1.5 rounded text-xs font-bold hover:bg-[#6ca843]"
            >
              {carregandoCnpj ? '...' : 'Buscar CNPJ'}
            </button>
          </div>

          <input
            required
            placeholder="CPF ou CNPJ *"
            value={form.cnpj_cpf}
            onChange={(e) => setForm({ ...form, cnpj_cpf: e.target.value })}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <input
            required
            placeholder="Razão Social *"
            value={form.razao_social}
            onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <input
            placeholder="Nome Fantasia"
            value={form.nome_fantasia}
            onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })}
            className="w-full border rounded px-2 py-1.5 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="Cidade"
              value={form.cidade}
              onChange={(e) => setForm({ ...form, cidade: e.target.value })}
              className="col-span-2 border rounded px-2 py-1.5 text-sm"
            />
            <input
              placeholder="UF"
              maxLength={2}
              value={form.uf}
              onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
              className="border rounded px-2 py-1.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Telefone"
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              className="border rounded px-2 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="Limite Crédito (R$)"
              value={form.limite_credito}
              onChange={(e) => setForm({ ...form, limite_credito: e.target.value })}
              className="border rounded px-2 py-1.5 text-sm"
            />
          </div>

          <button type="submit" className="w-full bg-[#6ca843] text-white font-bold py-2 rounded hover:bg-[#628d3d]">
            SALVAR CLIENTE
          </button>
        </form>

        {/* Listagem + Histórico */}
        <div className="bg-white p-4 rounded shadow space-y-3">
          <h3 className="font-bold text-[#628d3d] border-b pb-2">CARTEIRA DE CLIENTES ({filtrados.length})</h3>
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
            {filtrados.map((c) => (
              <div key={c.id} className="py-2.5 flex justify-between items-start gap-2">
                <div>
                  <p className="font-bold text-sm text-gray-800">{c.razao_social}</p>
                  <p className="text-xs text-gray-500">{c.cnpj_cpf} • {c.cidade}/{c.uf}</p>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${c.sincronizado ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                    {c.sincronizado ? 'Sincronizado' : 'Pendente Sync'}
                  </span>
                </div>
                <button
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
              <h4 className="font-bold text-[#628d3d]">Histórico: {historicoModal.cliente.razao_social}</h4>
              <button onClick={() => setHistoricoModal(null)} className="text-sm font-bold text-gray-500">Fechar</button>
            </div>
            {historicoModal.pedidos.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">Nenhuma compra registrada para este cliente.</p>
            ) : (
              <div className="divide-y max-h-72 overflow-y-auto">
                {historicoModal.pedidos.map((p) => (
                  <div key={p.id} className="py-2 flex justify-between text-sm">
                    <div>
                      <span className="font-bold">Pedido #{p.id}</span>
                      <p className="text-xs text-gray-500">{new Date(p.data_emissao).toLocaleString('pt-BR')} • {p.qtd_itens} itens</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#628d3d]">R$ {Number(p.valor_total).toFixed(2)}</p>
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
  const [clientes] = useState(() => VendaRepository.listarClientes());
  const [produtos, setProdutos] = useState(() => VendaRepository.listarProdutos());
  const [representantes] = useState(() => VendaRepository.listarRepresentantes());

  const [clienteId, setClienteId] = useState('');
  const [repId, setRepId] = useState(representantes[0]?.id || 1);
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
     const novaQtd = existenteIdx >= 0 ? itens[existenteIdx].quantidade + Number(quantidade) : Number(quantidade);

  if (novaQtd > produtoObj.estoque_atual) {
     setFeedback({ tipo: 'erro', texto: Estoque insuficiente! Disponível: ${produtoObj.estoque_atual} });
     return;
     }

  if (existenteIdx >= 0) {
     const copia = [...itens];
     copia[existenteIdx] = new ItemPedido({ produto: produtoObj, quantidade: novaQtd });
     setItens(copia);
     } else {
       setItens([...itens, new ItemPedido({ produto: produtoObj, quantidade: novaQtd })]);
     }
};

     const handleCodigoBarras = (codigo) => {
     setScannerAberto(false);
     const prod = VendaRepository.buscarProdutoPorCodigoBarras(codigo);
     
     if (!prod) {
        setFeedback({ tipo: 'erro', texto: Produto não encontrado para o código: ${codigo} });
        return;
     }

     adicionarItem(prod, 1);
     setFeedback({ tipo: 'ok', texto: Adicionado via leitor: ${prod.nome} });
     };

     const removerItem = (idProd) => {
     setItens(itens.filter((i) => i.produto.id !== idProd));
     };
     
     const pedidoAtual = new Pedidos({
     cliente_id: Number(clienteId),
     representante_id: Number(repId),
     observacoes: obs,
     itens
     });

     const finalizar = () => {
     try {
       const idGerado = VendaRepository.finalizarPedido(pedidoAtual);
       setItens([]);
       setObs('');
       setProdutos(VendaRepository.listarProdutos());
       setFeedback({ tipo: 'ok', texto: Pedido #${idGerado} finalizado com baixa automática de estoque! });
      } catch (err) {
        setFeedback({ tipo: 'erro', texto: err.message });
      }
    };
return (

       {scannerAberto && (
       <LeitorCodigoBarrasModal onDetected={handleCodigoBarras} onClose={() => setScannerAberto(false)} />
       )}
       
       {feedback.texto && (
          <div className={p-3 rounded text-sm font-medium ${feedback.tipo === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}}>
       {feedback.texto}

       )}
 

{/* Cabeçalho e Seleção de Itens */}

NOVO PEDIDO
<button type="button" onClick={() => setScannerAberto(true)}
   className="bg-[#628d3d] text-white text-xs px-2.5 py-1.5 rounded font-bold flex items-center gap-1 hover:bg-[#6ca843]"
>
 Ler Barras

CLIENTE *
<select
value={clienteId}
onChange={(e) => setClienteId(e.target.value)}
className="w-full border rounded px-2 py-2 text-sm mt-1"
>
-- Selecione o Cliente --
{clientes.map((c) => (
{c.razao_social} ({c.cnpj_cpf})
))}

REPRESENTANTE
<select
value={repId}
onChange={(e) => setRepId(e.target.value)}
className="w-full border rounded px-2 py-2 text-sm mt-1"
>
{representantes.map((r) => (
{r.codigo} - {r.nome}
))}

ADICIONAR PRODUTO
<select
value={produtoSelId}
onChange={(e) => setProdutoSelId(e.target.value)}
className="w-full border rounded px-2 py-2 text-sm"
>
-- Escolha um Produto --
{produtos.map((p) => (

{p.nome} | R$ {p.preco_venda.toFixed(2)} (Est: {p.estoque_atual})

))}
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
const p = produtos.find((x) => x.id === Number(produtoSelId));
adicionarItem(p, qtd);
}}
className="flex-1 bg-[#6ca843] text-white font-bold py-1.5 rounded text-sm flex items-center justify-center gap-1 hover:bg-[#628d3d]"
>
 Inserir Item


<textarea
rows="2"
placeholder="Observações do pedido..."
value={obs}
onChange={(e) => setObs(e.target.value)}
className="w-full border rounded px-2 py-1.5 text-sm"
/>
{/* Carrinho + Resumo Tributário (ICMS / IBS+CBS / IS) */}


ITENS DO CARRINHO ({itens.length})
{itens.length === 0 ? (
Nenhum item adicionado ao pedido.
) : (

{itens.map((item) => (

{item.produto.nome}
{item.quantidade}x R\( {item.preco_unitario.toFixed(2)} | ICMS: R\) {item.valorIcms.toFixed(2)} | IBS/CBS: R\( {item.valorIbsCbs.toFixed(2)} | IS: R\) {item.valorIs.toFixed(2)}
R$ {item.subtotalLiquido.toFixed(2)}
<button onClick={() => removerItem(item.produto.id)} className="text-red-500 hover:text-red-700">




))}

)}
Subtotal Produtos:
R$ {pedidoAtual.subtotal.toFixed(2)}


Total Tributos (ICMS / IBS+CBS / IS):
R$ {pedidoAtual.totalImpostos.toFixed(2)}


TOTAL DO PEDIDO:
R$ {pedidoAtual.valorTotal.toFixed(2)}
FINALIZAR PEDIDO





);
}
/* ==================== 3. MÓDULO PRODUTOS (COM CARROSSEL DE FOTOS) ==================== */
export function ModuloProdutos() {
const [produtos] = useState(() => VendaRepository.listarProdutos());
const [filtro, setFiltro] = useState('');
const lista = produtos.filter(
(p) =>
p.nome.toLowerCase().includes(filtro.toLowerCase()) ||
p.codigo_barras.includes(filtro)
);
return (



<input
type="text"
placeholder="Buscar produto por descrição ou EAN..."
value={filtro}
onChange={(e) => setFiltro(e.target.value)}
className="w-full text-sm focus:outline-none"
/>
{lista.map((p) => (





{p.nome}

R$ {p.preco_venda.toFixed(2)}

{p.descricao}
EAN: {p.codigo_barras}
Estoque: {p.estoque_atual} un


Alíquotas: ICMS {p.aliq_icms}% | IBS {p.aliq_ibs}% | CBS {p.aliq_cbs}% | IS {p.aliq_is}%



))}


);
}
/* ==================== 4. DEMAIS MÓDULOS DO GRID ==================== */
export function ModuloRepresentantes() {
const reps = VendaRepository.listarRepresentantes();
return (

REPRESENTANTES VINCULADOS

{reps.map((r) => (
{r.codigo} - {r.nome}
{r.email} | {r.telefone}
Comissão Padrão: {r.percentual_comissao}%
))}


);
}
export function ModuloConsultas() {
const pedidos = sqliteService.queryPrepared('SELECT * FROM pedidos ORDER BY data_emissao DESC');
const totalVendido = pedidos.reduce((acc, p) => acc + Number(p.valor_total), 0);
const pendentesSync = pedidos.filter((p) => p.sincronizado === 0).length;
return (


TOTAL VENDIDO (LOCAL)
R$ {totalVendido.toFixed(2)}
QTD. PEDIDOS
{pedidos.length}
AGUARDANDO SINCRONIZAÇÃO
{pendentesSync}
ÚLTIMOS PEDIDOS EMITIDOS

{pedidos.map((p) => (

Pedido #{p.id} • {new Date(p.data_emissao).toLocaleDateString('pt-BR')}
R$ {Number(p.valor_total).toFixed(2)}

))}



);
}
export function ModuloComunicacao() {
const [apiUrl, setApiUrl] = useState('192.168.10');
const [status, setStatus] = useState('');
const [syncAuto, setSyncAuto] = useState(false);
const executarSync = async () => {
setStatus('Sincronizando com a retaguarda...');
try {
const res = await VendaRepository.sincronizarComRetaguarda(apiUrl);
setStatus(Sucesso! ${res.pedidosEnviados} pedido(s) e ${res.clientesEnviados} cliente(s) enviados.);
} catch (err) {
setStatus(Aviso Offline: ${err.message});
}
};
useEffect(() => {
if (!syncAuto) return;
const timer = setInterval(executarSync, 60000);
return () => clearInterval(timer);
}, [syncAuto, apiUrl]);
return (



 SINCRONIZAÇÃO RETAGUARDA

SERVIDOR POSTGRESQL / API
<input
type="text"
value={apiUrl}
onChange={(e) => setApiUrl(e.target.value)}
className="w-full border rounded px-2 py-1.5 text-sm mt-1"
/>
 SINCRONIZAR AGORA

{status && {status}}
 BACKUP SQLITE LOCAL
Exporte o banco de dados SQLite embarcado no navegador para auditoria externa ou contingência física.
<button
onClick={() => sqliteService.exportSqliteFile()}
className="w-full bg-[#628d3d] text-white font-bold py-2 rounded flex items-center justify-center gap-2 hover:bg-[#6ca843]"
>
 BAIXAR ARQUIVO .SQLITE



);
}
export function ModuloMensagens() {
const mensagens = VendaRepository.listarMensagens();
return (

COMUNICADOS DA RETAGUARDA
{mensagens.map((m) => (


{m.remetente}
{new Date(m.criado_em).toLocaleDateString('pt-BR')}

{m.titulo}
{m.conteudo}
))}

);
}
export function ModuloFerramentas() {
const resetar = () => {
if (window.confirm('Deseja apagar todos os dados locais e restaurar o banco inicial?')) {
sqliteService.resetDatabase();
window.location.reload();
}
};
return (

MANUTENÇÃO DO BANCO LOCAL
Utilize esta ferramenta caso precise limpar o cache do SQLite (localStorage) e recarregar a carga inicial.
RESETAR BANCO DE DADOS LOCAL


);
}
export function ModuloInformacoes() {
return (

SOBRE O SISTEMA
Aplicação: Pedido de Venda — Força de Vendas Offline-First
Desenvolvedora: MFS TECH
Motor Local: SQLite WebAssembly (sql.js) com persistência local
Conformidade Tributária: Cálculo preparado para ICMS, IBS, CBS e Imposto Seletivo (IS)
);
}

