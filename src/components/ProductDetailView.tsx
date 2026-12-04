import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import type { CategorySlug, Product } from '../types/store';
import {
  calcDiscountPercent,
  calcPixPrice,
  estimateShippingByCep,
  formatBRL,
  getAvailableSizes,
  getCategoryLabel,
  type ShippingEstimate,
} from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductImage } from './ProductImage';

interface ProductDetailViewProps {
  theme: StoreThemeConfig;
  product: Product;
  relatedProducts: Product[];
  isFavorite: boolean;
  onBack: () => void;
  onNavigateCategory: (category: CategorySlug) => void;
  onOpenProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (productId: string, size: string, openDrawer?: boolean) => void;
  onBuyNow: (productId: string, size: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  theme,
  product,
  relatedProducts,
  isFavorite,
  onBack,
  onNavigateCategory,
  onOpenProduct,
  onToggleFavorite,
  onAddToCart,
  onBuyNow,
}) => {
  const availableSizes = getAvailableSizes(product);
  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0] ?? '');
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'returns'>('desc');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [cepInput, setCepInput] = useState('');
  const [cepResult, setCepResult] = useState<ShippingEstimate | { error: string } | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    const firstAvailable = getAvailableSizes(product)[0] ?? '';
    setSelectedSize(firstAvailable);
    setSizeError(null);
    setAddedFeedback(false);
  }, [product]);

  const sizeEntries = Object.entries(product.sizes);
  const selectedStock = selectedSize ? product.sizes[selectedSize] ?? 0 : 0;
  const discount = calcDiscountPercent(product.price, product.originalPrice);
  const pixPrice = calcPixPrice(product.price);

  const handleAdd = () => {
    if (!selectedSize || selectedStock <= 0) {
      setSizeError('Selecione um tamanho disponível.');
      return;
    }
    setSizeError(null);
    onAddToCart(product.id, selectedSize, true);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuy = () => {
    if (!selectedSize || selectedStock <= 0) {
      setSizeError('Selecione um tamanho disponível.');
      return;
    }
    setSizeError(null);
    onBuyNow(product.id, selectedSize);
  };

  const handleCalculateCep = (e: React.FormEvent) => {
    e.preventDefault();
    setCepResult(estimateShippingByCep(cepInput, product.price));
  };

  return (
    <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className={`flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b ${theme.border}`}>
        <nav aria-label="Breadcrumb" className={`text-xs flex items-center gap-1.5 ${theme.mutedText}`}>
          <button type="button" onClick={onBack} className="hover:underline">
            Início
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigateCategory(product.category)}
            className="hover:underline"
          >
            {getCategoryLabel(product.category)}
          </button>
          <span aria-hidden="true">/</span>
          <span className={`font-medium ${theme.headingText}`}>{product.name}</span>
        </nav>

        <button
          type="button"
          onClick={onBack}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${theme.bodyText}`}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div className={`relative aspect-[4/3] bg-[#EFF1F5] border overflow-hidden ${theme.border}`}>
            <ProductImage
              src={product.image}
              alt={`${product.name} — ${product.colorName}`}
              containerClassName="w-full h-full"
              className={product.imageCropClass}
            />
            {discount > 0 && (
              <span className={`absolute top-4 left-4 text-xs font-semibold font-mono-tabular px-2.5 py-1 ${theme.discountBadge}`}>
                -{discount}% OFF
              </span>
            )}
          </div>

          <div className={`grid grid-cols-3 gap-4 border p-4 text-xs ${theme.mutedSurfaceBg} ${theme.border}`}>
            <div>
              <span className={`block uppercase tracking-wider text-[11px] ${theme.mutedText}`}>
                Material
              </span>
              <span className={`block font-medium mt-1 leading-snug ${theme.headingText}`}>
                {product.material}
              </span>
            </div>
            <div>
              <span className={`block uppercase tracking-wider text-[11px] ${theme.mutedText}`}>
                Modelagem
              </span>
              <span className={`block font-medium mt-1 leading-snug ${theme.headingText}`}>
                {product.fit}
              </span>
            </div>
            <div>
              <span className={`block uppercase tracking-wider text-[11px] ${theme.mutedText}`}>
                Cor Oficial
              </span>
              <span className={`inline-flex items-center gap-1.5 font-medium mt-1 ${theme.headingText}`}>
                <span
                  className="w-3 h-3 border border-slate-400 inline-block shrink-0"
                  style={{ backgroundColor: product.colorHex }}
                  aria-hidden="true"
                />
                {product.colorName}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className={`flex flex-wrap items-center gap-2 text-xs font-medium mb-2 ${theme.mutedText}`}>
            <span>{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">SKU {product.sku}</span>
            <span aria-hidden="true">·</span>
            <span>{getCategoryLabel(product.category)}</span>
          </div>

          <h1 className={`font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4 ${theme.headingText}`}>
            {product.name}
          </h1>

          <div className={`pb-5 mb-6 border-b ${theme.border}`}>
            {product.originalPrice && product.originalPrice > product.price && (
              <p className={`text-sm line-through font-mono-tabular ${theme.mutedText}`}>
                De {formatBRL(product.originalPrice)}
              </p>
            )}
            <div className="flex items-baseline gap-3 mt-0.5">
              <span className={`text-3xl font-bold font-mono-tabular ${theme.headingText}`}>
                {formatBRL(product.price)}
              </span>
              <span className="text-xs font-semibold text-emerald-500 font-mono-tabular">
                {formatBRL(pixPrice)} no Pix (-5%)
              </span>
            </div>
            <p className={`text-sm font-mono-tabular mt-1 ${theme.bodyText}`}>
              ou 12x de {formatBRL(product.price / 12)} sem juros no cartão
            </p>
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2.5">
              <span className={`text-xs font-bold uppercase tracking-wider ${theme.headingText}`}>
                Selecionar Tamanho
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${theme.accentText}`}
              >
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guia de Tamanhos</span>
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Tamanhos disponíveis">
              {sizeEntries.map(([size, qty]) => {
                const available = qty > 0;
                const isSelected = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={!available}
                    onClick={() => {
                      setSelectedSize(size);
                      setSizeError(null);
                    }}
                    className={`h-11 text-sm font-mono-tabular font-semibold border transition-colors ${
                      !available
                        ? 'opacity-40 line-through cursor-not-allowed'
                        : isSelected
                          ? theme.darkBtn
                          : theme.outlineBtn
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 min-h-[20px]">
              {sizeError ? (
                <p className="text-xs font-semibold text-rose-500">{sizeError}</p>
              ) : selectedSize ? (
                <p className={`text-xs font-mono-tabular ${theme.bodyText}`}>
                  {selectedStock > 3
                    ? `Disponível para envio imediato (${selectedStock} em estoque no tamanho ${selectedSize})`
                    : selectedStock > 0
                      ? `Últimas ${selectedStock} unidades no tamanho ${selectedSize}`
                      : 'Tamanho temporariamente esgotado'}
                </p>
              ) : (
                <p className="text-xs text-rose-500 font-medium">
                  Produto esgotado em todos os tamanhos.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2.5 mb-7">
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={availableSizes.length === 0}
                onClick={handleAdd}
                className={`flex-1 h-12 px-6 disabled:opacity-40 text-sm font-semibold uppercase tracking-wide inline-flex items-center justify-center gap-2 transition-colors ${theme.primaryBtn}`}
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Adicionado à Sacola</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    <span>Adicionar à Sacola</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(product.id)}
                aria-label={isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                aria-pressed={isFavorite}
                className={`w-12 h-12 border flex items-center justify-center transition-colors ${
                  isFavorite
                    ? 'border-rose-400 bg-rose-50 text-rose-600'
                    : theme.outlineBtn
                }`}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={availableSizes.length === 0}
              onClick={handleBuy}
              className={`w-full h-11 disabled:opacity-40 text-xs font-semibold uppercase tracking-wider transition-colors ${theme.darkBtn}`}
            >
              Comprar Agora
            </button>
          </div>

          <div className={`border p-4 mb-7 ${theme.mutedSurfaceBg} ${theme.border}`}>
            <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2.5 ${theme.headingText}`}>
              <Truck className={`w-4 h-4 ${theme.accentText}`} aria-hidden="true" />
              <span>Consultar Prazo e Frete</span>
            </div>
            <form onSubmit={handleCalculateCep} className="flex gap-2">
              <label htmlFor="pdp-cep-input" className="sr-only">
                CEP para cálculo de frete
              </label>
              <input
                id="pdp-cep-input"
                type="text"
                inputMode="numeric"
                maxLength={9}
                value={cepInput}
                onChange={(e) => setCepInput(e.target.value)}
                placeholder="Digite seu CEP (ex: 01310-100)"
                className={`flex-1 h-10 px-3 border text-sm font-mono-tabular placeholder:font-sans focus:outline-none ${theme.inputClass}`}
              />
              <button
                type="submit"
                className={`h-10 px-4 text-xs font-semibold uppercase tracking-wide transition-colors shrink-0 ${theme.darkBtn}`}
              >
                Calcular
              </button>
            </form>

            {cepResult && (
              <div className={`mt-3 pt-3 border-t text-xs ${theme.border}`}>
                {'error' in cepResult ? (
                  <p className="text-rose-500 font-medium">{cepResult.error}</p>
                ) : (
                  <div className={`space-y-1.5 ${theme.bodyText}`}>
                    <p className={`font-semibold ${theme.headingText}`}>{cepResult.regionLabel}</p>
                    <div className="flex justify-between">
                      <span>Entrega Padrão ({cepResult.standardDays})</span>
                      <span className={`font-mono-tabular font-semibold ${theme.headingText}`}>
                        {cepResult.standardCost === 0
                          ? 'Grátis'
                          : formatBRL(cepResult.standardCost)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Entrega Expressa ({cepResult.expressDays})</span>
                      <span className={`font-mono-tabular font-semibold ${theme.headingText}`}>
                        {formatBRL(cepResult.expressCost)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <div className={`flex border-b gap-6 ${theme.border}`} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'desc'}
                onClick={() => setActiveTab('desc')}
                className={`pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  activeTab === 'desc'
                    ? `${theme.headerNavActive}`
                    : `border-transparent ${theme.mutedText}`
                }`}
              >
                Descrição
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'specs'}
                onClick={() => setActiveTab('specs')}
                className={`pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  activeTab === 'specs'
                    ? `${theme.headerNavActive}`
                    : `border-transparent ${theme.mutedText}`
                }`}
              >
                Especificações
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'returns'}
                onClick={() => setActiveTab('returns')}
                className={`pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors ${
                  activeTab === 'returns'
                    ? `${theme.headerNavActive}`
                    : `border-transparent ${theme.mutedText}`
                }`}
              >
                Trocas & Garantia
              </button>
            </div>

            <div className={`py-4 text-sm leading-relaxed ${theme.bodyText}`}>
              {activeTab === 'desc' && <p>{product.description}</p>}
              {activeTab === 'specs' && (
                <ul className="space-y-2">
                  {product.details.map((detail) => (
                    <li key={detail} className="flex items-start gap-2">
                      <span className={`font-bold ${theme.accentText}`} aria-hidden="true">
                        —
                      </span>
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              )}
              {activeTab === 'returns' && (
                <div className="flex items-start gap-3">
                  <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${theme.accentText}`} aria-hidden="true" />
                  <p>
                    Produto 100% original com garantia oficial contra defeitos de fabricação por 90 dias. Primeira troca gratuita em até 30 dias após o recebimento.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section className={`mt-16 pt-12 border-t ${theme.border}`}>
          <h2 className={`font-display text-2xl font-bold mb-6 ${theme.headingText}`}>
            Combine com este estilo
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {relatedProducts.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onOpenProduct(rel.id)}
                className={`group text-left border transition-colors ${theme.surfaceBg} ${theme.border} ${theme.accentBorder}`}
              >
                <div className="aspect-[4/3] bg-[#EFF1F5] overflow-hidden">
                  <ProductImage
                    src={rel.image}
                    alt={rel.name}
                    containerClassName="w-full h-full"
                    className={`group-hover:scale-105 transition-transform duration-300 ${rel.imageCropClass ?? ''}`}
                  />
                </div>
                <div className="p-3.5">
                  <p className={`text-xs ${theme.mutedText}`}>{rel.brand}</p>
                  <p className={`text-sm font-semibold truncate mt-0.5 ${theme.headingText}`}>
                    {rel.name}
                  </p>
                  <p className={`text-sm font-bold font-mono-tabular mt-1 ${theme.headingText}`}>
                    {formatBRL(rel.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65"
          role="dialog"
          aria-modal="true"
          aria-labelledby="size-guide-title"
        >
          <div className={`w-full max-w-lg border shadow-2xl p-6 ${theme.surfaceBg} ${theme.border}`}>
            <div className={`flex items-center justify-between pb-4 mb-4 border-b ${theme.border}`}>
              <h3 id="size-guide-title" className={`font-display text-2xl font-bold ${theme.headingText}`}>
                Guia de Medidas SURF CLUB
              </h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Fechar guia de tamanhos"
                className={`w-9 h-9 flex items-center justify-center ${theme.mutedText}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className={`text-xs mb-4 ${theme.bodyText}`}>
              Referência padrão para calçados (comprimento da palmilha) e vestuário (largura x comprimento).
            </p>
            <table className="w-full text-xs text-left border-collapse font-mono-tabular">
              <thead>
                <tr className={`border-b uppercase ${theme.border} ${theme.mutedText}`}>
                  <th className="py-2">Tamanho</th>
                  <th className="py-2">Calçados (cm)</th>
                  <th className="py-2">Camisetas (L x A)</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${theme.subtleBorder} ${theme.headingText}`}>
                <tr>
                  <td className="py-2 font-semibold">38 / P</td>
                  <td className="py-2">25,5 cm</td>
                  <td className="py-2">54 x 71 cm</td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">40 / M</td>
                  <td className="py-2">26,8 cm</td>
                  <td className="py-2">57 x 74 cm</td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">42 / G</td>
                  <td className="py-2">28,0 cm</td>
                  <td className="py-2">60 x 77 cm</td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">44 / GG</td>
                  <td className="py-2">29,3 cm</td>
                  <td className="py-2">63 x 80 cm</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
