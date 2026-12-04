import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  UserPlus,
  History,
  Edit3,
  CheckCircle2,
  Building2,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import { ModuleLayout, ModuleCard } from './ModuleLayout';
import { VendaRepository } from '../repositorios/VendaRepository';
import { SecurityGuard } from '../security/SecurityGuard';

const FORM_INICIAL = {
  id: null,
  cnpj: '',
  razao_social: '',
  nome_fantasia: '',
  uf: '',
  cidade: '',
  endereco: '',
  telefone: '',
};

export function ClientesView({ clientes = [], onVoltar, onAtualizarDados }) {
  const [form, setForm] = useState(FORM_INICIAL);
  const [filtro, setFiltro] = useState('');
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Estado do Histórico de Compras do Cliente selecionado
  const [clienteHistorico, setClienteHistorico] = useState(null);
  const [pedidosHistorico, setPedidosHistorico] = useState([]);

  // Filtra clientes localmente por Razão Social, Nome Fantasia ou CNPJ
  const clientesFiltrados = useMemo(() => {
    const termo = filtro.toLowerCase().trim();
    if (!termo) return clientes;
    return clientes.filter(
      (c) =>
        c.razao_social.toLowerCase().includes(termo) ||
        (c.nome_fantasia && c.nome_fantasia.toLowerCase().includes(termo)) ||
        c.cnpj.includes(termo)
    );
  }, [clientes, filtro]);

  const limparMensagens = () => {
    setErro('');
    setSucesso('');
  };

  // Busca automática na Receita / BrasilAPI pelo CNPJ
  const handleBuscarCNPJ = async () => {
    limparMensagens();
    setBuscandoCnpj(true);
    try {
      const dados = await VendaRepository.buscarDadosCNPJ(form.cnpj);
      setForm((prev) => ({
        ...prev,
        ...dados,
      }));
      setSucesso('Dados cadastrais preenchidos via consulta CNPJ.');
    } catch (e) {
      SecurityGuard.logSecurityEvent('CNPJ_LOOKUP_ERROR', e.message);
      setErro(e.message || 'Não foi possível consultar o CNPJ.');
    } finally {
      setBuscandoCnpj(false);
    }
  };

  // Salva ou atualiza o cliente no SQLite offline
  const handleSalvar = (e) => {
    e.preventDefault();
    limparMensagens();
    try {
      VendaRepository.salvarCliente(form);
      setSucesso(form.id ? 'Cliente atualizado com sucesso!' : 'Cliente cadastrado com sucesso!');
      setForm(FORM_INICIAL);
      if (onAtualizarDados) onAtualizarDados();
    } catch (e) {
      SecurityGuard.logSecurityEvent('CLIENTE_SAVE_ERROR', e.message);
      setErro(e.message || 'Erro ao salvar cliente.');
    }
  };

  const handleEditar = (cliente) => {
    limparMensagens();
    setForm({
      id: cliente.id,
      cnpj: cliente.cnpj,
      razao_social: cliente.razao_social,
      nome_fantasia: cliente.nome_fantasia || '',
      uf: cliente.uf,
      cidade: cliente.cidade || '',
      endereco: cliente.endereco || '',
      telefone: cliente.telefone || '',
    });
  };

  const handleAbrirHistorico = (cliente) => {
    limparMensagens();
    try {
      const lista = VendaRepository.historicoComprasPorCliente(cliente.id);
      setClienteHistorico(cliente);
      setPedidosHistorico(lista);
    } catch (e) {
      setErro('Não foi possível carregar o histórico de compras.');
    }
  };

  return (
    <ModuleLayout
      titulo="Clientes"
      subtitulo={`${clientes.length} cadastrado(s) na base local`}
      icone={Users}
      onVoltar={onVoltar}
      colunas={2}
      acoesHeader={
        form.id && (
          <button
            type="button"
            onClick={() => {
              setForm(FORM_INICIAL);
              limparMensagens();
            }}
            className="bg-mfsLight hover:brightness-110 text-white text-xs font-bold px-2.5 py-1.5 rounded flex items-center gap-1"
          >
            <UserPlus className="w-4 h-4" /> Novo
          </button>
        )
      }
    >
      {/* COLUNA 1: FORMULÁRIO DE CADASTRO / EDIÇÃO + CONSULTA CNPJ */}
      <ModuleCard titulo={form.id ? `Editando Cliente #${form.id}` : 'Novo Cadastro de Cliente'}>
        {erro && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-3 text-xs font-medium">
            {erro}
          </div>
        )}
        {sucesso && (
          <div className="bg-green-100 border border-green-400 text-green-800 px-3 py-2 rounded mb-3 text-xs font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sucesso}</span>
          </div>
        )}

        <form onSubmit={handleSalvar} className="space-y-2.5 text-sm">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">CNPJ *</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="00.000.000/0001-00"
                value={form.cnpj}
                onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                className="border border-gray-300 p-2 rounded flex-1 focus:outline-mfsDark"
                required
              />
              <button
                type="button"
                disabled={buscandoCnpj}
                onClick={handleBuscarCNPJ}
                className="bg-mfsDark hover:brightness-110 disabled:opacity-60 text-white px-3 rounded text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Search className="w-4 h-4" />
                {buscandoCnpj ? 'Buscando...' : 'Consultar'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Razão Social *</label>
            <input
              type="text"
              placeholder="Nome empresarial completo"
              value={form.razao_social}
              onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
              className="border border-gray-300 p-2 rounded w-full focus:outline-mfsDark"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Nome Fantasia</label>
            <input
              type="text"
              placeholder="Nome comercial"
              value={form.nome_fantasia}
              onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })}
              className="border border-gray-300 p-2 rounded w-full focus:outline-mfsDark"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">UF *</label>
              <input
                type="text"
                maxLength={2}
                placeholder="SP"
                value={form.uf}
                onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
                className="border border-gray-300 p-2 rounded w-full uppercase focus:outline-mfsDark"
                required
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1">Cidade</label>
              <input
                type="text"
                placeholder="Município"
                value={form.cidade}
                onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                className="border border-gray-300 p-2 rounded w-full focus:outline-mfsDark"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Endereço</label>
            <input
              type="text"
              placeholder="Logradouro, número e bairro"
              value={form.endereco}
              onChange={(e) => setForm({ ...form, endereco: e.target.value })}
              className="border border-gray-300 p-2 rounded w-full focus:outline-mfsDark"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Telefone</label>
            <input
              type="text"
              placeholder="(00) 00000-0000"
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              className="border border-gray-300 p-2 rounded w-full focus:outline-mfsDark"
            />
          </div>

          <div className="pt-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 bg-mfsLight hover:bg-mfsDark text-white font-bold py-2.5 rounded transition"
            >
              {form.id ? 'ATUALIZAR CLIENTE' : 'SALVAR CLIENTE'}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(FORM_INICIAL)}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold px-3 rounded"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </ModuleCard>

      {/* COLUNA 2: CARTEIRA DE CLIENTES E HISTÓRICO DE COMPRAS */}
      <ModuleCard titulo="Carteira de Clientes">
        {/* Barra de Pesquisa */}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filtrar por nome, fantasia ou CNPJ..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            className="w-full border border-gray-300 rounded pl-9 pr-3 py-1.5 text-sm focus:outline-mfsDark"
          />
        </div>

        {/* Lista de Clientes */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {clientesFiltrados.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-6">
              Nenhum cliente encontrado.
            </p>
          ) : (
            clientesFiltrados.map((c) => (
              <div
                key={c.id}
                className="border border-gray-200 hover:border-mfsDark rounded p-2.5 transition bg-gray-50/60"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-800 text-sm truncate flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-mfsDark shrink-0" />
                      {c.razao_social}
                    </p>
                    {c.nome_fantasia && (
                      <p className="text-xs text-gray-600 truncate">{c.nome_fantasia}</p>
                    )}
                    <p className="text-xs text-gray-500 mt-0.5">CNPJ: {c.cnpj}</p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditar(c)}
                      title="Editar Cadastro"
                      className="p-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAbrirHistorico(c)}
                      title="Ver Histórico de Compras"
                      className="px-2 py-1.5 bg-mfsDark hover:brightness-110 text-white text-xs font-bold rounded flex items-center gap-1"
                    >
                      <History className="w-3.5 h-3.5" /> Histórico
                    </button>
                  </div>
                </div>

                <div className="mt-1.5 pt-1.5 border-t border-gray-200/80 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {c.cidade || 'N/I'} - {c.uf}
                  </span>
                  {c.telefone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {c.telefone}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Painel de Histórico de Compras do Cliente Selecionado */}
        {clienteHistorico && (
          <div className="mt-4 pt-3 border-t-2 border-mfsDark">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-xs font-bold text-mfsDark uppercase truncate">
                Histórico: {clienteHistorico.razao_social}
              </h4>
              <button
                type="button"
                onClick={() => setClienteHistorico(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pedidosHistorico.length === 0 ? (
              <p className="text-xs text-gray-500 bg-gray-100 p-2.5 rounded">
                Este cliente ainda não possui pedidos registrados.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {pedidosHistorico.map((ped) => (
                  <div
                    key={ped.id}
                    className="bg-mfsBg/70 p-2 rounded text-xs flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-gray-800">
                        Pedido #{ped.id} • {new Date(ped.data_emissao).toLocaleDateString('pt-BR')}
                      </p>
                      <p className="text-[11px] text-gray-600">
                        {ped.qtd_itens} item(ns) • Status: <strong>{ped.status}</strong>
                      </p>
                    </div>
                    <span className="font-bold text-mfsDark text-sm">
                      R$ {Number(ped.total_geral).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </ModuleCard>
    </ModuleLayout>
  );
}
