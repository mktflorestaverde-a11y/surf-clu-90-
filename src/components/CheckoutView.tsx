import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Coins, Lock, ShieldCheck, Truck } from 'lucide-react';
import { quoteMelhorEnvioApi } from '../services/apiClient';
import type {
  CartItem,
  Coupon,
  CustomerRecord,
  Order,
  PaymentMethod,
  Product,
  ShippingAddress,
  ShippingQuoteOption,
} from '../types/store';
import { formatCep, formatCpf, onlyDigits } from '../utils/fiscalLogic';
import {
  calculateCartTotals,
  formatBRL,
  validateCheckoutForm,
} from '../utils/storeLogic';
import {
  calculateAmountToNextCoin,
  calculateEarnedCoinsForOrder,
  WHEEL_COIN_PURCHASE_STEP,
} from '../utils/wheelLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductImage } from './ProductImage';

interface CheckoutViewProps {
  theme: StoreThemeConfig;
  cart: CartItem[];
  products: Product[];
  coupons: Coupon[];
  couponCode: string;
  authUser: User | null;
  savedCustomer?: CustomerRecord | null;
  onLoginGoogle: () => Promise<void>;
  onApplyCoupon: (code: string) => void;
  onBackToStore: () => void;
  onPlaceOrder: (payload: {
    address: ShippingAddress;
    paymentMethod: PaymentMethod;
    installments: number;
    expressShipping: boolean;
    selectedShipping?: ShippingQuoteOption;
  }) => Promise<Order>;
  onGoToOrders: () => void;
  lastOrderCoinsEarned?: number;
  onOpenPrizeWheel?: () => void;
}

const EMPTY_ADDRESS: ShippingAddress = {
  fullName: '',
  email: '',
  phone: '',
  cpf: '',
  cep: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
};

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  theme,
  cart,
  products,
  coupons,
  couponCode,
  authUser,
  savedCustomer,
  onLoginGoogle,
  onBackToStore,
  onPlaceOrder,
  onGoToOrders,
  lastOrderCoinsEarned = 0,
  onOpenPrizeWheel,
}) => {
  const [address, setAddress] = useState<ShippingAddress>(() => ({
    ...EMPTY_ADDRESS,
    fullName: savedCustomer?.fullName || authUser?.displayName || '',
    email: savedCustomer?.email || authUser?.email || '',
    phone: savedCustomer?.phone || '',
    cpf: savedCustomer?.cpf || '',
    cep: savedCustomer?.cep || '',
    street: savedCustomer?.street || '',
    number: savedCustomer?.number || '',
    complement: savedCustomer?.complement || '',
    neighborhood: savedCustomer?.neighborhood || '',
    city: savedCustomer?.city || '',
    state: savedCustomer?.state || '',
  }));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [expressShipping, setExpressShipping] = useState(false);
  const [shippingQuotes, setShippingQuotes] = useState<ShippingQuoteOption[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const [quoteSource, setQuoteSource] = useState<'melhor_envio' | 'simulation' | null>(null);
  const [quotingShipping, setQuotingShipping] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [installments, setInstallments] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (authUser && !address.email) {
      setAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || authUser.displayName || '',
        email: prev.email || authUser.email || '',
      }));
    }
  }, [authUser, address.email]);

  const baseTotals = calculateCartTotals(
    cart,
    products,
    coupons,
    couponCode,
    paymentMethod,
    expressShipping
  );

  const selectedQuote =
    shippingQuotes.find((q) => q.id === selectedQuoteId) ?? null;

  const effectiveShippingCost = selectedQuote
    ? selectedQuote.price
    : baseTotals.shippingCost;

  const afterCoupon = Math.max(
    0,
    Math.round((baseTotals.subtotal - baseTotals.couponDiscount) * 100) / 100
  );
  const effectiveTotal = Math.max(
    0,
    Math.round((afterCoupon - baseTotals.pixDiscount + effectiveShippingCost) * 100) / 100
  );
  const projectedCoins = calculateEarnedCoinsForOrder(effectiveTotal);
  const amountToNextCoin = calculateAmountToNextCoin(effectiveTotal);

  const successText = theme.isDark ? 'text-emerald-400' : 'text-emerald-700';
  const errorText = theme.isDark ? 'text-rose-400' : 'text-rose-600';
  const selectedOptionCard = theme.isDark
    ? 'border-[#F59E0B] bg-amber-500/10'
    : 'border-[#0B63CE] bg-blue-50/40';
  const unselectedOptionCard = theme.isDark
    ? 'border-zinc-700 hover:border-zinc-500'
    : 'border-slate-200 hover:border-slate-400';

  const handleCalculateMelhorEnvio = async (cepOverride?: string) => {
    const targetCep = cepOverride ?? address.cep;
    if (onlyDigits(targetCep).length !== 8) {
      setQuoteError('Informe um CEP válido com 8 dígitos para cotar no Melhor Envio.');
      return;
    }
    setQuoteError(null);
    setQuotingShipping(true);
    try {
      const itemsPayload = cart
        .map((item) => {
          const p = products.find((prod) => prod.id === item.productId);
          return p ? { quantity: item.quantity, unitPrice: p.price } : null;
        })
        .filter((x): x is { quantity: number; unitPrice: number } => x !== null);

      const result = await quoteMelhorEnvioApi({
        destinationCep: targetCep,
        subtotal: baseTotals.subtotal,
        items: itemsPayload,
      });
      setShippingQuotes(result.quotes);
      setQuoteSource(result.source);
      if (result.quotes.length > 0) {
        setSelectedQuoteId(result.quotes[0].id);
      }
    } catch (err) {
      setQuoteError(
        err instanceof Error ? err.message : 'Não foi possível cotar o frete agora.'
      );
    } finally {
      setQuotingShipping(false);
    }
  };

  const updateField = (field: keyof ShippingAddress, rawValue: string) => {
    let value = rawValue;
    if (field === 'cpf') value = formatCpf(rawValue);
    if (field === 'cep') value = formatCep(rawValue);
    if (field === 'state') value = rawValue.toUpperCase().slice(0, 2);

    setAddress((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }

    if (field === 'cep' && onlyDigits(value).length === 8) {
      void handleCalculateMelhorEnvio(value);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateCheckoutForm(address);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        address,
        paymentMethod,
        installments: paymentMethod === 'credit_card' ? installments : 1,
        expressShipping,
        selectedShipping: selectedQuote ?? undefined,
      });
      setConfirmedOrder(order);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Erro ao registrar o pedido no banco de dados.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className={`border p-6 sm:p-10 ${theme.surfaceBg} ${theme.border}`}>
          <div className={`flex items-center gap-3 mb-4 ${successText}`}>
            <CheckCircle2 className="w-7 h-7 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Pedido Confirmado & Salvo no Banco de Dados
            </span>
          </div>

          <h1 className={`font-display text-3xl sm:text-4xl font-bold mb-2 ${theme.headingText}`}>
            Pedido #{confirmedOrder.id} recebido com sucesso
          </h1>
          <p className={`text-sm mb-6 ${theme.bodyText}`}>
            Os dados do pedido e cadastro foram gravados para <strong className={theme.headingText}>{confirmedOrder.customerEmail}</strong>. Acompanhe o envio e a emissão da Nota Fiscal em Minha Conta.
          </p>

          <div className={`border p-5 mb-6 space-y-2 text-sm ${theme.mutedSurfaceBg} ${theme.border}`}>
            <div className="flex justify-between">
              <span className={theme.bodyText}>Status inicial</span>
              <span className={`font-semibold ${theme.headingText}`}>{confirmedOrder.status}</span>
            </div>
            <div className="flex justify-between">
              <span className={theme.bodyText}>Destino</span>
              <span className={`font-medium ${theme.headingText}`}>
                {confirmedOrder.city} — {confirmedOrder.state} ({confirmedOrder.cep || address.cep})
              </span>
            </div>
            <div className="flex justify-between">
              <span className={theme.bodyText}>Modalidade / Transportadora</span>
              <span className={`font-medium ${theme.headingText}`}>
                {confirmedOrder.shippingCarrier
                  ? `${confirmedOrder.shippingCarrier} · ${confirmedOrder.shippingService}`
                  : expressShipping
                    ? 'Envio Expresso'
                    : 'Envio Padrão'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className={theme.bodyText}>Pagamento</span>
              <span className={`font-medium ${theme.headingText}`}>
                {confirmedOrder.paymentMethod === 'pix'
                  ? 'Pix (5% de desconto aplicado)'
                  : confirmedOrder.paymentMethod === 'credit_card'
                    ? `Cartão de Crédito (${confirmedOrder.installments}x)`
                    : 'Boleto Bancário'}
              </span>
            </div>
            <div className={`flex justify-between pt-2 border-t text-base font-bold ${theme.border} ${theme.headingText}`}>
              <span>Total pago</span>
              <span className="font-mono-tabular">{formatBRL(confirmedOrder.total)}</span>
            </div>
          </div>

          {lastOrderCoinsEarned > 0 && (
            <div
              data-testid="checkout-coins-earned-banner"
              className="border border-amber-500/50 bg-amber-500/10 p-4 mb-6 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <Coins className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
                <div>
                  <p className={`text-sm font-bold ${theme.headingText}`}>
                    Você ganhou +{lastOrderCoinsEarned}{' '}
                    {lastOrderCoinsEarned === 1 ? 'moeda' : 'moedas'} na Roleta Premiada!
                  </p>
                  <p className={`text-xs ${theme.bodyText}`}>
                    Cada R$ {WHEEL_COIN_PURCHASE_STEP},00 em compras libera 1 novo giro de 5%, 10% ou 15% OFF.
                  </p>
                </div>
              </div>
              {onOpenPrizeWheel && (
                <button
                  type="button"
                  onClick={onOpenPrizeWheel}
                  className={`h-9 px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.primaryBtn}`}
                >
                  Girar Roleta Agora
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGoToOrders}
              className={`h-11 px-6 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.primaryBtn}`}
            >
              Acompanhar Meus Pedidos
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className={`h-11 px-6 border text-xs font-semibold uppercase tracking-wide transition-colors ${theme.outlineBtn}`}
            >
              Continuar Comprando
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="relative z-10 max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className={`font-display text-3xl font-bold mb-3 ${theme.headingText}`}>
          Sua sacola está vazia
        </h1>
        <p className={`text-sm mb-6 ${theme.bodyText}`}>
          Adicione ao menos um item antes de prosseguir para o checkout.
        </p>
        <button
          type="button"
          onClick={onBackToStore}
          className={`h-11 px-6 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.darkBtn}`}
        >
          Voltar para a Loja
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className={`relative z-10 flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 sm:mb-8 border-b ${theme.border}`}>
        <div>
          <button
            type="button"
            onClick={onBackToStore}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold mb-2 ${theme.bodyText} hover:underline`}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Voltar para a loja</span>
          </button>
          <h1 className={`font-display text-3xl sm:text-4xl font-bold ${theme.headingText}`}>
            Finalizar Pedido
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {authUser ? (
            <span className={`text-xs font-medium ${successText}`}>
              Conectado: {authUser.email}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void onLoginGoogle()}
              className={`h-9 px-3.5 border text-xs font-semibold transition-colors ${theme.outlineBtn}`}
            >
              Entrar com Google
            </button>
          )}
          <div className={`hidden sm:flex items-center gap-2 text-xs ${theme.bodyText}`}>
            <Lock className={`w-4 h-4 ${successText}`} aria-hidden="true" />
            <span>Ambiente seguro</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-7 space-y-6 sm:space-y-8">
          {/* 1. Customer & Delivery */}
          <section className={`relative z-10 border p-5 sm:p-6 ${theme.surfaceBg} ${theme.border}`}>
            <h2 className={`text-base font-bold pb-3 mb-5 border-b ${theme.headingText} ${theme.subtleBorder}`}>
              1. Dados Pessoais e Endereço de Entrega
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="ck-name" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  Nome Completo *
                </label>
                <input
                  id="ck-name"
                  type="text"
                  value={address.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm focus:outline-none ${theme.inputClass}`}
                  placeholder="Ex: Lucas Almeida"
                />
                {errors.fullName && <p className={`text-xs mt-1 ${errorText}`}>{errors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="ck-email" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  E-mail *
                </label>
                <input
                  id="ck-email"
                  type="email"
                  value={address.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm focus:outline-none ${theme.inputClass}`}
                  placeholder="voce@email.com"
                />
                {errors.email && <p className={`text-xs mt-1 ${errorText}`}>{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="ck-phone" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  WhatsApp / Telefone *
                </label>
                <input
                  id="ck-phone"
                  type="tel"
                  value={address.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm font-mono-tabular focus:outline-none ${theme.inputClass}`}
                  placeholder="(11) 99999-9999"
                />
                {errors.phone && <p className={`text-xs mt-1 ${errorText}`}>{errors.phone}</p>}
              </div>

              <div>
                <label htmlFor="ck-cpf" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  CPF (para Nota Fiscal) *
                </label>
                <input
                  id="ck-cpf"
                  type="text"
                  value={address.cpf}
                  onChange={(e) => updateField('cpf', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm font-mono-tabular focus:outline-none ${theme.inputClass}`}
                  placeholder="000.000.000-00"
                />
                {errors.cpf && <p className={`text-xs mt-1 ${errorText}`}>{errors.cpf}</p>}
              </div>

              <div>
                <label htmlFor="ck-cep" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  CEP *
                </label>
                <div className="flex gap-2">
                  <input
                    id="ck-cep"
                    type="text"
                    value={address.cep}
                    onChange={(e) => updateField('cep', e.target.value)}
                    className={`flex-1 h-10 px-3 border text-sm font-mono-tabular focus:outline-none ${theme.inputClass}`}
                    placeholder="01310-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCalculateMelhorEnvio()}
                    disabled={quotingShipping}
                    className={`h-10 px-3 border text-xs font-semibold whitespace-nowrap ${theme.outlineBtn}`}
                  >
                    {quotingShipping ? 'Cotando...' : 'Calcular'}
                  </button>
                </div>
                {errors.cep && <p className={`text-xs mt-1 ${errorText}`}>{errors.cep}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ck-street" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  Rua / Avenida *
                </label>
                <input
                  id="ck-street"
                  type="text"
                  value={address.street}
                  onChange={(e) => updateField('street', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm focus:outline-none ${theme.inputClass}`}
                  placeholder="Av. Atlântica"
                />
                {errors.street && <p className={`text-xs mt-1 ${errorText}`}>{errors.street}</p>}
              </div>

              <div>
                <label htmlFor="ck-number" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  Número *
                </label>
                <input
                  id="ck-number"
                  type="text"
                  value={address.number}
                  onChange={(e) => updateField('number', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm font-mono-tabular focus:outline-none ${theme.inputClass}`}
                  placeholder="420"
                />
                {errors.number && <p className={`text-xs mt-1 ${errorText}`}>{errors.number}</p>}
              </div>

              <div>
                <label htmlFor="ck-comp" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  Complemento
                </label>
                <input
                  id="ck-comp"
                  type="text"
                  value={address.complement}
                  onChange={(e) => updateField('complement', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm focus:outline-none ${theme.inputClass}`}
                  placeholder="Apto 32"
                />
              </div>

              <div>
                <label htmlFor="ck-city" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  Cidade *
                </label>
                <input
                  id="ck-city"
                  type="text"
                  value={address.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm focus:outline-none ${theme.inputClass}`}
                  placeholder="Santos"
                />
                {errors.city && <p className={`text-xs mt-1 ${errorText}`}>{errors.city}</p>}
              </div>

              <div>
                <label htmlFor="ck-state" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                  UF *
                </label>
                <input
                  id="ck-state"
                  type="text"
                  maxLength={2}
                  value={address.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className={`w-full h-10 px-3 border text-sm font-mono-tabular uppercase focus:outline-none ${theme.inputClass}`}
                  placeholder="SP"
                />
                {errors.state && <p className={`text-xs mt-1 ${errorText}`}>{errors.state}</p>}
              </div>
            </div>
          </section>

          {/* 2. Delivery Mode (Melhor Envio Integrated) */}
          <section className={`relative z-10 border p-6 ${theme.surfaceBg} ${theme.border}`}>
            <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b ${theme.subtleBorder}`}>
              <div className="flex items-center gap-2">
                <Truck className={`w-4 h-4 ${theme.accentText}`} aria-hidden="true" />
                <h2 className={`text-base font-bold ${theme.headingText}`}>
                  2. Frete & Transportadoras (Melhor Envio)
                </h2>
              </div>
              {quoteSource && (
                <span className={`text-[11px] font-mono-tabular ${theme.mutedText}`}>
                  {quoteSource === 'melhor_envio' ? 'Cotação API Melhor Envio' : 'Estimativa Regional'}
                </span>
              )}
            </div>

            {quoteError && (
              <p className={`text-xs mb-3 ${errorText}`}>{quoteError}</p>
            )}

            {shippingQuotes.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {shippingQuotes.map((q) => {
                  const active = q.id === selectedQuoteId;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setSelectedQuoteId(q.id)}
                      className={`p-4 text-left border transition-colors ${
                        active ? selectedOptionCard : unselectedOptionCard
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-1">
                        <div>
                          <span className={`block text-[11px] uppercase font-semibold ${theme.mutedText}`}>
                            {q.company}
                          </span>
                          <span className={`text-sm font-bold ${theme.headingText}`}>{q.name}</span>
                        </div>
                        <span className={`text-xs font-mono-tabular font-bold ${theme.headingText}`}>
                          {q.price === 0 ? 'Grátis' : formatBRL(q.price)}
                        </span>
                      </div>
                      <p className={`text-xs ${theme.mutedText}`}>{q.deliveryRange}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setExpressShipping(false)}
                  className={`p-4 text-left border transition-colors ${
                    !expressShipping ? selectedOptionCard : unselectedOptionCard
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className={`text-sm font-bold ${theme.headingText}`}>Envio Padrão (PAC)</span>
                    <span className={`text-xs font-mono-tabular font-semibold ${theme.headingText}`}>
                      {baseTotals.subtotal >= 299 ? 'Grátis' : 'R$ 24,90'}
                    </span>
                  </div>
                  <p className={`text-xs ${theme.mutedText}`}>Entrega de 3 a 6 dias úteis</p>
                </button>

                <button
                  type="button"
                  onClick={() => setExpressShipping(true)}
                  className={`p-4 text-left border transition-colors ${
                    expressShipping ? selectedOptionCard : unselectedOptionCard
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className={`text-sm font-bold ${theme.headingText}`}>Envio Expresso (SEDEX)</span>
                    <span className={`text-xs font-mono-tabular font-semibold ${theme.headingText}`}>
                      {baseTotals.subtotal >= 299 ? 'R$ 19,90' : 'R$ 39,90'}
                    </span>
                  </div>
                  <p className={`text-xs ${theme.mutedText}`}>Entrega prioritária em 1 a 2 dias úteis</p>
                </button>
              </div>
            )}
          </section>

          {/* 3. Payment Method */}
          <section className={`relative z-10 border p-6 ${theme.surfaceBg} ${theme.border}`}>
            <h2 className={`text-base font-bold pb-3 mb-4 border-b ${theme.headingText} ${theme.subtleBorder}`}>
              3. Forma de Pagamento
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                className={`p-3.5 text-left border transition-colors ${
                  paymentMethod === 'pix' ? selectedOptionCard : unselectedOptionCard
                }`}
              >
                <span className={`block text-sm font-bold ${theme.headingText}`}>Pix</span>
                <span className={`block text-xs font-medium mt-0.5 ${successText}`}>
                  5% de desconto imediato
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credit_card')}
                className={`p-3.5 text-left border transition-colors ${
                  paymentMethod === 'credit_card' ? selectedOptionCard : unselectedOptionCard
                }`}
              >
                <span className={`block text-sm font-bold ${theme.headingText}`}>Cartão de Crédito</span>
                <span className={`block text-xs mt-0.5 ${theme.mutedText}`}>
                  Até 12x sem juros
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('boleto')}
                className={`p-3.5 text-left border transition-colors ${
                  paymentMethod === 'boleto' ? selectedOptionCard : unselectedOptionCard
                }`}
              >
                <span className={`block text-sm font-bold ${theme.headingText}`}>Boleto</span>
                <span className={`block text-xs mt-0.5 ${theme.mutedText}`}>
                  Compensação em 1 dia útil
                </span>
              </button>
            </div>

            {paymentMethod === 'credit_card' && (
              <div>
                <label htmlFor="ck-installments" className={`block text-xs font-semibold mb-1.5 ${theme.bodyText}`}>
                  Parcelamento
                </label>
                <select
                  id="ck-installments"
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                  className={`w-full h-10 px-3 border text-sm font-mono-tabular focus:outline-none ${theme.inputClass}`}
                >
                  {[1, 2, 3, 4, 6, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n}x de {formatBRL(effectiveTotal / n)} sem juros
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>
        </div>

        {/* Sticky Order Summary */}
        <aside className={`relative z-10 lg:col-span-5 lg:sticky lg:top-24 border p-5 sm:p-6 ${theme.mutedSurfaceBg} ${theme.border}`}>
          <h2 className={`text-base font-bold pb-3 mb-4 border-b ${theme.headingText} ${theme.border}`}>
            Resumo do Pedido
          </h2>

          <div className="space-y-3 mb-5 max-h-64 overflow-y-auto pr-1">
            {cart.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              if (!product) return null;
              return (
                <div key={`${item.productId}-${item.size}`} className="flex items-center gap-3">
                  <div className={`w-14 h-12 bg-white border shrink-0 ${theme.border}`}>
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      containerClassName="w-full h-full"
                      className={product.imageCropClass}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold truncate ${theme.headingText}`}>
                      {product.name}
                    </p>
                    <p className={`text-[11px] font-mono-tabular ${theme.mutedText}`}>
                      Tam. {item.size} · Qtd {item.quantity}
                    </p>
                  </div>
                  <span className={`text-xs font-bold font-mono-tabular ${theme.headingText}`}>
                    {formatBRL(product.price * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className={`space-y-2 pt-4 border-t text-sm ${theme.border}`}>
            <div className={`flex justify-between ${theme.bodyText}`}>
              <span>Subtotal</span>
              <span className="font-mono-tabular">{formatBRL(baseTotals.subtotal)}</span>
            </div>
            {baseTotals.couponDiscount > 0 && (
              <div className={`flex justify-between ${successText}`}>
                <span>Cupom ({baseTotals.appliedCoupon?.code})</span>
                <span className="font-mono-tabular">-{formatBRL(baseTotals.couponDiscount)}</span>
              </div>
            )}
            {baseTotals.pixDiscount > 0 && (
              <div className={`flex justify-between ${successText}`}>
                <span>Desconto Pix (5%)</span>
                <span className="font-mono-tabular">-{formatBRL(baseTotals.pixDiscount)}</span>
              </div>
            )}
            <div className={`flex justify-between ${theme.bodyText}`}>
              <span>
                Frete {selectedQuote ? `(${selectedQuote.company} ${selectedQuote.name})` : ''}
              </span>
              <span className="font-mono-tabular">
                {effectiveShippingCost === 0 ? 'Grátis' : formatBRL(effectiveShippingCost)}
              </span>
            </div>
            <div className={`flex justify-between text-lg font-bold pt-3 border-t ${theme.border} ${theme.headingText}`}>
              <span>Total</span>
              <span className="font-mono-tabular">{formatBRL(effectiveTotal)}</span>
            </div>
          </div>

          <div
            data-testid="checkout-coin-preview"
            className={`mt-4 border p-3 text-xs flex items-center gap-2 ${theme.surfaceBg} ${theme.border}`}
          >
            <Coins className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            <span className={theme.bodyText}>
              {projectedCoins > 0 ? (
                <>
                  Esta compra garante{' '}
                  <strong className={theme.headingText}>
                    +{projectedCoins} {projectedCoins === 1 ? 'moeda' : 'moedas'}
                  </strong>{' '}
                  na Roleta Premiada.
                </>
              ) : (
                <>
                  Falta <strong className={theme.headingText}>{formatBRL(amountToNextCoin)}</strong> para
                  ganhar +1 moeda na Roleta Premiada (R$ {WHEEL_COIN_PURCHASE_STEP},00/moeda).
                </>
              )}
            </span>
          </div>

          {submitError && (
            <p className={`mt-4 text-xs font-semibold ${errorText}`}>{submitError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`mt-5 w-full h-12 text-sm font-semibold uppercase tracking-wide transition-colors disabled:opacity-50 ${theme.primaryBtn}`}
          >
            {submitting ? 'Registrando Pedido...' : 'Confirmar Pedido'}
          </button>

          <p className={`mt-3 flex items-center justify-center gap-1.5 text-[11px] ${theme.mutedText}`}>
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Garantia oficial SURF CLUB e emissão de NF-e para CPF.</span>
          </p>
        </aside>
      </form>
    </div>
  );
};
