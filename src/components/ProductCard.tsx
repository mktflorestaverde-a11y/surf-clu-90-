import React from 'react';
import { Heart, Scale, ShoppingBag } from 'lucide-react';
import type { Product } from '../types/store';
import {
  calcDiscountPercent,
  formatBRL,
  getAvailableSizes,
  getCategoryLabel,
} from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  theme: StoreThemeConfig;
  product: Product;
  isFavorite: boolean;
  isCompared: boolean;
  onOpenProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  theme,
  product,
  isFavorite,
  isCompared,
  onOpenProduct,
  onToggleFavorite,
  onToggleCompare,
  onQuickAdd,
}) => {
  const discount = calcDiscountPercent(product.price, product.originalPrice);
  const availableSizes = getAvailableSizes(product);
  const installmentValue = product.price / 12;
  const outOfStock = availableSizes.length === 0;

  return (
    <article
      className={`relative z-10 group flex flex-col border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(8,24,46,0.22)] ${theme.surfaceBg} ${theme.border} ${theme.accentBorder}`}
    >
      <div className="relative aspect-[4/3] w-full bg-[#EFF1F5] overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenProduct(product.id)}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B63CE] focus-visible:ring-inset"
          aria-label={`Ver detalhes de ${product.name}`}
        >
          <ProductImage
            src={product.image}
            alt={`${product.name} - ${product.brand}`}
            containerClassName="w-full h-full"
            className={`transition-transform duration-300 ease-out group-hover:scale-[1.03] ${product.imageCropClass ?? ''}`}
          />
        </button>

        {discount > 0 && (
          <span
            className={`absolute top-2 left-2 sm:top-3 sm:left-3 text-[10px] sm:text-[11px] font-semibold font-mono-tabular px-1.5 sm:px-2 py-0.5 tracking-wide pointer-events-none ${theme.discountBadge}`}
          >
            {theme.id === 'black_friday' ? `-${discount}% OFF` : `-${discount}%`}
          </span>
        )}

        <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onToggleCompare(product.id)}
            aria-label={
              isCompared
                ? `Remover ${product.name} da comparação`
                : `Comparar ${product.name}`
            }
            aria-pressed={isCompared}
            title={isCompared ? 'Remover da comparação' : 'Comparar preço'}
            className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center border transition-colors ${
              isCompared
                ? theme.primaryBtn
                : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white hover:text-slate-950'
            }`}
          >
            <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            aria-label={
              isFavorite
                ? `Remover ${product.name} dos favoritos`
                : `Favoritar ${product.name}`
            }
            aria-pressed={isFavorite}
            className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center border transition-colors ${
              isFavorite
                ? 'bg-white text-rose-600 border-rose-200'
                : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white hover:text-rose-600'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-col flex-1 p-3 sm:p-4">
        <div className={`flex items-center gap-1 text-[11px] sm:text-xs font-medium mb-1 truncate ${theme.mutedText}`}>
          <span className="truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{getCategoryLabel(product.category)}</span>
        </div>

        <h3 className={`text-[13px] sm:text-[15px] font-semibold leading-snug line-clamp-2 mb-2.5 sm:mb-3 ${theme.headingText}`}>
          <button
            type="button"
            onClick={() => onOpenProduct(product.id)}
            className="text-left hover:underline transition-colors"
          >
            {product.name}
          </button>
        </h3>

        <div className={`mt-auto pt-2 border-t ${theme.subtleBorder}`}>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mb-0.5">
            <span className={`text-sm sm:text-base font-bold font-mono-tabular ${theme.id === 'black_friday' && discount > 0 ? 'text-[#F59E0B]' : theme.headingText}`}>
              {formatBRL(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className={`text-[11px] sm:text-xs line-through font-mono-tabular ${theme.mutedText}`}>
                {formatBRL(product.originalPrice)}
              </span>
            )}
          </div>
          {theme.id === 'black_friday' && product.originalPrice && product.originalPrice > product.price && (
            <p className="text-[10px] sm:text-[11px] font-semibold font-mono-tabular text-amber-400 mb-1 truncate">
              Preço Baixo · -{formatBRL(product.originalPrice - product.price)}
            </p>
          )}
          <p className={`text-[11px] sm:text-xs font-mono-tabular mb-2.5 sm:mb-3 truncate ${theme.mutedText}`}>
            12x de {formatBRL(installmentValue)}
          </p>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className={`w-full h-10 px-2.5 sm:px-4 disabled:bg-slate-200 disabled:text-slate-500 text-[11px] sm:text-xs font-semibold tracking-wide uppercase inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap ${theme.darkBtn}`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{outOfStock ? 'Esgotado' : 'Adicionar'}</span>
            <span className="hidden sm:inline">{outOfStock ? 'Esgotado' : 'Adicionar à Sacola'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
