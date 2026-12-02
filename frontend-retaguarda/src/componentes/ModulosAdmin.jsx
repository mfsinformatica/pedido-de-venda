import React, { useState, useEffect } from 'react';
import { PackagePlus, ArrowUpDown, DollarSign, Send, CheckCircle } from 'lucide-react';
import { api } from '../services/api';
import { SecurityGuard } from '../security/SecurityGuard';

/* ==================== 1. MÓDULO ESTOQUE ==================== */
export function ModuloEstoque() {
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [novaCat, setNovaCat] = useState('');
  const [msg, setMsg] = useState('');

  const [prodForm, setProdForm] = useState({
    codigo_barras: '', nome: '', descricao: '', categoria_id: '',
    preco_venda: '', estoque_atual: 0, aliq_icms: 18, aliq_ibs: 0.1, aliq_cbs: 0.9, aliq_is: 0, imagemUrl: ''
  });

  const [movForm, setMovForm] = useState({
    produto_id: '', tipo: 'ENTRADA', quantidade: 1, motivo: ''
  });

  const carregarTudo = async () => {
    const [resProd, resCat, resMov] = await Promise.all([
      api.get('/admin/produtos'),
      api.get('/admin/categorias'),
      api.get('/admin/estoque/movimentacoes'),
    ]);
    setProdutos(resProd.data);
    setCategorias(resCat.data);
    setMovimentacoes(resMov.data);
  };

  useEffect(() => { carregarTudo(); }, []);

  const criarCategoria = async (e) => {
    e.preventDefault();
    if (!novaCat.trim()) return;
    await api.post('/admin/categorias', { nome: SecurityGuard.sanitizeInput(novaCat) });
    setNovaCat('');
    carregarTudo();
    setMsg('Categoria cadastrada com sucesso.');
  };

  const criarProduto = async (e) => {
    e.preventDefault();
    await api.post('/admin/produtos', {
      ...prodForm,
      nome: SecurityGuard.sanitizeInput(prodForm.nome),
      descricao: SecurityGuard.sanitizeInput(prodForm.descricao),
      imagens: prodForm.imagemUrl ? [prodForm.imagemUrl.trim()] : [],
    });
    setProdForm({
      codigo_barras: '', nome: '', descricao: '', categoria_id: '',
      preco_venda: '', estoque_atual: 0, aliq_icms: 18, aliq_ibs: 0.1, aliq_cbs: 0.9, aliq_is: 0, imagemUrl: ''
    });
    carregarTudo();
    setMsg('Produto cadastrado e disponível para sincronização.');
  };

  const registrarMovimento = async (e) => {
    e.preventDefault();
    await api.post('/admin/estoque/movimentar', movForm);
    setMovForm({ produto_id: '', tipo: 'ENTRADA', quantidade: 1, motivo: '' });
    carregarTudo();
    setMsg('Movimentação de estoque registrada.');
  };

  return (
    <div className="space-y-6">
      {msg && <div className="bg-green-100 text-green-800 p-3 rounded text-sm font-medium">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cadastro de Produto + Categoria */}
        <form onSubmit={criarProduto} className="bg-white p-4 rounded shadow space-y-3">
          <h3 className="font-bold text-[#628d3d] border-b pb-2 flex items-center gap-2">
            <PackagePlus className="w-4 h-4" /> CADASTRAR PRODUTO
          </h3>

          <input
            required
            placeholder="Código de Barras (EAN)"
            value={prodForm.codigo_barras}
            onChange={(e) => setProdForm({ ...prodForm, codigo_barras: e.target.value })}
            className="w-full border rounded px-2.5 py-1.5 text-sm"
          />
          <input
            required
            placeholder="Nome do Produto *"
            value={prodForm.nome}
            onChange={(e) => setProdForm({ ...prodForm, nome: e.target.value })}
            className="w-full border rounded px-2.5 py-1.5 text-sm"
          />
          <select
            value={prodForm.categoria_id}
            onChange={(e) => setProdForm({ ...prodForm, categoria_id: e.target.value })}
            className="w-full border rounded px-2.5 py-1.5 text-sm"
          >
            <option value="">-- Categoria --</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Preço Venda (R$)"
              value={prodForm.preco_venda}
              onChange={(e) => setProdForm({ ...prodForm, preco_venda: e.target.value })}
              className="border rounded px-2.5 py-1.5 text-sm"
            />
            <input
              type="number"
              placeholder="Estoque Inicial"
              value={prodForm.estoque_atual}
              onChange={(e) => setProdForm({ ...prodForm, estoque_atual: e.target.value })}
              className="border rounded px-2.5 py-1.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-xs">
            <div>
              <label className="text-gray-500">ICMS %</label>
              <input type="number" step="0.01" value={prodForm.aliq_icms} onChange={(e) => setProdForm({ ...prodForm, aliq_icms: e.target.value })} className="w-full border rounded px-1.5 py-1" />
            </div>
            <div>
              <label className="text-gray-500">IBS %</label>
              <input type="number" step="0.01" value={prodForm.aliq_ibs} onChange={(e) => setProdForm({ ...prodForm, aliq_ibs: e.target.value })} className="w-full border rounded px-1.5 py-1" />
            </div>
            <div>
              <label className="text-gray-500">CBS %</label>
              <input type="number" step="0.01" value={prodForm.aliq_cbs} onChange={(e) => setProdForm({ ...prodForm, aliq_cbs: e.target.value })} className="w-full border rounded px-1.5 py-1" />
            </div>
            <div>
              <label className="text-gray-500">IS %</label>
              <input type="number" step="0.01" value={prodForm.aliq_is} onChange={(e) => setProdForm({ ...prodForm, aliq_is: e.target.value })} className="w-full border rounded px-1.5 py-1" />
            </div>
          </div>

          <input
            placeholder="URL da Foto do Produto"
            value={prodForm.imagemUrl}
            onChange={(e) => setProdForm({ ...prodForm, imagemUrl: e.target.value })}
            className="w-full border rounded px-2.5 py-1.5 text-sm"
          />

          <button type="submit" className="w-full bg-[#6ca843] text-white font-bold py-2 rounded hover:bg-[#628d3d]">
            SALVAR PRODUTO
          </button>
        </form>

        {/* Movimentação de Estoque + Nova Categoria */}
        <div className="space-y-4">
          <form onSubmit={registrarMovimento} className="bg-white p-4 rounded shadow space-y-3">
            <h3 className="font-bold text-[#628d3d] border-b pb-2 flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4" /> MOVIMENTAÇÃO DE ESTOQUE
            </h3>
            <select
              required
              value={movForm.produto_id}
              onChange={(e) => setMovForm({ ...movForm, produto_id: e.target.value })}
              className="w-full border rounded px-2.5 py-1.5 text-sm"
            >
              <option value="">-- Selecione o Produto --</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>{p.nome} (Atual: {p.estoque_atual})</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={movForm.tipo}
                onChange={(e) => setMovForm({ ...movForm, tipo: e.target.value })}
                className="border rounded px-2.5 py-1.5 text-sm"
              >
                <option value="ENTRADA">ENTRADA (+)</option>
                <option value="SAIDA">SAÍDA (-)</option>
              </select>
              <input
                type="number"
                min="1"
                required
                value={movForm.quantidade}
                onChange={(e) => setMovForm({ ...movForm, quantidade: e.target.value })}
                className="border rounded px-2.5 py-1.5 text-sm"
              />
            </div>
            <input
              placeholder="Motivo (Ex: Nota Fiscal Compra 402)"
              value={movForm.motivo}
              onChange={(e) => setMovForm({ ...movForm, motivo: e.target.value })}
              className="w-full border rounded px-2.5 py-1.5 text-sm"
            />
            <button type="submit" className="w-full bg-[#628d3d] text-white font-bold py-2 rounded hover:bg-[#6ca843]">
              REGISTRAR MOVIMENTO
            </button>
          </form>

          <form onSubmit={criarCategoria} className="bg-white p-4 rounded shadow space-y-2">
            <h4 className="font-bold text-xs text-[#628d3d]">NOVA CATEGORIA</h4>
            <div className="flex gap-2">
              <input
                placeholder="Nome da categoria"
                value={novaCat}
                onChange={(e) => setNovaCat(e.target.value)}
                className="flex-1 border rounded px-2.5 py-1.5 text-sm"
              />
              <button type="submit" className="bg-[#6ca843] text-white px-3 rounded text-xs font-bold">
                Criar
              </button>
            </div>
          </form>
        </div>

        {/* Relatório de Posição de Estoque e Histórico */}
        <div className="bg-white p-4 rounded shadow space-y-3">
          <h3 className="font-bold text-[#628d3d] border-b pb-2">RELATÓRIO DE ESTOQUE</h3>
          <div className="max-h-52 overflow-y-auto divide-y text-xs">
            {produtos.map((p) => (
              <div key={p.id} className="py-2 flex justify-between">
                <span>{p.nome}</span>
                <span className={`font-bold ${Number(p.estoque_atual) <= 10 ? 'text-red-600' : 'text-[#628d3d]'}`}>
                  {p.estoque_atual} un
                </span>
              </div>
            ))}
          </div>


ÚLTIMAS MOVIMENTAÇÕES

{movimentacoes.map((m) => (

	{m.produto_nome} ({m.motivo})
             <span className={m.tipo === 'ENTRADA' ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
        {m.tipo === 'ENTRADA' ? '+' : '-'}{m.quantidade}
        )
)}


);
}
/* ==================== 2. MÓDULO FINANCEIRO (PEDIDOS E COMISSÕES) ==================== */
export function ModuloFinanceiro() {
const [pedidos, setPedidos] = useState([]);
const carregar = async () => {
const res = await api.get('/admin/pedidos');
setPedidos(res.data);
};
useEffect(() => { carregar(); }, []);
const alterarStatus = async (id, status) => {
await api.patch(/admin/pedidos/${id}/status, { status });
carregar();
};
const totalFaturado = pedidos
.filter((p) => p.status !== 'CANCELADO')
.reduce((acc, p) => acc + Number(p.valor_total), 0);
const totalComissoes = pedidos
.filter((p) => p.status !== 'CANCELADO')
.reduce((acc, p) => acc + Number(p.valor_comissao), 0);
return (


RECEITA BRUTA DE PEDIDOS
R$ {totalFaturado.toFixed(2)}
COMISSÕES A PAGAR
R$ {totalComissoes.toFixed(2)}
 GESTÃO FINANCEIRA DE PEDIDOS E COMISSÕES
{pedidos.map((p) => (
))}

Data	Cliente	Vendedor	Impostos	Total	Comissão	Status
{new Date(p.data_emissao).toLocaleDateString('pt-BR')}
	{p.cliente_nome || Cliente #${p.cliente_id}}	{p.representante_nome || Rep #${p.representante_id}}	R$ {Number(p.total_impostos).toFixed(2)}	R$ {Number(p.valor_total).toFixed(2)}	R$ {Number(p.valor_comissao).toFixed(2)}	

);
}
/* ==================== 3. MÓDULO OPERACIONAL (MENSAGENS AOS VENDEDORES) ==================== */
export function ModuloOperacional() {
const [mensagens, setMensagens] = useState([]);
const [representantes, setRepresentantes] = useState([]);
const [form, setForm] = useState({ destinatario_id: '', titulo: '', conteudo: '' });
const [enviado, setEnviado] = useState(false);
const carregar = async () => {
const [resMsg, resRep] = await Promise.all([
api.get('/admin/mensagens'),
api.get('/admin/representantes'),
]);
setMensagens(resMsg.data);
setRepresentantes(resRep.data);
};
useEffect(() => { carregar(); }, []);
const enviar = async (e) => {
e.preventDefault();
await api.post('/admin/mensagens', {
destinatario_id: form.destinatario_id || null,
titulo: SecurityGuard.sanitizeInput(form.titulo),
conteudo: SecurityGuard.sanitizeInput(form.conteudo),
});
setForm({ destinatario_id: '', titulo: '', conteudo: '' });
setEnviado(true);
carregar();
setTimeout(() => setEnviado(false), 3000);
};
return (



 ENVIAR COMUNICADO AOS VENDEDORES
{enviado && (

 Mensagem publicada para sincronização!

)}
<select
value={form.destinatario_id}
onChange={(e) => setForm({ ...form, destinatario_id: e.target.value })}
className="w-full border rounded px-2.5 py-2 text-sm"
>
Todos os Vendedores (Geral)
{representantes.map((r) => (
{r.codigo} - {r.nome}
))}
<input
required
placeholder="Título do Comunicado *"
value={form.titulo}
onChange={(e) => setForm({ ...form, titulo: e.target.value })}
className="w-full border rounded px-2.5 py-2 text-sm"
/>
<textarea
required
rows="4"
placeholder="Escreva a mensagem operacional ou aviso de campanha..."
value={form.conteudo}
onChange={(e) => setForm({ ...form, conteudo: e.target.value })}
className="w-full border rounded px-2.5 py-2 text-sm"
/>
ENVIAR MENSAGEM

HISTÓRICO DE COMUNICADOS

{mensagens.map((m) => (



Para: {m.destinatario_nome || 'Todos os Vendedores'}

{new Date(m.criado_em).toLocaleDateString('pt-BR')}
{m.titulo}
{m.conteudo}
))}

);
}
