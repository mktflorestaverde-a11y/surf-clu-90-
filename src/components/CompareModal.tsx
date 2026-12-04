import React from 'react';
import { X } from 'lucide-react';
import type { Product } from '../types/store';
import {
  calcDiscountPercent,
  calcPixPrice,
  formatBRL,
  getAvailableSizes,
  getCategoryLabel,
} from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductImage } from './ProductImage';

interface CompareModalProps {
  theme: StoreThemeConfig;
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onRemove: (productId: string) => void;
  onOpenProduct: (productId: string) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  theme,
  products,
  isOpen,
  onClose,
  onRemove,
  onOpenProduct,
}) => {
  if (!isOpen || products.length === 0) return null;

  const lowestPrice = Math.min(...products.map((p) => p.price));
  const successText = theme.isDark ? 'text-emerald-400' : 'text-emerald-700';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto border shadow-2xl ${theme.surfaceBg} ${theme.border}`}>
        <div className={`flex items-center justify-between px-6 py-4 border-b sticky top-0 z-10 ${theme.surfaceBg} ${theme.border}`}>
          <div>
            <h2 id="compare-modal-title" className={`font-display text-2xl font-bold ${theme.headingText}`}>
              Comparativo de Preços e Especificações
            </h2>
            <p className={`text-xs ${theme.mutedText}`}>
              Analise lado a lado valores à vista no Pix, parcelamento e disponibilidade.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comparativo"
            className={`w-10 h-10 flex items-center justify-center ${theme.headerIconBtn}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className={`border-b ${theme.border}`}>
                <th className={`py-3 pr-4 w-40 text-xs font-semibold uppercase tracking-wider align-bottom ${theme.mutedText}`}>
                  Atributo
                </th>
                {products.map((product) => (
                  <th key={product.id} className="p-3 align-top min-w-[180px]">
                    <div className="relative aspect-[4/3] bg-[#EFF1F5] mb-3">
                      <ProductImage
                        src={product.image}
                        alt={product.name}
                        containerClassName="w-full h-full"
                        className={product.imageCropClass}
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remover ${product.name}`}
                        className="absolute top-2 right-2 w-7 h-7 bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className={`text-xs font-medium ${theme.mutedText}`}>
                      {product.brand} · {getCategoryLabel(product.category)}
                    </p>
                    <p className={`font-bold mt-0.5 leading-snug ${theme.headingText}`}>
                      {product.name}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${theme.isDark ? 'divide-zinc-800' : 'divide-slate-200'}`}>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  Preço no Cartão
                </td>
                {products.map((p) => (
                  <td key={p.id} className="p-3 font-mono-tabular">
                    <span
                      className={`text-base font-bold ${
                        p.price === lowestPrice && products.length > 1
                          ? theme.accentText
                          : theme.headingText
                      }`}
                    >
                      {formatBRL(p.price)}
                    </span>
                    {p.price === lowestPrice && products.length > 1 && (
                      <span className={`block text-[11px] font-sans font-semibold mt-0.5 ${successText}`}>
                        Menor preço comparado
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  No Pix (5% off)
                </td>
                {products.map((p) => (
                  <td key={p.id} className={`p-3 font-mono-tabular font-semibold ${successText}`}>
                    {formatBRL(calcPixPrice(p.price))}
                  </td>
                ))}
              </tr>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  Parcelamento
                </td>
                {products.map((p) => (
                  <td key={p.id} className={`p-3 font-mono-tabular ${theme.bodyText}`}>
                    12x de {formatBRL(p.price / 12)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  Desconto Atual
                </td>
                {products.map((p) => {
                  const pct = calcDiscountPercent(p.price, p.originalPrice);
                  return (
                    <td key={p.id} className={`p-3 font-mono-tabular ${theme.bodyText}`}>
                      {pct > 0 ? `-${pct}%` : 'Preço cheio'}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  Material
                </td>
                {products.map((p) => (
                  <td key={p.id} className={`p-3 text-xs leading-relaxed ${theme.bodyText}`}>
                    {p.material}
                  </td>
                ))}
              </tr>
              <tr>
                <td className={`py-3 pr-4 text-xs font-semibold uppercase ${theme.mutedText}`}>
                  Tamanhos em Estoque
                </td>
                {products.map((p) => (
                  <td key={p.id} className={`p-3 text-xs font-mono-tabular ${theme.headingText}`}>
                    {getAvailableSizes(p).join(', ') || 'Esgotado'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4" />
                {products.map((p) => (
                  <td key={p.id} className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProduct(p.id);
                      }}
                      className={`w-full h-9 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.darkBtn}`}
                    >
                      Ver Produto
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
