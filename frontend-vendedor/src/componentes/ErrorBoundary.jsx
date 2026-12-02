import React from 'react';
import { sqliteService } from '../database/sqliteService';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    sqliteService.logAudit('CRITICAL', error?.message || 'Erro de renderização desconhecido');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#e6e6e6] flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full border-t-4 border-[#628d3d] text-center">
            <h2 className="text-xl font-bold text-[#628d3d] mb-2">Operação Interrompida</h2>
            <p className="text-sm text-gray-600 mb-4">
              Ocorreu uma falha inesperada na interface. O evento foi registrado com segurança na auditoria local.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="bg-[#6ca843] text-white px-5 py-2 rounded font-semibold hover:bg-[#628d3d] transition"
            >
              Recarregar Aplicativo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

