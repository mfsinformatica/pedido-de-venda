import './style/App.css';
import React, { useEffect, useState, useCallback } from "react";
import {
  RefreshCw,
  Download,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Wifi,
  WifiOff,
  FileText,
} from "lucide-react";
import { SecurityGuard } from './security/SecurityGuard';
import { Route_db } from './routes/Routes_db';
import { Login } from './componentes/Login';
import { FormPrincipal } from './componentes/FormPrincipal';
import { ModuleLayout } from './componentes/ModuleLayout';
import { ClientesView } from './componentes/ClientesView';
import { ProdutosView } from './componentes/ProdutosView';
import { PedidosView } from './componentes/PedidosView';

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    SecurityGuard.auditLog(
      "ERRO_CRITICO_UI",
      error?.message || "Falha inesperada capturada pelo boundary"
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#e6e6e6] p-4">
          <div className="bg-white p-6 rounded shadow max-w-md text-center space-y-3 border-t-4 border-amber-600">
            <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
            <h2 className="font-bold text-base text-gray-800">
              Ocorreu uma instabilidade na tela
            </h2>
            <p className="text-xs text-gray-600">
              Por segurança, detalhes técnicos foram ocultados e registrados no log local.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-[#628d3d] hover:brightness-105 text-white px-4 py-2 rounded text-xs font-bold uppercase"
            >
              Reiniciar Aplicação
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [session, setSession] = useState(() => SecurityGuard.validarSession());
  const [home, setHome] = useState("home");
  const [online, setOnline] = useState(navigator.onLine);
  const [autoSync, setAutoSync] = useState(true);
  const [pendenteSyncCount, setPendentesSyncCount] = useState(0);
  const [statusSync, setStatusSync] = useState("");
  const [apiHost, setApiHost] = useState("http://192.168.10.10:3001/api/sync");
  const [clientes, setClientes] = useState([]);

  const [dadosAux, setDadosAux] = useState({
    // representantes: [],
    mensagens: [],
    logs: [],
    resumo: { total: 0, qtd: 0 },
  });

  const carregarClientes = useCallback(async () => {
    try {
      const lista = await Route_db.listarClientes();
      setClientes(Array.isArray(lista) ? lista : []);
    } catch (err) {
      SecurityGuard.auditLog("ERRO", err?.message || "Falha ao listar clientes");
    }
  }, []);

  const getDadosParaSync = useCallback(async () => {
    try {
      const db = await getDatabase();

      const pendido_pendente = db.exec("SELECT COUNT(*) FROM pedidos WHERE status = 'NOVO'");
      setPendentesSyncCount(pendido_pendente.length ? pendido_pendente[0].values[0][0] : 0);

      const total_pedido = db.exec("SELECT COUNT(*), COALESCE(SUM(valor_total), 0) FROM pedidos");

      // const lstRepresentante = await VendaRepository.listarRepresentantes();

      const msgRes = db.exec("SELECT * FROM mensagens ORDER BY criado_em DESC");
      const mensagens = msgRes.length
        ? msgRes[0].values.map((v) =>
          Object.fromEntries(msgRes[0].columns.map((c, i) => [c, v[i]]))
        )
        : [];

      const logs = JSON.parse(localStorage.getItem("mfs_audit_logs") || "[]");

      setDadosAux({
        //   representantes: lstRepresentante,
        mensagens,
        logs,
        resumo: {
          qtd: total_pedido.length ? total_pedido[0].values[0][0] : 0,
          total: total_pedido.length ? total_pedido[0].values[0][1] : 0,
        },
      });
    } catch (err) {
      SecurityGuard.auditLog("ERRO", err?.message || "Falha ao obter dados para sincronização");
    }
  }, []);

  const executarSincronizacao = useCallback(
    async (silencioso = false) => {

      if (import.meta.env.DEV) {
        console.log("Iniciando sincronização com a retaguarda...");
      }

      if (!navigator.onLine) {
        if (!silencioso) setStatusSync("Dispositivo offline. Os pedidos permanecem salvos localmente.");
        return;
      }
      if (!silencioso) setStatusSync("Sincronizando com a retaguarda...");
      try {
        const res = await Route_db.sincronizarComRetaguarda(apiHost);
        await getDadosParaSync();
        if (res.sincronizados > 0) {
          SecurityGuard.auditLog("SYNC_SUCESSO", `${res.sincronizados} pedido(s) sincronizado(s).`);
          setStatusSync(`Sincronizado! ${res.sincronizados} pedido(s) enviado(s) com sucesso.`);
        } else if (!silencioso) {
          setStatusSync("Nenhum pedido pendente de envio.");
        }
      } catch (err) {
        if (!silencioso) setStatusSync(`Falha na sincronização: ${err.message}`);
      }
    },
    [apiHost, getDadosParaSync]
  );

  useEffect(() => {
  if (!session) return;
  carregarClientes();
  }, [session, home, carregarClientes]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      if (autoSync && session) executarSincronizacao(true);
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [autoSync, session, executarSincronizacao]);

  useEffect(() => {
    if (!session) return;
    getDadosParaSync();

    if (import.meta.env.DEV) {
      console.log("Iniciando monitoramento de sincronização automática a cada 60s...");
    }

    if (!autoSync) return;
    const interval = setInterval(() => {
      if (navigator.onLine && pendenteSyncCount > 0) {
        executarSincronizacao(true);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [session, home, autoSync, pendenteSyncCount, getDadosParaSync, executarSincronizacao]);

  function handleLogout() {
    SecurityGuard.auditLog("LOGOUT", `Sessão encerrada por ${session?.username || "usuário"}`);
    sessionStorage.removeItem("mfs_session");
    setSession(false);
    setHome("home");
  }

  if (!session) {
    return (
      <GlobalErrorBoundary>
        <Login onLoginSuccess={(s) => setSession(s)} />
      </GlobalErrorBoundary>
    );
  }

  if (home === "home") {
    return (
      <GlobalErrorBoundary>
        <FormPrincipal
          session={session}
          onNavigate={setHome}
          onLogout={handleLogout}
          pendentesCount={pendenteSyncCount}
        />
      </GlobalErrorBoundary>
    );
  }

  const titulos = {
    clientes: "Clientes",
    pedidos: "Emissão de Pedidos",
    produtos: "Catálogo de Produtos",
    representantes: "Representantes",
    consultas: "Consultas Gerenciais",
    comunicacao: "Comunicação & Sincronização",
    mensagens: "Mensagens Internas",
    ferramentas: "Ferramentas & Auditoria",
    informacoes: "Informações do Sistema",
  };

  return (
    <GlobalErrorBoundary>
      <ModuleLayout
        title={titulos[home] || "Pedido de Venda"}
        onBack={() => setHome("home")}
        onNavigate={setHome}
        onLogout={handleLogout}
      >

        {home === "clientes" && (
          <ClientesView
            clientes={clientes}
            onAtualizarDados={carregarClientes}
            onVoltar={() => setHome("home")}
            onNavigate={setHome}
            onLogout={handleLogout}
          />
        )}

        {home === "produtos" && 
          <ProdutosView 
          onVoltar={() => setHome("home")}
          onNavigate={setHome}
          onLogout={handleLogout}
          />}
          
        {home === "pedidos" && (
          <PedidosView
            onPedidoSalvo={async () => {
              await getDadosParaSync();
              if (autoSync) executarSincronizacao(true);
            }}
          />
        )}

        {home === "representantes" && (
          <div className="bg-white rounded shadow p-4 space-y-2 text-xs">
            <h2 className="font-bold text-sm text-[#628d3d] uppercase border-b pb-2">
              Representantes Cadastrados
            </h2>
            {dadosAux.representantes.map((r) => (
              <div key={r.id} className="p-3 border rounded flex justify-between items-center">
                <span className="font-bold text-gray-800">
                  {r.codigo} - {r.nome}
                </span>
                <span className="bg-[#6ca843]/15 text-[#628d3d] px-2.5 py-1 rounded font-bold">
                  Comissão: {r.percentual_comissao}%
                </span>
              </div>
            ))}
          </div>
        )}

        {home === "consultas" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-center">
            <div className="bg-white p-6 rounded shadow border-t-4 border-[#6ca843]">
              <p className="text-xs uppercase font-bold text-gray-500">Pedidos Emitidos (Local)</p>
              <p className="text-3xl font-extrabold text-gray-800 mt-2">{dadosAux.resumo.qtd}</p>
            </div>
            <div className="bg-white p-6 rounded shadow border-t-4 border-[#628d3d]">
              <p className="text-xs uppercase font-bold text-gray-500">Volume Total Vendido</p>
              <p className="text-3xl font-extrabold text-[#628d3d] mt-2">
                R$ {Number(dadosAux.resumo.total).toFixed(2)}
              </p>
            </div>
          </div>
        )}

        {home === "comunicacao" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white p-4 rounded shadow space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <h2 className="font-bold text-sm text-[#628d3d] uppercase">
                  Sincronização Retaguarda
                </h2>
                <span
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${online ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"
                    }`}
                >
                  {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {online ? "Online" : "Offline"}
                </span>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Servidor API (192.168.10.x)
                </label>
                <input
                  type="text"
                  value={apiHost}
                  onChange={(e) => setApiHost(e.target.value)}
                  className="w-full border rounded px-2.5 py-2"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="accent-[#628d3d]"
                />
                <span className="font-semibold text-gray-700">
                  Sincronização automática ao conectar
                </span>
              </label>

              <button
                onClick={() => executarSincronizacao(false)}
                className="w-full bg-[#628d3d] hover:brightness-105 text-white font-bold py-2.5 rounded flex items-center justify-center gap-2 uppercase"
              >
                <RefreshCw className="w-4 h-4" /> Sincronizar Manualmente ({pendenteSyncCount})
              </button>

              {statusSync && (
                <p className="p-2.5 bg-gray-100 border rounded font-medium text-gray-700">
                  {statusSync}
                </p>
              )}
            </div>

            <div className="bg-white p-4 rounded shadow space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <h2 className="font-bold text-sm text-[#628d3d] uppercase border-b pb-2">
                  Exportar Banco Local (.sqlite)
                </h2>
                <p className="text-gray-600">
                  Gera o download imediato do arquivo binário SQLite armazenado no navegador para
                  contingência ou transferência manual.
                </p>
              </div>
              <button
                onClick={exportDatabaseFile}
                className="w-full bg-[#6ca843] hover:brightness-105 text-white font-bold py-2.5 rounded flex items-center justify-center gap-2 uppercase"
              >
                <Download className="w-4 h-4" /> Baixar Banco .SQLITE
              </button>
            </div>
          </div>
        )}

        {home === "mensagens" && (
          <div className="bg-white rounded shadow p-4 space-y-3 text-xs">
            <h2 className="font-bold text-sm text-[#628d3d] uppercase border-b pb-2">
              Mensagens da Retaguarda
            </h2>
            {dadosAux.mensagens.map((m) => (
              <div key={m.id} className="p-3 border rounded bg-gray-50">
                <div className="flex justify-between font-bold text-gray-800">
                  <span>{m.titulo}</span>
                  <span className="text-[11px] text-gray-500">{m.remetente}</span>
                </div>
                <p className="mt-1 text-gray-600">{m.conteudo}</p>
              </div>
            ))}
          </div>
        )}

        {home === "ferramentas" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white rounded shadow p-4 space-y-3">
              <h2 className="font-bold text-sm text-red-700 uppercase border-b pb-2">
                Reset do Banco Local
              </h2>
              <p className="text-gray-600">
                Restaura as tabelas do SQLite para a carga inicial (seed). Pedidos ainda não
                sincronizados serão removidos.
              </p>
              <button
                onClick={async () => {
                  if (window.confirm("Confirma o reset completo do banco local?")) {
                    await resetDatabase();
                    await getDadosParaSync();
                    SecurityGuard.auditLog("RESET_DB", "Banco SQLite local reiniciado.");
                    alert("Banco local restaurado com sucesso!");
                  }
                }}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded flex items-center justify-center gap-2 uppercase"
              >
                <RotateCcw className="w-4 h-4" /> Resetar SQLite Local
              </button>
            </div>

            <div className="bg-white rounded shadow p-4 space-y-2">
              <h2 className="font-bold text-sm text-[#628d3d] uppercase border-b pb-2 flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> Logs de Auditoria ({dadosAux.logs.length})
              </h2>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {dadosAux.logs.length === 0 ? (
                  <p className="text-gray-400">Nenhum evento registrado.</p>
                ) : (
                  dadosAux.logs.map((l, idx) => (
                    <div key={idx} className="p-2 bg-gray-50 border rounded text-[11px]">
                      <span className="font-bold text-gray-800">[{l.evento}]</span> {l.detalhe}
                      <p className="text-[10px] text-gray-400">
                        {new Date(l.data).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {home === "informacoes" && (
          <div className="bg-white rounded shadow p-5 text-xs space-y-2 max-w-md mx-auto">
            <div className="flex items-center gap-2 text-[#628d3d] font-bold text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>Pedido de Venda — MFS TECH</span>
            </div>
            <p className="text-gray-600">
              Aplicativo de Força de Vendas Offline-First com SQLite WebAssembly e sincronização REST.
            </p>
            <p className="text-gray-500">
              Segurança ativa: SHA-256 + Salt, CSP Restritiva, Anti-SQLi, Anti-XSS e bloqueio contra
              Força Bruta.
            </p>
          </div>
        )}
      </ModuleLayout>
    </GlobalErrorBoundary>
  );
}
