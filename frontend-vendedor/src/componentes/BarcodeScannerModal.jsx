import React, { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { ScanBarcode, X, Keyboard, AlertCircle } from 'lucide-react';
import { SecurityGuard } from '../security/SecurityGuard';

export function BarcodeScannerModal({ onScan, onClose }) {
  const scannerRef = useRef(null);
  const [codigoManual, setCodigoManual] = useState('');
  const [erroLeitura, setErroLeitura] = useState('');

  useEffect(() => {
    const config = {
      fps: 10,
      qrbox: { width: 260, height: 140 },
      aspectRatio: 1.777778,
      rememberLastUsedCamera: true,
      supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA], // Câmera
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.QR_CODE,
      ],
    };

    const scanner = new Html5QrcodeScanner('mfstech-barcode-reader', config, false);
    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        try {
          const codigoLimpo = SecurityGuard.cleanInput(decodedText);
          scanner.clear().catch(() => {});
          onScan(codigoLimpo);
        } catch (err) {
          setErroLeitura('Código de barras inválido ou bloqueado por segurança.');
        }
      },
      () => {
        // Ignora frames sem código detectado
      }
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, [onScan]);

  const handleSubmeterManual = (e) => {
    e.preventDefault();
    setErroLeitura('');
    try {
      const limpo = SecurityGuard.cleanInput(codigoManual);
      if (!limpo) {
        setErroLeitura('Informe um código de barras válido.');
        return;
      }
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
      onScan(limpo);
    } catch (err) {
      setErroLeitura(err.message || 'Entrada inválida.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-3 animate-fadeIn">
      <div className="bg-white rounded-lg max-w-md w-full overflow-hidden shadow-xl border border-gray-300">
        {/* Cabeçalho MFS Tech */}
        <div className="bg-mfsDark text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-5 h-5" />
            <h3 className="font-bold text-sm md:text-base tracking-wide uppercase">
              Leitor de Código de Barras
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar leitor"
            className="p-1 rounded hover:bg-white/20 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Área da Câmera */}
        <div className="p-4 space-y-4">
          {erroLeitura && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded text-xs flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{erroLeitura}</span>
            </div>
          )}

          <div className="bg-gray-100 rounded border border-gray-300 overflow-hidden">
            <div id="mfstech-barcode-reader" className="w-full" />
          </div>

          <p className="text-xs text-gray-500 text-center">
            Aponte a câmera para o código de barras (EAN-13, EAN-8, Code-128) ou digite abaixo:
          </p>

          {/* Fallback de Digitação Manual */}
          <form onSubmit={handleSubmeterManual} className="pt-2 border-t border-gray-200">
            <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
              <Keyboard className="w-3.5 h-3.5 text-mfsDark" />
              Digitação Manual do Código EAN
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ex: 7891234560011"
                value={codigoManual}
                onChange={(e) => setCodigoManual(e.target.value)}
                className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm focus:outline-mfsDark"
              />
              <button
                type="submit"
                className="bg-mfsLight hover:bg-mfsDark text-white font-bold text-xs px-4 py-2 rounded transition"
              >
                Confirmar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
