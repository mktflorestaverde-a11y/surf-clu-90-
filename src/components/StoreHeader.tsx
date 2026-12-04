import React, { useState } from 'react';
import {
  Coins,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import type { AppView, CategorySlug } from '../types/store';
import type { StoreThemeConfig } from '../utils/storeTheme';
import {
  BlackFridayTagIcon,
  CandyCaneStripeBar,
  ChristmasTreeIcon,
} from './SeasonalDecorations';
import { SurfClubLogo } from './SurfClubLogo';

interface StoreHeaderProps {
  theme: StoreThemeConfig;
  currentView: AppView;
  activeCategory: CategorySlug;
  cartCount: number;
  wheelCoins: number;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  onNavigateHome: () => void;
  onNavigateCategory: (category: CategorySlug) => void;
  onNavigateView: (view: AppView) => void;
  onOpenCart: () => void;
  onOpenWheel: () => void;
}

const NAV_ITEMS: { label: string; category: CategorySlug }[] = [
  { label: 'Tênis', category: 'tenis' },
  { label: 'Chinelos', category: 'chinelos' },
  { label: 'Camisetas', category: 'camisetas' },
  { label: 'Bermudas', category: 'bermudas' },
  { label: 'Acessórios', category: 'acessorios' },
  { label: 'Outlet', category: 'outlet' },
];

export const StoreHeader: React.FC<StoreHeaderProps> = ({
  theme,
  currentView,
  activeCategory,
  cartCount,
  wheelCoins,
  searchQuery,
  onSearchSubmit,
  onNavigateHome,
  onNavigateCategory,
  onNavigateView,
  onOpenCart,
  onOpenWheel,
}) => {
  const [bannerVisible, setBannerVisible] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState(searchQuery);

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftSearch);
    setSearchOpen(false);
  };

  return (
    <header className={`sticky top-0 z-40 border-b transition-colors ${theme.headerBg}`}>
      {theme.id === 'christmas' && <CandyCaneStripeBar />}
      {bannerVisible && (
        <div
          className={`hidden sm:flex items-center justify-between text-xs px-6 h-8 ${theme.topBannerBg} ${theme.topBannerText}`}
        >
          <div className="max-w-[1280px] w-full mx-auto flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 truncate">
              {theme.id === 'christmas' && (
                <ChristmasTreeIcon className="w-3.5 h-3.5 text-[#D4B475] shrink-0" />
              )}
              {theme.id === 'black_friday' && (
                <BlackFridayTagIcon className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">
                {theme.bannerText}{' '}
                <strong className="font-mono-tabular text-white">{theme.bannerCoupon}</strong>
              </span>
            </span>
            <button
              type="button"
              onClick={() => setBannerVisible(false)}
              aria-label="Fechar aviso promocional"
              className="opacity-70 hover:opacity-100 p-1 transition-opacity shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`lg:hidden w-10 h-10 -ml-1 flex items-center justify-center transition-colors ${theme.headerIconBtn}`}
            aria-label="Abrir menu de navegação"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-sm shrink-0"
            aria-label="SURF CLUB — Ir para página inicial"
          >
            <SurfClubLogo variant={theme.isDark ? 'light' : 'dark'} size="responsive" />
          </button>
        </div>

        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={onNavigateHome}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              currentView === 'home'
                ? theme.headerNavActive
                : `border-transparent ${theme.headerNavText}`
            }`}
          >
            Início
          </button>
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentView === 'catalog' && activeCategory === item.category;
            return (
              <button
                key={item.category}
                type="button"
                onClick={() => onNavigateCategory(item.category)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? theme.headerNavActive
                    : `border-transparent ${theme.headerNavText}`
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setDraftSearch(searchQuery);
              setSearchOpen((prev) => !prev);
            }}
            aria-label="Buscar produtos"
            aria-expanded={searchOpen}
            className={`w-10 h-10 flex items-center justify-center transition-colors ${theme.headerIconBtn}`}
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            data-testid="open-wheel-btn-header-mobile"
            onClick={onOpenWheel}
            aria-label={`Abrir Roleta Premiada (${wheelCoins} moedas)`}
            className={`sm:hidden inline-flex items-center gap-1 h-10 px-2.5 border text-xs font-bold font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${theme.outlineBtn}`}
          >
            <Coins className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            <span>{wheelCoins}</span>
          </button>

          <button
            type="button"
            data-testid="open-wheel-btn"
            onClick={onOpenWheel}
            aria-label={`Abrir Roleta Premiada (${wheelCoins} moedas)`}
            className={`hidden sm:inline-flex items-center gap-1.5 h-10 px-3 border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.outlineBtn}`}
          >
            <Coins className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            <span>Roleta · {wheelCoins}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('account')}
            aria-label="Minha Conta e Favoritos"
            className={`hidden sm:inline-flex items-center gap-1.5 h-10 px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              currentView === 'account'
                ? `${theme.accentText} ${theme.mutedSurfaceBg}`
                : theme.headerIconBtn
            }`}
          >
            <User className="w-4 h-4" aria-hidden="true" />
            <span>Conta</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('admin')}
            aria-label="Abrir Painel Administrativo"
            className={`hidden md:inline-flex items-center gap-1.5 h-10 px-3 border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.headerPanelBtn}`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Painel</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir sacola de compras (${cartCount} itens)`}
            className={`inline-flex items-center gap-1.5 sm:gap-2 h-10 px-3 sm:px-3.5 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 ${theme.headerCartBtn}`}
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sacola</span>
            <span
              className={`font-mono-tabular px-1.5 py-0.5 text-[11px] leading-none ${
                theme.id === 'black_friday'
                  ? 'bg-zinc-950/15 text-zinc-950'
                  : 'bg-white/15 text-white'
              }`}
            >
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className={`border-t px-4 sm:px-6 lg:px-8 py-3 ${theme.mutedSurfaceBg} ${theme.border}`}>
          <form
            onSubmit={handleSearchFormSubmit}
            className="max-w-[760px] mx-auto flex items-center gap-2"
          >
            <label htmlFor="store-search-input" className="sr-only">
              Buscar produtos, marcas ou categorias
            </label>
            <input
              id="store-search-input"
              type="search"
              autoFocus
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Buscar tênis, chinelos, camisetas, bermudas ou marcas..."
              className={`flex-1 h-10 px-3.5 border text-sm focus:outline-none ${theme.inputClass}`}
            />
            <button
              type="submit"
              className={`h-10 px-4 sm:px-5 text-xs font-semibold uppercase tracking-wide transition-colors whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Fechar busca"
              className={`h-10 w-10 flex items-center justify-center border shrink-0 ${theme.outlineBtn}`}
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            className={`relative w-80 max-w-[85vw] h-full flex flex-col border-r shadow-xl z-10 ${theme.surfaceBg} ${theme.border}`}
          >
            <div className={`flex items-center justify-between px-5 h-16 border-b ${theme.border}`}>
              <SurfClubLogo variant={theme.isDark ? 'light' : 'dark'} size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className={`w-10 h-10 flex items-center justify-center ${theme.mutedText}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Menu móvel" className="flex-1 overflow-y-auto p-5 space-y-1">
              <button
                type="button"
                onClick={() => {
                  onNavigateHome();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-3 text-base font-medium transition-colors ${theme.headingText}`}
              >
                Início
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigateCategory('all');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-3 text-base font-medium transition-colors ${theme.headingText}`}
              >
                Todo o Catálogo
              </button>
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => {
                    onNavigateCategory(item.category);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-3 text-base font-medium transition-colors ${theme.bodyText}`}
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                data-testid="open-wheel-btn-mobile"
                onClick={() => {
                  onOpenWheel();
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-3 py-3 text-base font-semibold transition-colors ${theme.headingText}`}
              >
                <Coins className="w-4 h-4 text-amber-500" aria-hidden="true" />
                <span>Roleta Premiada ({wheelCoins} moedas)</span>
              </button>

              <div className={`pt-4 mt-4 border-t space-y-1 ${theme.border}`}>
                <button
                  type="button"
                  data-testid="nav-kit3d-mobile"
                  onClick={() => {
                    onNavigateView('kit3d');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-3 text-sm font-semibold transition-colors ${theme.accentText}`}
                >
                  Monte seu Kit 3D
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateView('account');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-3 text-sm font-medium ${theme.bodyText}`}
                >
                  <User className="w-4 h-4" />
                  <span>Minha Conta e Pedidos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateView('admin');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-3 text-sm font-semibold ${theme.mutedSurfaceBg} ${theme.headingText}`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Painel Administrativo</span>
                </button>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
};
