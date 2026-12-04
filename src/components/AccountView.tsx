import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  FileText,
  Heart,
  LogIn,
  LogOut,
  Package,
  Truck,
  UserCheck,
} from 'lucide-react';
import type { CustomerRecord, InvoiceRecord, Order, Product } from '../types/store';
import { formatCep, formatCpf } from '../utils/fiscalLogic';
import { formatBRL } from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { DanfeModal } from './DanfeModal';
import { ProductImage } from './ProductImage';

interface AccountViewProps {
  theme: StoreThemeConfig;
  authUser: User | null;
  orders: Order[];
  invoices: InvoiceRecord[];
  favoriteProducts: Product[];
  savedCustomer?: CustomerRecord | null;
  onLoginGoogle: () => Promise<void>;
  onLogoutGoogle: () => Promise<void>;
  onSaveCustomerProfile: (profile: Partial<CustomerRecord>) => Promise<void>;
  onOpenProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onExploreCatalog: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  theme,
  authUser,
  orders,
  invoices,
  favoriteProducts,
  savedCustomer,
  onLoginGoogle,
  onLogoutGoogle,
  onSaveCustomerProfile,
  onOpenProduct,
  onToggleFavorite,
  onExploreCatalog,
}) => {
  const [tab, setTab] = useState<'orders' | 'profile' | 'favorites'>('orders');
  const [viewingInvoice, setViewingInvoice] = useState<InvoiceRecord | null>(null);

  const [profileForm, setProfileForm] = useState({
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
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  useEffect(() => {
    if (savedCustomer || authUser) {
      setProfileForm((prev) => ({
        fullName: savedCustomer?.fullName || prev.fullName || authUser?.displayName || '',
        email: savedCustomer?.email || prev.email || authUser?.email || '',
        phone: savedCustomer?.phone || prev.phone,
        cpf: savedCustomer?.cpf || prev.cpf,
        cep: savedCustomer?.cep || prev.cep,
        street: savedCustomer?.street || prev.street,
        number: savedCustomer?.number || prev.number,
        complement: savedCustomer?.complement || prev.complement,
        neighborhood: savedCustomer?.neighborhood || prev.neighborhood,
        city: savedCustomer?.city || prev.city,
        state: savedCustomer?.state || prev.state,
      }));
    } else {
      setProfileForm({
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
      });
    }
  }, [savedCustomer, authUser]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      await onSaveCustomerProfile({
        ...profileForm,
        userId: authUser?.uid,
      });
      setProfileMessage('Cadastro e endereço salvos na base de dados.');
    } catch (err) {
      setProfileMessage(
        err instanceof Error ? err.message : 'Erro ao atualizar seus dados.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="relative z-10 max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header + Auth Bar */}
      <div className={`flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b mb-8 ${theme.border}`}>
        <div>
          <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${theme.accentText}`}>
            Área do Cliente
          </p>
          <h1 className={`font-display text-3xl sm:text-4xl font-bold ${theme.headingText}`}>
            Minha Conta SURF CLUB
          </h1>
          {authUser ? (
            <div className="flex items-center gap-3 mt-2">
              <span className={`text-xs font-medium ${theme.bodyText}`}>
                Sessão Google ativa: <strong>{authUser.email}</strong>
              </span>
              <button
                type="button"
                onClick={() => void onLogoutGoogle()}
                className={`inline-flex items-center gap-1 text-xs font-semibold underline ${theme.mutedText}`}
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void onLoginGoogle()}
                className={`h-9 px-4 text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-2 transition-colors ${theme.primaryBtn}`}
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Entrar com Google</span>
              </button>
              <span className={`text-xs ${theme.mutedText}`}>
                Sincronize seus pedidos e notas fiscais em nuvem.
              </span>
            </div>
          )}
        </div>

        <div className={`inline-flex flex-wrap border p-1 ${theme.mutedSurfaceBg} ${theme.border}`}>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-4 py-2 text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'orders' ? `${theme.surfaceBg} ${theme.headingText} shadow-xs` : theme.mutedText
            }`}
          >
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pedidos ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`px-4 py-2 text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'profile' ? `${theme.surfaceBg} ${theme.headingText} shadow-xs` : theme.mutedText
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Meus Dados</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`px-4 py-2 text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === 'favorites' ? `${theme.surfaceBg} ${theme.headingText} shadow-xs` : theme.mutedText
            }`}
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Favoritos ({favoriteProducts.length})</span>
          </button>
        </div>
      </div>

      {tab === 'orders' && (
        orders.length === 0 ? (
          <div className={`border p-10 text-center ${theme.mutedSurfaceBg} ${theme.border}`}>
            <p className={`text-base font-bold mb-2 ${theme.headingText}`}>
              Você ainda não possui pedidos
            </p>
            <button
              type="button"
              onClick={onExploreCatalog}
              className={`mt-3 h-10 px-6 text-xs font-semibold uppercase ${theme.darkBtn}`}
            >
              Explorar Produtos
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const orderInvoice = invoices.find(
                (inv) => inv.id === order.invoiceId || inv.orderId === order.id
              );

              return (
                <div key={order.id} className={`border p-5 ${theme.surfaceBg} ${theme.border}`}>
                  <div className={`flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b ${theme.subtleBorder}`}>
                    <div className={`flex flex-wrap items-center gap-3 text-xs ${theme.mutedText}`}>
                      <span className={`font-mono-tabular text-sm font-bold ${theme.headingText}`}>
                        Pedido #{order.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{order.createdAt}</span>
                      <span aria-hidden="true">·</span>
                      <span>{order.customerName}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {order.trackingCode && (
                        <span className={`inline-flex items-center gap-1.5 text-xs font-mono-tabular px-2.5 py-1 border ${theme.mutedSurfaceBg} ${theme.border} ${theme.bodyText}`}>
                          <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{order.trackingCode}</span>
                        </span>
                      )}
                      {orderInvoice && (
                        <button
                          type="button"
                          onClick={() => setViewingInvoice(orderInvoice)}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 border transition-colors ${theme.outlineBtn}`}
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>NF-e nº {orderInvoice.number}</span>
                        </button>
                      )}
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 border ${
                          order.status === 'Entregue'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : order.status === 'Em Envio'
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : order.status === 'Cancelado'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {order.status}
                      </span>
                      <span className={`font-mono-tabular text-sm font-bold ${theme.headingText}`}>
                        {formatBRL(order.total)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {order.items.map((item, idx) => (
                      <div key={`${item.productId}-${idx}`} className="flex items-center gap-3">
                        <div className={`w-16 h-12 bg-[#EFF1F5] border shrink-0 ${theme.border}`}>
                          <ProductImage
                            src={item.image}
                            alt={item.productName}
                            containerClassName="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold truncate ${theme.headingText}`}>
                            {item.productName}
                          </p>
                          <p className={`text-xs font-mono-tabular ${theme.mutedText}`}>
                            Tam. {item.size} · {item.quantity}x {formatBRL(item.unitPrice)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleProfileSubmit}
          className={`border p-6 space-y-5 ${theme.surfaceBg} ${theme.border}`}
        >
          <div>
            <h2 className={`text-lg font-bold ${theme.headingText}`}>
              Ficha Cadastral & Endereço de Entrega
            </h2>
            <p className={`text-xs mt-0.5 ${theme.mutedText}`}>
              Dados utilizados para emissão de Nota Fiscal e cálculo automático de frete no Melhor Envio.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="acc-name" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Nome Completo *
              </label>
              <input
                id="acc-name"
                type="text"
                required
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                className={`w-full h-10 px-3 border text-sm ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-email" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                E-mail *
              </label>
              <input
                id="acc-email"
                type="email"
                required
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className={`w-full h-10 px-3 border text-sm ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-phone" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Telefone / WhatsApp
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className={`w-full h-10 px-3 border text-sm font-mono-tabular ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-cpf" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                CPF
              </label>
              <input
                id="acc-cpf"
                type="text"
                value={profileForm.cpf}
                onChange={(e) => setProfileForm({ ...profileForm, cpf: formatCpf(e.target.value) })}
                className={`w-full h-10 px-3 border text-sm font-mono-tabular ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-cep" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                CEP
              </label>
              <input
                id="acc-cep"
                type="text"
                value={profileForm.cep}
                onChange={(e) => setProfileForm({ ...profileForm, cep: formatCep(e.target.value) })}
                className={`w-full h-10 px-3 border text-sm font-mono-tabular ${theme.inputClass}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="acc-street" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Rua / Avenida
              </label>
              <input
                id="acc-street"
                type="text"
                value={profileForm.street}
                onChange={(e) => setProfileForm({ ...profileForm, street: e.target.value })}
                className={`w-full h-10 px-3 border text-sm ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-number" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Número
              </label>
              <input
                id="acc-number"
                type="text"
                value={profileForm.number}
                onChange={(e) => setProfileForm({ ...profileForm, number: e.target.value })}
                className={`w-full h-10 px-3 border text-sm font-mono-tabular ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-comp" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Complemento
              </label>
              <input
                id="acc-comp"
                type="text"
                value={profileForm.complement}
                onChange={(e) => setProfileForm({ ...profileForm, complement: e.target.value })}
                className={`w-full h-10 px-3 border text-sm ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-city" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                Cidade
              </label>
              <input
                id="acc-city"
                type="text"
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                className={`w-full h-10 px-3 border text-sm ${theme.inputClass}`}
              />
            </div>

            <div>
              <label htmlFor="acc-state" className={`block text-xs font-semibold mb-1 ${theme.bodyText}`}>
                UF
              </label>
              <input
                id="acc-state"
                type="text"
                maxLength={2}
                value={profileForm.state}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, state: e.target.value.toUpperCase() })
                }
                className={`w-full h-10 px-3 border text-sm font-mono-tabular uppercase ${theme.inputClass}`}
              />
            </div>
          </div>

          {profileMessage && (
            <p className={`text-xs font-semibold ${theme.accentText}`}>{profileMessage}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className={`h-11 px-6 text-xs font-semibold uppercase tracking-wide transition-colors disabled:opacity-50 ${theme.primaryBtn}`}
            >
              {savingProfile ? 'Salvando...' : 'Salvar Cadastro'}
            </button>
          </div>
        </form>
      )}

      {tab === 'favorites' && (
        favoriteProducts.length === 0 ? (
          <div className={`border p-10 text-center ${theme.mutedSurfaceBg} ${theme.border}`}>
            <p className={`text-base font-bold mb-2 ${theme.headingText}`}>
              Nenhum item favoritado ainda
            </p>
            <p className={`text-sm mb-5 ${theme.bodyText}`}>
              Salve os produtos que você gostou para comparar preços e voltar rapidamente.
            </p>
            <button
              type="button"
              onClick={onExploreCatalog}
              className={`h-10 px-6 text-xs font-semibold uppercase tracking-wide ${theme.darkBtn}`}
            >
              Ver Coleção
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {favoriteProducts.map((product) => (
              <div key={product.id} className={`border flex flex-col ${theme.surfaceBg} ${theme.border}`}>
                <button
                  type="button"
                  onClick={() => onOpenProduct(product.id)}
                  className="aspect-[4/3] bg-[#EFF1F5] block w-full overflow-hidden"
                >
                  <ProductImage
                    src={product.image}
                    alt={product.name}
                    containerClassName="w-full h-full"
                    className={product.imageCropClass}
                  />
                </button>
                <div className="p-4 flex-1 flex flex-col">
                  <p className={`text-xs ${theme.mutedText}`}>{product.brand}</p>
                  <h3 className={`text-sm font-bold mt-0.5 mb-2 ${theme.headingText}`}>
                    {product.name}
                  </h3>
                  <p className={`text-base font-bold font-mono-tabular mt-auto mb-3 ${theme.headingText}`}>
                    {formatBRL(product.price)}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.id)}
                      className={`flex-1 h-9 text-xs font-semibold uppercase ${theme.darkBtn}`}
                    >
                      Escolher Tamanho
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(product.id)}
                      className={`h-9 px-3 border text-xs font-medium ${theme.outlineBtn}`}
                    >
                      Remover
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <DanfeModal
        invoice={viewingInvoice}
        onClose={() => setViewingInvoice(null)}
      />
    </div>
  );
};
