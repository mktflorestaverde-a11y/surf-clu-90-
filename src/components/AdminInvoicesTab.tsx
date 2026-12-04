import React, { useState } from 'react';
import { Download, FileText, PlusCircle } from 'lucide-react';
import type {
  IntegrationSettingsPublic,
  InvoiceRecord,
  Order,
} from '../types/store';
import { formatAccessKeyDisplay } from '../utils/fiscalLogic';
import { formatBRL } from '../utils/storeLogic';

interface AdminInvoicesTabProps {
  invoices: InvoiceRecord[];
  orders: Order[];
  integrations: IntegrationSettingsPublic;
  onEmitInvoice: (orderId: string) => Promise<InvoiceRecord>;
  onOpenDanfe: (invoice: InvoiceRecord) => void;
  onGoToIntegrations: () => void;
}

export const AdminInvoicesTab: React.FC<AdminInvoicesTabProps> = ({
  invoices,
  orders,
  integrations,
  onEmitInvoice,
  onOpenDanfe,
  onGoToIntegrations,
}) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [emitting, setEmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const eligibleOrders = orders.filter(
    (o) =>
      o.status !== 'Cancelado' &&
      !invoices.some((inv) => inv.orderId === o.id && inv.status === 'Autorizada')
  );

  const effectiveSelectedId = selectedOrderId || eligibleOrders[0]?.id || '';

  const filteredInvoices = invoices.filter((inv) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.number.toLowerCase().includes(q) ||
      inv.orderId.toLowerCase().includes(q) ||
      inv.recipientName.toLowerCase().includes(q) ||
      inv.accessKey.includes(q)
    );
  });

  const handleQuickEmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSelectedId) return;
    setErrorMsg(null);
    setEmitting(true);
    try {
      const created = await onEmitInvoice(effectiveSelectedId);
      setSelectedOrderId('');
      onOpenDanfe(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao emitir Nota Fiscal Eletrônica.'
      );
    } finally {
      setEmitting(false);
    }
  };

  const authorizedCount = invoices.filter((i) => i.status === 'Autorizada').length;
  const cancelledCount = invoices.filter((i) => i.status === 'Cancelada').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            Emissão de Notas Fiscais (NF-e 4.00)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Emitente: <strong>{integrations.fiscalRazaoSocial}</strong> · CNPJ{' '}
            <span className="font-mono-tabular">{integrations.fiscalCnpj}</span> · Série{' '}
            <span className="font-mono-tabular">{integrations.fiscalSeries}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToIntegrations}
          className="h-10 px-4 border border-slate-300 bg-white hover:border-[#0B63CE] text-xs font-semibold text-slate-800 shrink-0"
        >
          Configurar Dados Fiscais
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Emitidas
          </span>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
            {invoices.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Autorizadas SEFAZ
          </span>
          <p className="text-2xl font-bold text-emerald-700 font-mono-tabular mt-1">
            {authorizedCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Canceladas
          </span>
          <p className="text-2xl font-bold text-rose-700 font-mono-tabular mt-1">
            {cancelledCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Próxima Numeração
          </span>
          <p className="text-2xl font-bold text-[#0B63CE] font-mono-tabular mt-1">
            {String(integrations.fiscalNextNumber).padStart(6, '0')}
          </p>
        </div>
      </div>

      {/* Quick Emission Form */}
      <form
        onSubmit={handleQuickEmit}
        className="bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-end gap-4"
      >
        <div className="flex-1">
          <label
            htmlFor="nfe-order-select"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Selecionar Pedido Pendente de Nota Fiscal ({eligibleOrders.length})
          </label>
          <select
            id="nfe-order-select"
            value={effectiveSelectedId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            disabled={eligibleOrders.length === 0}
            className="w-full h-10 px-3 border border-slate-300 bg-white text-sm font-mono-tabular focus:outline-none focus:border-[#0B63CE]"
          >
            {eligibleOrders.length === 0 ? (
              <option value="">Todos os pedidos ativos já possuem NF-e emitida</option>
            ) : (
              eligibleOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  #{o.id} — {o.customerName} ({o.city}/{o.state}) — {formatBRL(o.total)}
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="submit"
          disabled={eligibleOrders.length === 0 || emitting}
          className="h-10 px-5 bg-[#0B63CE] hover:bg-[#094FA6] disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wide inline-flex items-center justify-center gap-2 shrink-0"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>{emitting ? 'Transmitindo NF-e...' : 'Emitir NF-e Agora'}</span>
        </button>
      </form>

      {errorMsg && (
        <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
      )}

      {/* Search + Invoices Table */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-bold text-slate-900">
          Notas Fiscais Emitidas ({filteredInvoices.length})
        </h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por número, pedido, chave ou cliente..."
          aria-label="Buscar notas fiscais"
          className="h-9 px-3 w-full sm:w-80 bg-white border border-slate-300 text-xs focus:outline-none focus:border-[#0B63CE]"
        />
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
              <th className="py-3 px-4">NF-e / Série</th>
              <th className="py-3 px-4">Pedido</th>
              <th className="py-3 px-4">Destinatário</th>
              <th className="py-3 px-4">Chave de Acesso</th>
              <th className="py-3 px-4 text-right">Valor</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  Nenhuma Nota Fiscal emitida até o momento. Selecione um pedido acima para emitir a primeira NF-e.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900">
                    Nº {inv.number}
                    <span className="block text-[11px] font-normal text-slate-500">
                      Série {inv.series} ·{' '}
                      {inv.environment === 'producao' ? 'Produção' : 'Homologação'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-slate-700">
                    #{inv.orderId}
                  </td>
                  <td className="py-3 px-4">
                    <span className="block font-semibold text-slate-900">
                      {inv.recipientName}
                    </span>
                    <span className="block text-[11px] font-mono-tabular text-slate-500">
                      CPF {inv.recipientCpf} · {inv.recipientCity}/{inv.recipientState}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-[11px] text-slate-600 max-w-[230px] truncate">
                    {formatAccessKeyDisplay(inv.accessKey)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900">
                    {formatBRL(inv.totalValue)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] font-semibold border ${
                        inv.status === 'Autorizada'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDanfe(inv)}
                        className="h-7 px-2.5 bg-[#08182E] hover:bg-[#0B63CE] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" aria-hidden="true" />
                        <span>DANFE</span>
                      </button>
                      <a
                        href={`/api/nfe/${encodeURIComponent(inv.id)}/xml`}
                        download={`NFe-${inv.number}.xml`}
                        aria-label={`Baixar XML da NF-e ${inv.number}`}
                        className="h-7 px-2 border border-slate-300 hover:border-slate-900 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>XML</span>
                      </a>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
