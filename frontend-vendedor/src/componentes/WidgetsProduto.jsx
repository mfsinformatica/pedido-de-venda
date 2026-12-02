import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Camera, X, Barcode } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';

export function CarrosselProduto({ imagens = [], nome = '' }) {
  const lista = imagens.length > 0 ? imagens : ['https://placehold.co'];
  const [indice, setIndice] = useState(0);

  const anterior = (e) => {
    e.stopPropagation();
    setIndice((prev) => (prev === 0 ? lista.length - 1 : prev - 1));
  };

  const proximo = (e) => {
    e.stopPropagation();
    setIndice((prev) => (prev === lista.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="relative w-full h-40 bg-gray-100 rounded overflow-hidden border border-gray-200">
      <img
        src={lista[indice]}
        alt={nome}
        className="w-full h-full object-cover"
      />
      {lista.length > 1 && (
        <>
          <button
            type="button"
            onClick={anterior}
            className="absolute left-1 top-1/2 -translate-y-1/2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={proximo}
            className="absolute right-1 top-1/2 -translate-y-1/2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="absolute bottom-1 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">
            {indice + 1}/{lista.length}
          </div>
        </>
      )}
    </div>
  );
}

export function LeitorCodigoBarrasModal({ onDetected, onClose }) {
  const [codigoManual, setCodigoManual] = useState('');

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      'reader-container',
      { fps: 10, qrbox: { width: 250, height: 150 } },
      false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear().catch(() => {});
        onDetected(decodedText);
      },
      () => {}
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, [onDetected]);

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full overflow-hidden shadow-xl">
        <div className="bg-[#628d3d] text-white px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2 font-bold">
            <Camera className="w-5 h-5" />
            <span>LEITOR DE CÓDIGO DE BARRAS</span>
          </div>
          <button onClick={onClose} className="hover:opacity-80">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div id="reader-container" className="w-full overflow-hidden rounded border" />

          <div className="border-t pt-3">
            <label className="block text-xs font-bold text-gray-600 mb-1">
              OU DIGITE O CÓDIGO EAN / BARRAS:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codigoManual}
                onChange={(e) => setCodigoManual(e.target.value)}
                placeholder="Ex: 7891000100103"
                className="flex-1 border rounded px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => codigoManual && onDetected(codigoManual)}
                className="bg-[#6ca843] text-white px-4 py-2 rounded font-bold text-sm flex items-center gap-1"
              >
                <Barcode className="w-4 h-4" /> Buscar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

