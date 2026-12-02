import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { api } from '../services/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export function DashboardGerencial() {
  const [dados, setDados] = useState({
    pedidosPorStatus: [],
    vendasMensais: [],
    comissaoPorVendedor: [],
  });
  const [erro, setErro] = useState('');

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setDados(res.data))
      .catch((err) => setErro(err.message));
  }, []);

  const novos = dados.pedidosPorStatus.find((s) => s.status === 'NOVO')?.quantidade || 0;
  const confirmados = dados.pedidosPorStatus.find((s) => s.status === 'CONFIRMADO')?.quantidade || 0;
  const faturados = dados.pedidosPorStatus.find((s) => s.status === 'FATURADO')?.quantidade || 0;

  const chartStatus = {
    labels: ['Pedidos Novos', 'Pedidos Confirmados', 'Faturados'],
    datasets: [
      {
        data: [novos, confirmados, faturados],
        backgroundColor: ['#f59e0b', '#6ca843', '#628d3d'],
        borderWidth: 1,
      },
    ],
  };

  const chartVendas = {
    labels: dados.vendasMensais.map((v) => v.mes),
    datasets: [
      {
        label: 'Total de Vendas (R$)',
        data: dados.vendasMensais.map((v) => Number(v.total_vendas)),
        backgroundColor: '#6ca843',
      },
    ],
  };

  const chartComissao = {
    labels: dados.comissaoPorVendedor.map((c) => c.vendedor),
    datasets: [
      {
        label: 'Comissão Acumulada (R$)',
        data: dados.comissaoPorVendedor.map((c) => Number(c.total_comissao)),
        backgroundColor: '#628d3d',
      },
    ],
  };

  const totalGeralVendas = dados.vendasMensais.reduce((acc, v) => acc + Number(v.total_vendas), 0);
  const totalGeralComissao = dados.comissaoPorVendedor.reduce((acc, c) => acc + Number(c.total_comissao), 0);

  return (
    <div className="space-y-6">
      {erro && <div className="bg-red-100 text-red-700 p-3 rounded text-sm">{erro}</div>}

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded shadow border-l-4 border-amber-500">
          <p className="text-xs font-bold text-gray-500">PEDIDOS NOVOS VS. CONFIRMADOS</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">
            {novos} <span className="text-sm font-normal text-gray-500">novos</span> / {confirmados}{' '}
            <span className="text-sm font-normal text-gray-500">confirmados</span>
          </p>
        </div>

        <div className="bg-white p-4 rounded shadow border-l-4 border-[#6ca843]">
          <p className="text-xs font-bold text-gray-500">TOTAL DE VENDAS</p>
          <p className="text-2xl font-bold text-[#628d3d] mt-1">R$ {totalGeralVendas.toFixed(2)}</p>
        </div>

        <div className="bg-white p-4 rounded shadow border-l-4 border-[#628d3d]">
          <p className="text-xs font-bold text-gray-500">TOTAL COMISSÃO VENDEDORES</p>
          <p className="text-2xl font-bold text-[#628d3d] mt-1">R$ {totalGeralComissao.toFixed(2)}</p>
        </div>
      </div>

      {/* Grade de Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-bold text-sm text-[#628d3d] mb-3 border-b pb-2">
            PEDIDOS NOVOS VS. CONFIRMADOS
          </h3>
          <div className="h-64 flex items-center justify-center">
            <Doughnut data={chartStatus} options={{ maintainAspectRatio: false }} />
          </div>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-bold text-sm text-[#628d3d] mb-3 border-b pb-2">
            TOTAL DE VENDAS MENSAL (R$)
          </h3>
          <div className="h-64">
            <Bar data={chartVendas} options={{ maintainAspectRatio: false }} />
          </div>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-bold text-sm text-[#628d3d] mb-3 border-b pb-2">
            COMISSÃO DOS VENDEDORES (R$)
          </h3>
          <div className="h-64">
            <Bar
              data={chartComissao}
              options={{ indexAxis: 'y', maintainAspectRatio: false }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

