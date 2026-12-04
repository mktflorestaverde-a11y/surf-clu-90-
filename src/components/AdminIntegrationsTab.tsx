import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, KeyRound, Plug, Truck } from 'lucide-react';
import { quoteMelhorEnvioApi, testMelhorEnvioApi } from '../services/apiClient';
import type { IntegrationSettingsPublic, ShippingQuoteOption } from '../types/store';
import { formatCep, formatCnpj } from '../utils/fiscalLogic';
import { formatBRL } from '../utils/storeLogic';

interface AdminIntegrationsTabProps {
  integrations: IntegrationSettingsPublic;
  onSaveIntegrations: (payload: {
    melhorEnvioEnvironment: 'sandbox' | 'production';
    melhorEnvioOriginCep: string;
    melhorEnvioToken?: string;
    clearMelhorEnvioToken?: boolean;
    fiscalCnpj: string;
    fiscalIe: string;
    fiscalRazaoSocial: string;
    fiscalNomeFantasia: string;
    fiscalRegime: 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real';
    fiscalSeries: string;
    fiscalNextNumber: number;
    fiscalEnvironment: 'homologacao' | 'producao';
    fiscalProvider: 'sefaz_proprio' | 'focus_nfe' | 'webmania' | 'nuvem_fiscal';
    fiscalToken?: string;
    clearFiscalToken?: boolean;
  }) => Promise<void>;
}

export const AdminIntegrationsTab: React.FC<AdminIntegrationsTabProps> = ({
  integrations,
  onSaveIntegrations,
}) => {
  const [meEnv, setMeEnv] = useState<'sandbox' | 'production'>(
    integrations.melhorEnvioEnvironment
  );
  const [meOriginCep, setMeOriginCep] = useState(integrations.melhorEnvioOriginCep);
  const [meTokenInput, setMeTokenInput] = useState('');
  const [clearMeToken, setClearMeToken] = useState(false);

  const [fiscalCnpj, setFiscalCnpj] = useState(integrations.fiscalCnpj);
  const [fiscalIe, setFiscalIe] = useState(integrations.fiscalIe);
  const [fiscalRazaoSocial, setFiscalRazaoSocial] = useState(
    integrations.fiscalRazaoSocial
  );
  const [fiscalNomeFantasia, setFiscalNomeFantasia] = useState(
    integrations.fiscalNomeFantasia
  );
  const [fiscalRegime, setFiscalRegime] = useState<
    'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real'
  >(integrations.fiscalRegime);
  const [fiscalSeries, setFiscalSeries] = useState(integrations.fiscalSeries);
  const [fiscalNextNumber, setFiscalNextNumber] = useState(
    String(integrations.fiscalNextNumber)
  );
  const [fiscalEnvironment, setFiscalEnvironment] = useState<'homologacao' | 'producao'>(
    integrations.fiscalEnvironment
  );
  const [fiscalProvider, setFiscalProvider] = useState<
    'sefaz_proprio' | 'focus_nfe' | 'webmania' | 'nuvem_fiscal'
  >(integrations.fiscalProvider);
  const [fiscalTokenInput, setFiscalTokenInput] = useState('');
  const [clearFiscalToken, setClearFiscalToken] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [testingMe, setTestingMe] = useState(false);
  const [meTestResult, setMeTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [simCep, setSimCep] = useState('01310-100');
  const [simQuotes, setSimQuotes] = useState<ShippingQuoteOption[]>([]);
  const [simSource, setSimSource] = useState<string | null>(null);

  useEffect(() => {
    setMeEnv(integrations.melhorEnvioEnvironment);
    setMeOriginCep(integrations.melhorEnvioOriginCep);
    setFiscalCnpj(integrations.fiscalCnpj);
    setFiscalIe(integrations.fiscalIe);
    setFiscalRazaoSocial(integrations.fiscalRazaoSocial);
    setFiscalNomeFantasia(integrations.fiscalNomeFantasia);
    setFiscalRegime(integrations.fiscalRegime);
    setFiscalSeries(integrations.fiscalSeries);
    setFiscalNextNumber(String(integrations.fiscalNextNumber));
    setFiscalEnvironment(integrations.fiscalEnvironment);
    setFiscalProvider(integrations.fiscalProvider);
  }, [integrations]);

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveIntegrations({
        melhorEnvioEnvironment: meEnv,
        melhorEnvioOriginCep: meOriginCep,
        melhorEnvioToken: meTokenInput.trim() || undefined,
        clearMelhorEnvioToken: clearMeToken,
        fiscalCnpj,
        fiscalIe,
        fiscalRazaoSocial,
        fiscalNomeFantasia,
        fiscalRegime,
        fiscalSeries,
        fiscalNextNumber: Math.max(1, Number(fiscalNextNumber) || 1),
        fiscalEnvironment,
        fiscalProvider,
        fiscalToken: fiscalTokenInput.trim() || undefined,
        clearFiscalToken,
      });
      setMeTokenInput('');
      setFiscalTokenInput('');
      setClearMeToken(false);
      setClearFiscalToken(false);
      setSaveMessage('Credenciais e parâmetros fiscais salvos com segurança no servidor.');
    } catch (err) {
      setSaveMessage(
        err instanceof Error ? err.message : 'Falha ao salvar configurações.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestMelhorEnvio = async () => {
    setTestingMe(true);
    setMeTestResult(null);
    try {
      const res = await testMelhorEnvioApi({
        tokenOverride: meTokenInput.trim() || undefined,
        environmentOverride: meEnv,
      });
      setMeTestResult({ ok: res.ok, message: res.message });
    } catch (err) {
      setMeTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Erro ao testar API do Melhor Envio.',
      });
    } finally {
      setTestingMe(false);
    }
  };

  const handleSimulateQuote = async () => {
    try {
      const res = await quoteMelhorEnvioApi({
        destinationCep: simCep,
        subtotal: 219.9,
        items: [{ quantity: 1, unitPrice: 219.9 }],
      });
      setSimQuotes(res.quotes);
      setSimSource(res.source);
    } catch {
      setSimQuotes([]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900">
          Integrações · Melhor Envio & Emissor NF-e
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure o token da API do Melhor Envio para cálculo de frete/etiquetas e os dados do emitente para Nota Fiscal Eletrônica.
        </p>
      </div>

      <form onSubmit={handleSaveSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card A: Melhor Envio */}
        <section className="bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Truck className="w-5 h-5 text-[#0B63CE]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  API do Melhor Envio
                </h2>
                <p className="text-xs text-slate-500">
                  Cálculo em tempo real de Correios, Jadlog e geração de etiquetas.
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 border ${
                integrations.melhorEnvioHasToken
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {integrations.melhorEnvioHasToken ? 'Token Configurado' : 'Modo Simulador'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="me-env" className="block text-xs font-semibold text-slate-700 mb-1">
                Ambiente da API
              </label>
              <select
                id="me-env"
                value={meEnv}
                onChange={(e) => setMeEnv(e.target.value as 'sandbox' | 'production')}
                className="w-full h-10 px-3 border border-slate-300 bg-white text-sm"
              >
                <option value="sandbox">Sandbox (Testes Melhor Envio)</option>
                <option value="production">Produção (melhorenvio.com.br)</option>
              </select>
            </div>

            <div>
              <label htmlFor="me-cep" className="block text-xs font-semibold text-slate-700 mb-1">
                CEP de Origem (Expedição)
              </label>
              <input
                id="me-cep"
                type="text"
                value={meOriginCep}
                onChange={(e) => setMeOriginCep(formatCep(e.target.value))}
                placeholder="11010-100"
                className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="me-token" className="block text-xs font-semibold text-slate-700 mb-1">
                Token Bearer (OAuth2 / API Melhor Envio)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="me-token"
                  type="password"
                  value={meTokenInput}
                  onChange={(e) => {
                    setMeTokenInput(e.target.value);
                    setClearMeToken(false);
                  }}
                  placeholder={
                    integrations.melhorEnvioHasToken
                      ? `Token atual salvo (${integrations.melhorEnvioTokenMasked}) — digite para substituir`
                      : 'Cole aqui seu Bearer Token do Melhor Envio'
                  }
                  className="w-full h-10 pl-9 pr-3 border border-slate-300 text-xs font-mono-tabular"
                />
              </div>
              {integrations.melhorEnvioHasToken && (
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearMeToken}
                    onChange={(e) => setClearMeToken(e.target.checked)}
                  />
                  <span>Remover token salvo (voltar ao modo simulador)</span>
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestMelhorEnvio}
              disabled={testingMe}
              className="h-9 px-4 border border-slate-300 hover:border-[#0B63CE] bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-2"
            >
              <Plug className="w-3.5 h-3.5 text-[#0B63CE]" aria-hidden="true" />
              <span>{testingMe ? 'Testando API...' : 'Testar Conexão Melhor Envio'}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 bg-[#0B63CE] hover:bg-[#094FA6] disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wide"
            >
              {saving ? 'Salvando...' : 'Salvar Melhor Envio'}
            </button>
          </div>

          {meTestResult && (
            <div
              className={`p-3 border text-xs ${
                meTestResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {meTestResult.message}
            </div>
          )}

          {/* Quick Freight Simulator inside Admin */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Simulador Rápido de Cotação
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={simCep}
                onChange={(e) => setSimCep(formatCep(e.target.value))}
                placeholder="CEP destino"
                aria-label="CEP de destino para testar cotação"
                className="flex-1 h-9 px-3 border border-slate-300 text-xs font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleSimulateQuote}
                className="h-9 px-4 bg-[#08182E] hover:bg-[#0B63CE] text-white text-xs font-semibold"
              >
                Simular Frete
              </button>
            </div>
            {simQuotes.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="text-[11px] text-slate-500">
                  Origem: {simSource === 'melhor_envio' ? 'API Melhor Envio (Ao vivo)' : 'Simulador Regional'}
                </p>
                {simQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200"
                  >
                    <span>
                      <strong>{q.company}</strong> · {q.name} ({q.deliveryRange})
                    </span>
                    <span className="font-mono-tabular font-bold text-slate-900">
                      {q.price === 0 ? 'Grátis' : formatBRL(q.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Card B: Emissor NF-e */}
        <section className="bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-[#0B63CE]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Configuração Fiscal · Emissor NF-e 4.00
                </h2>
                <p className="text-xs text-slate-500">
                  Dados cadastrais da empresa emitente, série e gateway fiscal.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 border bg-slate-100 text-slate-700 border-slate-200 uppercase">
              {fiscalEnvironment === 'producao' ? 'Produção' : 'Homologação'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nf-cnpj" className="block text-xs font-semibold text-slate-700 mb-1">
                CNPJ Emitente *
              </label>
              <input
                id="nf-cnpj"
                type="text"
                value={fiscalCnpj}
                onChange={(e) => setFiscalCnpj(formatCnpj(e.target.value))}
                className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="nf-ie" className="block text-xs font-semibold text-slate-700 mb-1">
                Inscrição Estadual (IE) *
              </label>
              <input
                id="nf-ie"
                type="text"
                value={fiscalIe}
                onChange={(e) => setFiscalIe(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="nf-razao" className="block text-xs font-semibold text-slate-700 mb-1">
                Razão Social *
              </label>
              <input
                id="nf-razao"
                type="text"
                value={fiscalRazaoSocial}
                onChange={(e) => setFiscalRazaoSocial(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="nf-fantasia" className="block text-xs font-semibold text-slate-700 mb-1">
                Nome Fantasia
              </label>
              <input
                id="nf-fantasia"
                type="text"
                value={fiscalNomeFantasia}
                onChange={(e) => setFiscalNomeFantasia(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="nf-regime" className="block text-xs font-semibold text-slate-700 mb-1">
                Regime Tributário
              </label>
              <select
                id="nf-regime"
                value={fiscalRegime}
                onChange={(e) =>
                  setFiscalRegime(
                    e.target.value as 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real'
                  )
                }
                className="w-full h-10 px-3 border border-slate-300 bg-white text-sm"
              >
                <option value="Simples Nacional">Simples Nacional (CRT 1)</option>
                <option value="Lucro Presumido">Lucro Presumido (CRT 3)</option>
                <option value="Lucro Real">Lucro Real (CRT 3)</option>
              </select>
            </div>

            <div>
              <label htmlFor="nf-series" className="block text-xs font-semibold text-slate-700 mb-1">
                Série NF-e
              </label>
              <input
                id="nf-series"
                type="text"
                value={fiscalSeries}
                onChange={(e) => setFiscalSeries(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="nf-next" className="block text-xs font-semibold text-slate-700 mb-1">
                Próximo Número NF-e
              </label>
              <input
                id="nf-next"
                type="number"
                min="1"
                value={fiscalNextNumber}
                onChange={(e) => setFiscalNextNumber(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="nf-provider" className="block text-xs font-semibold text-slate-700 mb-1">
                Provedor / Gateway SEFAZ
              </label>
              <select
                id="nf-provider"
                value={fiscalProvider}
                onChange={(e) =>
                  setFiscalProvider(
                    e.target.value as
                      | 'sefaz_proprio'
                      | 'focus_nfe'
                      | 'webmania'
                      | 'nuvem_fiscal'
                  )
                }
                className="w-full h-10 px-3 border border-slate-300 bg-white text-sm"
              >
                <option value="sefaz_proprio">Emissor Integrado SURF CLUB (NF-e 4.00)</option>
                <option value="focus_nfe">Focus NFe API</option>
                <option value="webmania">WebmaniaBR NF-e</option>
                <option value="nuvem_fiscal">Nuvem Fiscal API</option>
              </select>
            </div>

            <div>
              <label htmlFor="nf-env" className="block text-xs font-semibold text-slate-700 mb-1">
                Ambiente SEFAZ
              </label>
              <select
                id="nf-env"
                value={fiscalEnvironment}
                onChange={(e) =>
                  setFiscalEnvironment(e.target.value as 'homologacao' | 'producao')
                }
                className="w-full h-10 px-3 border border-slate-300 bg-white text-sm"
              >
                <option value="homologacao">Homologação (Testes)</option>
                <option value="producao">Produção (Validade Jurídica)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="nf-token" className="block text-xs font-semibold text-slate-700 mb-1">
                Token API do Gateway Fiscal (opcional para provedores externos)
              </label>
              <input
                id="nf-token"
                type="password"
                value={fiscalTokenInput}
                onChange={(e) => {
                  setFiscalTokenInput(e.target.value);
                  setClearFiscalToken(false);
                }}
                placeholder={
                  integrations.fiscalHasToken
                    ? `Chave atual salva (${integrations.fiscalTokenMasked}) — digite para atualizar`
                    : 'Informe o Token API Focus NFe / Webmania / Nuvem Fiscal (se aplicável)'
                }
                className="w-full h-10 px-3 border border-slate-300 text-xs font-mono-tabular"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            {saveMessage ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{saveMessage}</span>
              </span>
            ) : (
              <span className="text-xs text-slate-400">
                Tokens são armazenados exclusivamente no servidor.
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              className="h-10 px-6 bg-[#0B63CE] hover:bg-[#094FA6] disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-wide"
            >
              {saving ? 'Salvando...' : 'Salvar Integrações'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
};
