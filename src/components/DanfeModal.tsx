import React, { useState } from 'react';
import { Download, FileText, Printer, ShieldAlert, X } from 'lucide-react';
import type { InvoiceRecord } from '../types/store';
import { formatAccessKeyDisplay } from '../utils/fiscalLogic';
import { formatBRL } from '../utils/storeLogic';

interface DanfeModalProps {
  invoice: InvoiceRecord | null;
  onClose: () => void;
  onCancelInvoice?: (invoiceId: string, justification: string) => Promise<void>;
}

export const DanfeModal: React.FC<DanfeModalProps> = ({
  invoice,
  onClose,
  onCancelInvoice,
}) => {
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [justification, setJustification] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!invoice) return null;

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCancelInvoice) return;
    if (justification.trim().length < 15) {
      setCancelError('Informe uma justificativa com no mínimo 15 caracteres (exigência SEFAZ).');
      return;
    }
    setCancelError(null);
    setSubmitting(true);
    try {
      await onCancelInvoice(invoice.id, justification.trim());
      setShowCancelForm(false);
      setJustification('');
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : 'Erro ao cancelar a nota fiscal.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70"
      role="dialog"
      aria-modal="true"
      aria-label={`DANFE da Nota Fiscal ${invoice.number}`}
    >
      <div className="bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-slate-300 shadow-2xl">
        {/* Top Action Bar */}
        <div className="sticky top-0 z-10 bg-[#08182E] text-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider">
              DANFE · NF-e Nº {invoice.number} (Série {invoice.series})
            </span>
            <span
              className={`text-[10px] font-bold uppercase px-2 py-0.5 ${
                invoice.status === 'Autorizada'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
            >
              {invoice.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/api/nfe/${encodeURIComponent(invoice.id)}/xml`}
              download={`NFe-${invoice.number}.xml`}
              className="h-8 px-3 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Baixar XML</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualização da DANFE"
              className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* DANFE Paper Body */}
        <div className="p-6 space-y-5 text-slate-900">
          {/* Emitter & Access Key */}
          <div className="grid grid-cols-1 md:grid-cols-12 border border-slate-400">
            <div className="md:col-span-6 p-4 border-b md:border-b-0 md:border-r border-slate-400">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">
                Identificação do Emitente
              </p>
              <h2 className="text-base font-bold text-slate-950">
                {invoice.emitterName}
              </h2>
              <p className="text-xs font-mono-tabular text-slate-700 mt-1">
                CNPJ: {invoice.emitterCnpj}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Ambiente:{' '}
                <strong className="uppercase">
                  {invoice.environment === 'producao'
                    ? 'Produção (SEFAZ)'
                    : 'Homologação (Sem Valor Fiscal)'}
                </strong>
              </p>
            </div>

            <div className="md:col-span-6 p-4 bg-slate-50">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold uppercase text-slate-700">
                  DANFE — Documento Auxiliar da NF-e
                </span>
                <span className="font-mono-tabular font-bold">
                  Nº {invoice.number}
                </span>
              </div>
              <p className="text-[10px] font-bold uppercase text-slate-500">
                Chave de Acesso (44 dígitos)
              </p>
              <p className="font-mono-tabular text-xs font-semibold tracking-wide text-slate-950 break-all mt-0.5 mb-2">
                {formatAccessKeyDisplay(invoice.accessKey)}
              </p>
              <p className="text-[11px] font-mono-tabular text-slate-600">
                Protocolo SEFAZ: <strong>{invoice.protocol}</strong>
              </p>
              <p className="text-[11px] font-mono-tabular text-slate-500">
                Emissão: {new Date(invoice.issuedAt).toLocaleString('pt-BR')} ·{' '}
                <span className="whitespace-nowrap">Pedido #{invoice.orderId}</span>
              </p>
            </div>
          </div>

          {/* Recipient */}
          <div className="border border-slate-400 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
              Destinatário / Remetente
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <span className="text-slate-500 block text-[10px] uppercase">Nome / Razão Social</span>
                <strong className="text-slate-950">{invoice.recipientName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">CPF</span>
                <strong className="font-mono-tabular text-slate-950">{invoice.recipientCpf}</strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 block text-[10px] uppercase">Endereço</span>
                <span>{invoice.recipientAddress}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Município / UF / CEP</span>
                <span className="font-mono-tabular">
                  {invoice.recipientCity}/{invoice.recipientState} · {invoice.recipientCep}
                </span>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-slate-400 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-400 text-[10px] uppercase text-slate-600">
                  <th className="py-2 px-3">Código</th>
                  <th className="py-2 px-3">Descrição do Produto</th>
                  <th className="py-2 px-3">NCM</th>
                  <th className="py-2 px-3">CFOP</th>
                  <th className="py-2 px-3 text-right">Qtd</th>
                  <th className="py-2 px-3 text-right">Unit.</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoice.items.map((item, idx) => (
                  <tr key={`${item.sku}-${idx}`}>
                    <td className="py-2 px-3 font-mono-tabular text-slate-700">{item.sku}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2 px-3 font-mono-tabular text-slate-600">{item.ncm}</td>
                    <td className="py-2 px-3 font-mono-tabular text-slate-600">{item.cfop}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{item.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">
                      {formatBRL(item.unitPrice)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-semibold">
                      {formatBRL(item.totalPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Taxes */}
          <div className="grid grid-cols-2 sm:grid-cols-5 border border-slate-400 divide-y sm:divide-y-0 sm:divide-x divide-slate-300 text-xs">
            <div className="p-3">
              <span className="block text-[10px] uppercase text-slate-500">Valor Produtos</span>
              <strong className="font-mono-tabular text-sm">{formatBRL(invoice.subtotal)}</strong>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase text-slate-500">Frete</span>
              <strong className="font-mono-tabular text-sm">{formatBRL(invoice.shippingCost)}</strong>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase text-slate-500">Desconto</span>
              <strong className="font-mono-tabular text-sm">{formatBRL(invoice.discount)}</strong>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase text-slate-500">Tributos Aprox.</span>
              <strong className="font-mono-tabular text-sm">{formatBRL(invoice.taxAmount)}</strong>
            </div>
            <div className="p-3 bg-slate-100">
              <span className="block text-[10px] uppercase text-slate-600 font-bold">Total da NF-e</span>
              <strong className="font-mono-tabular text-base text-slate-950">
                {formatBRL(invoice.totalValue)}
              </strong>
            </div>
          </div>

          {invoice.status === 'Cancelada' && (
            <div className="border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              <p className="font-bold uppercase mb-1">NF-e Cancelada na SEFAZ</p>
              <p>Justificativa: {invoice.cancelJustification}</p>
            </div>
          )}

          {/* Cancel Section (Admin only) */}
          {onCancelInvoice && invoice.status === 'Autorizada' && (
            <div className="pt-2 border-t border-slate-200">
              {!showCancelForm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelForm(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800"
                >
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  <span>Cancelar NF-e na SEFAZ</span>
                </button>
              ) : (
                <form onSubmit={handleCancelSubmit} className="bg-rose-50/60 border border-rose-200 p-4 space-y-3">
                  <label htmlFor="nfe-cancel-just" className="block text-xs font-bold text-rose-900">
                    Justificativa de Cancelamento (mínimo 15 caracteres)
                  </label>
                  <input
                    id="nfe-cancel-just"
                    type="text"
                    value={justification}
                    onChange={(e) => setJustification(e.target.value)}
                    placeholder="Ex: Erro no preenchimento dos dados do destinatário"
                    className="w-full h-10 px-3 bg-white border border-rose-300 text-xs focus:outline-none focus:border-rose-600"
                  />
                  {cancelError && (
                    <p className="text-xs font-semibold text-rose-700">{cancelError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-9 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold uppercase"
                    >
                      {submitting ? 'Cancelando...' : 'Confirmar Cancelamento'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="h-9 px-4 border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                    >
                      Voltar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
