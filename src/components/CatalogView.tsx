import React, { useState } from 'react';
import { Scale, SlidersHorizontal, X } from 'lucide-react';
import type { CategorySlug, FilterState, Product, SortOption } from '../types/store';
import {
  filterAndSortProducts,
  formatBRL,
  getCategoryLabel,
} from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  theme: StoreThemeConfig;
  products: Product[];
  filters: FilterState;
  favorites: string[];
  compareIds: string[];
  onUpdateFilters: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onOpenProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onOpenCompareModal: () => void;
  onQuickAdd: (product: Product) => void;
}

const CATEGORIES: { slug: CategorySlug; label: string }[] = [
  { slug: 'all', label: 'Toda a Loja' },
  { slug: 'tenis', label: 'Tênis' },
  { slug: 'chinelos', label: 'Chinelos' },
  { slug: 'camisetas', label: 'Camisetas' },
  { slug: 'bermudas', label: 'Bermudas' },
  { slug: 'acessorios', label: 'Acessórios' },
  { slug: 'outlet', label: 'Outlet' },
];

const SIZES = ['all', '38', '39', '40', '41', '42', '43', 'P', 'M', 'G', 'GG', 'Único'];

export const CatalogView: React.FC<CatalogViewProps> = ({
  theme,
  products,
  filters,
  favorites,
  compareIds,
  onUpdateFilters,
  onResetFilters,
  onOpenProduct,
  onToggleFavorite,
  onToggleCompare,
  onOpenCompareModal,
  onQuickAdd,
}) => {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const filteredProducts = filterAndSortProducts(products, filters);
  const availableBrands = Array.from(new Set(products.map((p) => p.brand))).sort();

  const filterSidebarContent = (
    <div className="space-y-7">
      <div>
        <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ${theme.headingText}`}>
          Categorias
        </h3>
        <div className="space-y-1">
          {CATEGORIES.map((cat) => {
            const active = filters.category === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onUpdateFilters({ category: cat.slug })}
                className={`w-full text-left px-2.5 py-2 text-sm transition-colors flex items-center justify-between ${
                  active
                    ? `${theme.darkBtn} font-semibold`
                    : `${theme.bodyText} hover:opacity-80`
                }`}
              >
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={`pt-5 border-t ${theme.border}`}>
        <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ${theme.headingText}`}>
          Marca
        </h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onUpdateFilters({ brand: 'all' })}
            className={`w-full text-left px-2.5 py-1.5 text-sm transition-colors ${
              filters.brand === 'all'
                ? `${theme.accentText} font-semibold ${theme.mutedSurfaceBg}`
                : theme.bodyText
            }`}
          >
            Todas as marcas
          </button>
          {availableBrands.map((brand) => (
            <button
              key={brand}
              type="button"
              onClick={() => onUpdateFilters({ brand })}
              className={`w-full text-left px-2.5 py-1.5 text-sm transition-colors ${
                filters.brand === brand
                  ? `${theme.accentText} font-semibold ${theme.mutedSurfaceBg}`
                  : theme.bodyText
              }`}
            >
              {brand}
            </button>
          ))}
        </div>
      </div>

      <div className={`pt-5 border-t ${theme.border}`}>
        <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ${theme.headingText}`}>
          Tamanho Disponível
        </h3>
        <div className="grid grid-cols-4 gap-1.5">
          {SIZES.map((sz) => {
            const active = filters.size === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateFilters({ size: sz })}
                className={`h-9 text-xs font-medium border transition-colors ${
                  active ? theme.darkBtn : theme.outlineBtn
                }`}
              >
                {sz === 'all' ? 'Todos' : sz}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`pt-5 border-t ${theme.border}`}>
        <div className="flex items-center justify-between mb-2">
          <h3 className={`text-xs font-bold uppercase tracking-wider ${theme.headingText}`}>
            Preço Máximo
          </h3>
          <span className={`text-xs font-mono-tabular font-semibold ${theme.bodyText}`}>
            {filters.maxPrice ? formatBRL(filters.maxPrice) : 'Sem limite'}
          </span>
        </div>
        <input
          type="range"
          min={120}
          max={650}
          step={20}
          value={filters.maxPrice ?? 650}
          aria-label="Filtrar por preço máximo"
          onChange={(e) => {
            const val = Number(e.target.value);
            onUpdateFilters({ maxPrice: val >= 650 ? null : val });
          }}
          className="w-full accent-[#0B63CE]"
        />
        <div className={`flex justify-between text-[11px] font-mono-tabular mt-1 ${theme.mutedText}`}>
          <span>R$ 120</span>
          <span>R$ 650+</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onResetFilters}
        className={`w-full h-10 border text-xs font-semibold uppercase tracking-wide transition-colors ${theme.outlineBtn}`}
      >
        Limpar Filtros
      </button>
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24">
      <div className={`relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b mb-6 sm:mb-8 ${theme.border}`}>
        <div>
          <nav aria-label="Breadcrumb" className={`text-xs mb-2 flex items-center gap-1.5 ${theme.mutedText}`}>
            <span>Início</span>
            <span aria-hidden="true">/</span>
            <span className={`font-medium ${theme.headingText}`}>
              {getCategoryLabel(filters.category)}
            </span>
          </nav>
          <h1 className={`font-display text-3xl sm:text-4xl font-bold tracking-tight ${theme.headingText}`}>
            {getCategoryLabel(filters.category)}
            {filters.brand !== 'all' ? ` · ${filters.brand}` : ''}
          </h1>
          {filters.search.trim().length > 0 && (
            <p className={`text-sm mt-1 ${theme.bodyText}`}>
              Resultados para: <strong className={theme.headingText}>"{filters.search}"</strong>
              <button
                type="button"
                onClick={() => onUpdateFilters({ search: '' })}
                className={`ml-2 text-xs font-semibold hover:underline ${theme.accentText}`}
              >
                Limpar busca
              </button>
            </p>
          )}
        </div>

        <div className="w-full md:w-auto flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <span className={`text-xs font-mono-tabular whitespace-nowrap ${theme.mutedText}`}>
            {filteredProducts.length} {filteredProducts.length === 1 ? 'produto' : 'produtos'}
          </span>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className={`lg:hidden h-10 px-4 border text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 ${theme.outlineBtn}`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Filtros</span>
            </button>

            <label htmlFor="catalog-sort" className="sr-only">
              Ordenar produtos
            </label>
            <select
              id="catalog-sort"
              value={filters.sort}
              onChange={(e) => onUpdateFilters({ sort: e.target.value as SortOption })}
              className={`h-10 px-3 border text-xs font-medium focus:outline-none flex-1 sm:flex-none min-w-0 ${theme.inputClass}`}
            >
              <option value="featured">Ordenar: Mais Relevantes</option>
              <option value="price_asc">Menor Preço</option>
              <option value="price_desc">Maior Preço</option>
              <option value="discount_desc">Maior Desconto</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="relative z-10 hidden lg:block lg:col-span-3">{filterSidebarContent}</aside>

        <div className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className={`relative z-10 border p-8 sm:p-12 text-center ${theme.mutedSurfaceBg} ${theme.border}`}>
              <h2 className={`text-lg font-bold mb-2 ${theme.headingText}`}>
                Nenhum produto encontrado com esses filtros
              </h2>
              <p className={`text-sm max-w-md mx-auto mb-6 ${theme.bodyText}`}>
                Tente remover o filtro de tamanho ou ampliar a faixa de preço para ver todo o acervo disponível.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className={`h-10 px-6 text-xs font-semibold uppercase tracking-wide transition-colors ${theme.darkBtn}`}
              >
                Ver Todos os Produtos
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  theme={theme}
                  product={product}
                  isFavorite={favorites.includes(product.id)}
                  isCompared={compareIds.includes(product.id)}
                  onOpenProduct={onOpenProduct}
                  onToggleFavorite={onToggleFavorite}
                  onToggleCompare={onToggleCompare}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className={`relative w-80 max-w-[85vw] h-full overflow-y-auto p-6 z-10 shadow-xl ${theme.surfaceBg}`}>
            <div className={`flex items-center justify-between pb-4 mb-5 border-b ${theme.border}`}>
              <h2 className={`text-base font-bold ${theme.headingText}`}>Filtrar Catálogo</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Fechar filtros"
                className={`w-10 h-10 flex items-center justify-center ${theme.mutedText}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterSidebarContent}
          </div>
        </div>
      )}

      {compareIds.length > 0 && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-xl px-4 sm:px-5 py-3.5 shadow-xl border flex items-center justify-between gap-4 ${theme.heroBg} ${theme.border}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Scale className={`w-4 h-4 shrink-0 ${theme.accentText}`} aria-hidden="true" />
            <span className="text-xs sm:text-sm font-medium truncate">
              <strong className="font-mono-tabular">{compareIds.length}</strong>/3 produtos para comparar preços
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenCompareModal}
            className={`h-9 px-4 text-xs font-semibold uppercase tracking-wide whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
          >
            Comparar Agora
          </button>
        </div>
      )}
    </div>
  );
};
