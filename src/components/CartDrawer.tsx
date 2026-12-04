import React, { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import type { CartItem, Coupon, Product } from '../types/store';
import {
  calculateCartTotals,
  formatBRL,
  FREE_SHIPPING_THRESHOLD,
} from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  theme: StoreThemeConfig;
  isOpen: boolean;
  cart: CartItem[];
  products: Product[];
  coupons: Coupon[];
  couponCode: string;
  onApplyCoupon: (code: string) => void;
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onGoToCheckout: () => void;
  onExploreCatalog: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  theme,
  isOpen,
  cart,
  products,
  coupons,
  couponCode,
  onApplyCoupon,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onGoToCheckout,
  onExploreCatalog,
}) => {
  const [couponInput, setCouponInput] = useState(couponCode);

  useEffect(() => {
    setCouponInput(couponCode);
  }, [couponCode]);

  if (!isOpen) return null;

  const totals = calculateCartTotals(cart, products, coupons, couponCode);

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApplyCoupon(couponInput.trim().toUpperCase());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div
        className="fixed inset-0 bg-slate-950/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={`relative w-full max-w-md h-full flex flex-col z-10 shadow-2xl border-l ${theme.surfaceBg} ${theme.border}`}>
        <div className={`flex items-center justify-between px-6 h-16 border-b shrink-0 ${theme.border}`}>
          <div className="flex items-center gap-2.5">
            <ShoppingBag className={`w-5 h-5 ${theme.headingText}`} aria-hidden="true" />
            <h2 className={`font-display text-2xl font-bold ${theme.headingText}`}>
              Sua Sacola
            </h2>
            <span className={`text-xs font-mono-tabular ${theme.mutedText}`}>
              ({totals.itemCount})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className={`w-10 h-10 flex items-center justify-center ${theme.mutedText}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className={`px-6 py-3 border-b shrink-0 ${theme.mutedSurfaceBg} ${theme.border}`}>
            <p className={`text-xs mb-1.5 ${theme.bodyText}`}>
              {totals.freeShippingRemaining === 0 ? (
                <span className="font-semibold text-emerald-500">
                  Você desbloqueou Frete Grátis para todo o Brasil.
                </span>
              ) : (
                <span>
                  Faltam{' '}
                  <strong className={`font-mono-tabular ${theme.headingText}`}>
                    {formatBRL(totals.freeShippingRemaining)}
                  </strong>{' '}
                  para Frete Grátis (acima de {formatBRL(FREE_SHIPPING_THRESHOLD)}).
                </span>
              )}
            </p>
            <div className="w-full h-1.5 bg-slate-200/30 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  theme.id === 'black_friday'
                    ? 'bg-[#F59E0B]'
                    : theme.id === 'christmas'
                      ? 'bg-[#861C24]'
                      : 'bg-[#0B63CE]'
                }`}
                style={{ width: `${totals.freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className={`flex-1 overflow-y-auto px-6 py-4 divide-y ${theme.subtleBorder}`}>
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className={`w-10 h-10 mb-3 opacity-35 ${theme.mutedText}`} aria-hidden="true" />
              <h3 className={`text-base font-bold mb-1 ${theme.headingText}`}>
                Sua sacola está vazia
              </h3>
              <p className={`text-sm max-w-xs mb-6 ${theme.mutedText}`}>
                Explore nossa curadoria esportiva de tênis e vestuário técnico para montar seu pedido.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExploreCatalog();
                }}
                className={`h-10 px-6 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.darkBtn}`}
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              if (!product) return null;
              const maxStock = product.sizes[item.size] ?? 10;

              return (
                <div key={`${item.productId}-${item.size}`} className="py-4 flex gap-4">
                  <div className={`w-24 h-20 bg-[#EFF1F5] shrink-0 border ${theme.border}`}>
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      containerClassName="w-full h-full"
                      className={product.imageCropClass}
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className={`text-[11px] font-medium ${theme.mutedText}`}>
                          {product.brand} · Tam. <strong className={theme.headingText}>{item.size}</strong>
                        </p>
                        <h4 className={`text-sm font-semibold leading-snug truncate ${theme.headingText}`}>
                          {product.name}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.size)}
                        aria-label={`Remover ${product.name} tamanho ${item.size}`}
                        className="text-slate-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-auto pt-3 flex items-center justify-between">
                      <div className={`inline-flex items-center border ${theme.border}`}>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.size, -1)}
                          aria-label={`Diminuir quantidade de ${product.name}`}
                          className={`w-8 h-8 flex items-center justify-center ${theme.bodyText}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className={`w-8 text-center text-xs font-mono-tabular font-semibold ${theme.headingText}`}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= maxStock}
                          onClick={() => onUpdateQty(item.productId, item.size, 1)}
                          aria-label={`Aumentar quantidade de ${product.name}`}
                          className={`w-8 h-8 flex items-center justify-center disabled:opacity-40 ${theme.bodyText}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className={`text-sm font-bold font-mono-tabular ${theme.headingText}`}>
                        {formatBRL(product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className={`border-t p-6 shrink-0 space-y-4 ${theme.surfaceBg} ${theme.border}`}>
            <form onSubmit={handleCouponSubmit} className="flex gap-2">
              <label htmlFor="cart-coupon-input" className="sr-only">
                Cupom de desconto
              </label>
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="cart-coupon-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={`Cupom (ex: ${theme.bannerCoupon})`}
                  className={`w-full h-10 pl-8 pr-3 border text-xs font-mono-tabular uppercase placeholder:normal-case placeholder:font-sans focus:outline-none ${theme.inputClass}`}
                />
              </div>
              <button
                type="submit"
                className={`h-10 px-4 border text-xs font-semibold uppercase tracking-wide transition-colors ${theme.outlineBtn}`}
              >
                Aplicar
              </button>
            </form>

            {totals.couponError && (
              <p className="text-xs text-rose-500 font-medium">{totals.couponError}</p>
            )}
            {totals.appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-emerald-500 font-medium">
                <span>Cupom {totals.appliedCoupon.code} aplicado</span>
                <button
                  type="button"
                  onClick={() => {
                    setCouponInput('');
                    onApplyCoupon('');
                  }}
                  className={`underline ${theme.mutedText}`}
                >
                  Remover
                </button>
              </div>
            )}

            <div className={`space-y-1.5 text-sm pt-2 border-t ${theme.subtleBorder}`}>
              <div className={`flex justify-between ${theme.bodyText}`}>
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatBRL(totals.subtotal)}</span>
              </div>
              {totals.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-500">
                  <span>Desconto do cupom</span>
                  <span className="font-mono-tabular">-{formatBRL(totals.couponDiscount)}</span>
                </div>
              )}
              <div className={`flex justify-between ${theme.bodyText}`}>
                <span>Frete estimado</span>
                <span className="font-mono-tabular">
                  {totals.shippingCost === 0 ? 'Grátis' : formatBRL(totals.shippingCost)}
                </span>
              </div>
              <div className={`flex justify-between text-base font-bold pt-2 border-t ${theme.border} ${theme.headingText}`}>
                <span>Total estimado</span>
                <span className="font-mono-tabular">{formatBRL(totals.total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onGoToCheckout}
              className={`w-full h-12 text-sm font-semibold uppercase tracking-wide transition-colors ${theme.primaryBtn}`}
            >
              Finalizar Compra
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
