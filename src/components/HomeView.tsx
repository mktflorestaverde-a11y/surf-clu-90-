import React from 'react';
import {
  ArrowRight,
  CreditCard,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { PARTNER_BRANDS, STORE_MEDIA } from '../data/seedData';
import type { CategorySlug, Product } from '../types/store';
import { calcDiscountPercent, formatBRL } from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';
import {
  BlackFridayTagIcon,
  ChristmasTreeIcon,
} from './SeasonalDecorations';

interface HomeViewProps {
  theme: StoreThemeConfig;
  products: Product[];
  favorites: string[];
  compareIds: string[];
  onNavigateCategory: (category: CategorySlug, brand?: string) => void;
  onOpenProduct: (productId: string) => void;
  onOpenKit3D: () => void;
  onToggleFavorite: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

const FEATURED_CATEGORIES: {
  slug: Exclude<CategorySlug, 'all' | 'outlet'>;
  title: string;
  subtitle: string;
  image: string;
  cropClass?: string;
}[] = [
  {
    slug: 'tenis',
    title: 'Tênis',
    subtitle: 'Corrida, treino e casual',
    image: STORE_MEDIA.sneakerRunnerNavy,
    cropClass: 'scale-[1.26]',
  },
  {
    slug: 'chinelos',
    title: 'Chinelos',
    subtitle: 'Recuperação pós-treino',
    image: STORE_MEDIA.flipflopBlack,
  },
  {
    slug: 'camisetas',
    title: 'Camisetas',
    subtitle: 'Training & algodão 240g',
    image: STORE_MEDIA.teeCharcoal,
    cropClass: 'scale-[1.3]',
  },
  {
    slug: 'bermudas',
    title: 'Bermudas',
    subtitle: 'Performance stretch & sarja',
    image: STORE_MEDIA.shortsBoardNavy,
  },
  {
    slug: 'acessorios',
    title: 'Acessórios',
    subtitle: 'Bonés e mochilas esportivas',
    image: STORE_MEDIA.capNavy,
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  theme,
  products,
  favorites,
  compareIds,
  onNavigateCategory,
  onOpenProduct,
  onOpenKit3D,
  onToggleFavorite,
  onToggleCompare,
  onQuickAdd,
}) => {
  const bestSellers = [...products]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 4);

  const blackFridayDeals = [...products]
    .filter((p) => p.originalPrice && p.originalPrice > p.price)
    .sort(
      (a, b) =>
        calcDiscountPercent(b.price, b.originalPrice) -
        calcDiscountPercent(a.price, a.originalPrice)
    )
    .slice(0, 4);

  const christmasGifts = [...products]
    .filter((p) => p.featured)
    .slice(0, 4);

  const kickerHighlight =
    theme.id === 'black_friday'
      ? 'text-[#F59E0B]'
      : theme.id === 'christmas'
        ? 'text-[#D4B475]'
        : 'text-[#60A5FA]';

  return (
    <div>
      {/* 1. Hero Editorial Campaign */}
      <section className={`transition-colors ${theme.heroBg}`}>
        <div className="relative max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-hidden">
          <div className="order-1 lg:order-2 lg:col-span-7 relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[480px] bg-slate-900 overflow-hidden">
            <img
              src={theme.heroImage}
              alt={theme.heroImageAlt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              className={`lg:hidden absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t ${theme.heroGradient} to-transparent pointer-events-none`}
              aria-hidden="true"
            />
            <div
              className={`hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r ${theme.heroGradient} to-transparent pointer-events-none`}
              aria-hidden="true"
            />
            {theme.id === 'black_friday' && (
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 bg-[#09090B]/92 border border-[#F59E0B] px-3 py-2 sm:px-4 sm:py-2.5 text-right max-w-xs z-20">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-[#F59E0B]">
                  Ofertas de Preço Baixo
                </span>
                <span className="block font-display text-base sm:text-xl font-bold text-white leading-tight mt-0.5">
                  Até 40% OFF + 5% Pix
                </span>
                <span className="block text-[10px] sm:text-[11px] font-mono-tabular text-zinc-300 mt-0.5">
                  Cupom BLACK15 ativo
                </span>
              </div>
            )}
          </div>

          <div className="order-2 lg:order-1 lg:col-span-5 relative z-10 px-5 pt-4 pb-8 sm:px-8 sm:pt-6 sm:pb-10 lg:px-12 lg:py-20 flex flex-col justify-center">
            {theme.id === 'black_friday' && (
              <div className="inline-flex items-center gap-2 mb-3 self-start bg-[#16161C]/95 border border-[#F59E0B]/60 text-[#F59E0B] px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                <BlackFridayTagIcon className="w-4 h-4 shrink-0" />
                <span>Baixa de Preços · Descontos em Destaque</span>
              </div>
            )}
            <p className={`inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] mb-2.5 sm:mb-4 ${kickerHighlight}`}>
              {theme.id === 'christmas' && (
                <ChristmasTreeIcon className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{theme.heroKicker}</span>
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.02] text-balance mb-3 sm:mb-5">
              {theme.heroTitle}
            </h1>
            <p className="text-white/80 text-sm sm:text-base leading-relaxed max-w-md mb-6 sm:mb-8">
              {theme.heroDescription}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateCategory('all')}
                className={`h-11 px-5 sm:px-6 text-sm font-semibold tracking-wide inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
              >
                <span>{theme.heroPrimaryCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateCategory('outlet')}
                className={`h-11 px-5 border text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${theme.heroSecondaryBtn}`}
              >
                {theme.heroSecondaryCta}
              </button>
            </div>
          </div>
        </div>

        {/* Partner Brand Roster Carousel */}
        <div className={`border-t ${theme.heroBrandBarBg}`}>
          <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
            <span className="text-[11px] sm:text-xs font-medium text-white/65 shrink-0 whitespace-nowrap">
              Marcas oficiais em estoque:
            </span>
            <div
              data-testid="brands-carousel"
              aria-label="Carrossel de marcas oficiais"
              className="brands-carousel-mask flex-1 min-w-0 overflow-hidden"
            >
              <div className="brands-marquee-track items-center">
                {[0, 1, 2].map((pass) => (
                  <div
                    key={pass}
                    aria-hidden={pass > 0 ? 'true' : undefined}
                    className="flex items-center shrink-0"
                  >
                    {PARTNER_BRANDS.map((brand) => (
                      <div key={`${pass}-${brand}`} className="flex items-center shrink-0">
                        <button
                          type="button"
                          tabIndex={pass > 0 ? -1 : undefined}
                          onClick={() => onNavigateCategory('all', brand)}
                          className="font-display text-base sm:text-lg font-bold tracking-[0.14em] uppercase text-white/85 hover:text-white transition-colors whitespace-nowrap px-4 sm:px-7 py-0.5"
                        >
                          {brand}
                        </button>
                        <span className="text-white/25 text-xs select-none" aria-hidden="true">
                          /
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Service Trust Bar */}
      <section aria-label="Benefícios da loja" className={`border-b ${theme.surfaceBg} ${theme.border}`}>
        <div
          className={`relative z-10 max-w-[1280px] mx-auto px-0 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4`}
        >
          <div className={`py-4 px-4 sm:px-5 lg:py-5 lg:pl-0 lg:pr-6 flex items-start gap-2.5 sm:gap-3 border-b border-r lg:border-b-0 ${theme.border}`}>
            <Truck className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 ${theme.accentText}`} aria-hidden="true" />
            <div>
              <h2 className={`text-xs sm:text-sm font-semibold ${theme.headingText}`}>Frete Grátis Brasil</h2>
              <p className={`text-[11px] sm:text-xs mt-0.5 ${theme.mutedText}`}>Acima de R$ 299,00</p>
            </div>
          </div>
          <div className={`py-4 px-4 sm:px-5 lg:py-5 lg:px-6 flex items-start gap-2.5 sm:gap-3 border-b lg:border-b-0 lg:border-r ${theme.border}`}>
            <ShieldCheck className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 ${theme.accentText}`} aria-hidden="true" />
            <div>
              <h2 className={`text-xs sm:text-sm font-semibold ${theme.headingText}`}>Compra Protegida</h2>
              <p className={`text-[11px] sm:text-xs mt-0.5 ${theme.mutedText}`}>Originais com NF-e</p>
            </div>
          </div>
          <div className={`py-4 px-4 sm:px-5 lg:py-5 lg:px-6 flex items-start gap-2.5 sm:gap-3 border-r ${theme.border}`}>
            <CreditCard className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 ${theme.accentText}`} aria-hidden="true" />
            <div>
              <h2 className={`text-xs sm:text-sm font-semibold ${theme.headingText}`}>Até 12x sem juros</h2>
              <p className={`text-[11px] sm:text-xs mt-0.5 ${theme.mutedText}`}>Ou 5% OFF no Pix</p>
            </div>
          </div>
          <div className="py-4 px-4 sm:px-5 lg:py-5 lg:pl-6 lg:pr-0 flex items-start gap-2.5 sm:gap-3">
            <RefreshCw className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 ${theme.accentText}`} aria-hidden="true" />
            <div>
              <h2 className={`text-xs sm:text-sm font-semibold ${theme.headingText}`}>
                {theme.id === 'christmas' ? 'Troca Estendida' : 'Troca Fácil 30 Dias'}
              </h2>
              <p className={`text-[11px] sm:text-xs mt-0.5 ${theme.mutedText}`}>
                {theme.id === 'christmas'
                  ? 'Válida até 31/01 sem custo'
                  : '1ª troca grátis'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. Seasonal Dedicated Merchandising Band */}
      {theme.id === 'black_friday' && blackFridayDeals.length > 0 && (
        <section
          aria-label="Preços Baixos Black Friday"
          className="border-b border-zinc-800 bg-[#0E0E13] py-12"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-7">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F59E0B] mb-1">
                  <BlackFridayTagIcon className="w-4 h-4" />
                  <span>Seleção Preço Baixo Black Friday</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Descontos Reais em Destaque
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateCategory('outlet')}
                className="text-sm font-semibold text-[#F59E0B] hover:text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <span>Ver todas as remarcações</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {blackFridayDeals.map((deal) => {
                const pct = calcDiscountPercent(deal.price, deal.originalPrice);
                const savings = (deal.originalPrice ?? deal.price) - deal.price;
                return (
                  <article
                    key={deal.id}
                    className="relative z-10 bg-[#141419] border border-zinc-800 hover:border-[#F59E0B] transition-colors flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProduct(deal.id)}
                      className="relative aspect-[4/3] w-full bg-[#EFF1F5] overflow-hidden text-left"
                    >
                      <ProductImage
                        src={deal.image}
                        alt={deal.name}
                        containerClassName="w-full h-full"
                        className={deal.imageCropClass}
                      />
                      <span className="absolute top-2.5 left-2.5 bg-[#DC2626] text-white font-mono-tabular text-xs font-bold px-2.5 py-1">
                        -{pct}% OFF
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 bg-[#09090B]/90 border border-[#F59E0B] text-[#F59E0B] text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                        Preço Baixo
                      </span>
                    </button>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-medium text-zinc-400 mb-0.5">
                          {deal.brand}
                        </p>
                        <h3 className="text-sm font-bold text-white leading-snug mb-2">
                          {deal.name}
                        </h3>
                      </div>
                      <div className="pt-2 border-t border-zinc-800">
                        {deal.originalPrice && (
                          <span className="block text-xs line-through font-mono-tabular text-zinc-500">
                            De {formatBRL(deal.originalPrice)}
                          </span>
                        )}
                        <div className="flex items-baseline justify-between gap-2 mt-0.5 mb-2">
                          <span className="text-lg font-bold font-mono-tabular text-[#F59E0B]">
                            {formatBRL(deal.price)}
                          </span>
                          <span className="text-[11px] font-mono-tabular font-semibold text-emerald-400">
                            -{formatBRL(savings)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onQuickAdd(deal)}
                          className="w-full h-9 bg-[#F59E0B] hover:bg-[#D97706] text-zinc-950 text-xs font-bold uppercase tracking-wide transition-colors"
                        >
                          Garantir Desconto
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {theme.id === 'christmas' && christmasGifts.length > 0 && (
        <section
          aria-label="Seleção de Presentes de Natal"
          className="border-b border-[#E6E0D6] bg-[#F3EFE8] py-14"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#861C24] mb-1">
                  <ChristmasTreeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Curadoria Natalina</span>
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
                  Presentes Prontos para Entrega
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateCategory('all')}
                className="text-sm font-semibold text-[#861C24] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <span>Ver guia de presentes</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {christmasGifts.map((gift) => (
                <article
                  key={gift.id}
                  className="relative z-10 group bg-white border border-[#E6E0D6] hover:border-[#861C24] transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProduct(gift.id)}
                    className="relative aspect-[4/3] w-full bg-[#F4F2EE] overflow-hidden text-left"
                  >
                    <ProductImage
                      src={gift.image}
                      alt={gift.name}
                      containerClassName="w-full h-full"
                      className={`transition-transform duration-300 group-hover:scale-[1.03] ${gift.imageCropClass ?? ''}`}
                    />
                  </button>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500 mb-1">
                        <span>{gift.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span>Troca até 31/01</span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-stone-900 leading-snug mb-3">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(gift.id)}
                          className="text-left hover:underline"
                        >
                          {gift.name}
                        </button>
                      </h3>
                    </div>
                    <div className="pt-2.5 border-t border-[#EDE8DF]">
                      <div className="flex items-baseline justify-between gap-2 mb-3">
                        <span className="text-base font-bold font-mono-tabular text-stone-900">
                          {formatBRL(gift.price)}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-stone-500">
                          Cupom NATAL15
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickAdd(gift)}
                        className="w-full h-10 bg-[#0A231B] hover:bg-[#861C24] text-white text-xs font-semibold uppercase tracking-wide transition-colors"
                      >
                        Adicionar à Sacola
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 2. Categorias em Destaque */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="relative z-10 flex items-end justify-between gap-4 mb-6 lg:mb-7">
          <div>
            <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${theme.accentText}`}>
              Departamentos
            </p>
            <h2 className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${theme.headingText}`}>
              Categorias em Destaque
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateCategory('all')}
            className={`text-xs sm:text-sm font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${theme.accentText}`}
          >
            <span>Ver todo catálogo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible">
          {FEATURED_CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onNavigateCategory(cat.slug)}
              className={`relative z-10 group text-left border transition-colors w-[156px] sm:w-[196px] lg:w-auto shrink-0 snap-start ${theme.surfaceBg} ${theme.border} ${theme.accentBorder}`}
            >
              <div className="aspect-[4/3] w-full bg-[#EFF1F5] overflow-hidden">
                <ProductImage
                  src={cat.image}
                  alt={`Categoria ${cat.title}`}
                  containerClassName="w-full h-full"
                  className={`transition-transform duration-300 group-hover:scale-105 ${cat.cropClass ?? ''}`}
                />
              </div>
              <div className={`p-3 sm:p-3.5 border-t ${theme.subtleBorder}`}>
                <h3 className={`text-sm font-bold transition-colors ${theme.headingText}`}>
                  {cat.title}
                </h3>
                <p className={`text-[11px] sm:text-xs mt-0.5 truncate ${theme.mutedText}`}>{cat.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Mais Vendidos */}
      <section className={`border-y py-10 lg:py-14 ${theme.mutedSurfaceBg} ${theme.border}`}>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative z-10 flex items-end justify-between gap-4 mb-6 lg:mb-7">
            <div>
              <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${theme.accentText}`}>
                {theme.id === 'black_friday'
                  ? 'Destaques Black Friday'
                  : theme.id === 'christmas'
                    ? 'Mais Presenteados'
                    : 'Seleção da Semana'}
              </p>
              <h2 className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${theme.headingText}`}>
                Mais Vendidos
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateCategory('all')}
              className={`text-xs sm:text-sm font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${theme.headingText}`}
            >
              <span>Comparar e filtrar</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {bestSellers.map((product) => (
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
        </div>
      </section>

      {/* 4. Lookbook Editorial */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          <div className={`relative z-10 lg:col-span-7 aspect-[4/3] bg-[#EFF1F5] overflow-hidden border ${theme.border}`}>
            <img
              src={STORE_MEDIA.sportLookbook}
              alt="Atletas em pausa de hidratação na pista de corrida ao ar livre vestindo peças esportivas"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="relative z-10 lg:col-span-5">
            <p className={`text-xs font-semibold uppercase tracking-[0.16em] mb-2.5 sm:mb-3 ${theme.accentText}`}>
              {theme.lookbookKicker}
            </p>
            <h2 className={`font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance mb-3 sm:mb-4 ${theme.headingText}`}>
              {theme.lookbookTitle}
            </h2>
            <p className={`text-sm sm:text-base leading-relaxed mb-5 sm:mb-6 ${theme.bodyText}`}>
              {theme.lookbookDescription}
            </p>
            <div className={`grid grid-cols-2 gap-6 py-4 sm:py-5 border-y mb-6 sm:mb-7 ${theme.border}`}>
              <div>
                <span className={`block font-mono-tabular text-xl sm:text-2xl font-bold ${theme.headingText}`}>
                  4-Way
                </span>
                <span className={`text-xs ${theme.mutedText}`}>Elasticidade multidimensional</span>
              </div>
              <div>
                <span className={`block font-mono-tabular text-xl sm:text-2xl font-bold ${theme.headingText}`}>
                  Dry-Tech
                </span>
                <span className={`text-xs ${theme.mutedText}`}>Controle térmico e secagem rápida</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigateCategory('tenis')}
                className={`h-11 px-5 sm:px-6 text-sm font-semibold transition-colors whitespace-nowrap ${theme.darkBtn}`}
              >
                Ver Tênis Esportivos
              </button>
              <button
                type="button"
                onClick={() => onNavigateCategory('bermudas')}
                className={`h-11 px-5 sm:px-6 border text-sm font-semibold transition-colors whitespace-nowrap ${theme.outlineBtn}`}
              >
                Ver Bermudas
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Estúdio Monte seu Kit 3D (Posicionado ao final da vitrine para não dividir atenção no topo) */}
      <section
        data-testid="home-kit3d-section"
        aria-label="Monte seu Kit 3D"
        className={`border-t ${theme.mutedSurfaceBg} ${theme.border}`}
      >
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
          <div
            className={`border p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row md:items-center justify-between gap-5 lg:gap-6 ${theme.surfaceBg} ${theme.border}`}
          >
            <div className="max-w-2xl">
              <p className={`text-xs font-semibold uppercase tracking-[0.16em] mb-2 ${theme.accentText}`}>
                Experiência Interativa · Provador Visual
              </p>
              <h2 className={`font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance mb-2 ${theme.headingText}`}>
                Combine camiseta, bermuda e chinelo no Kit 3D antes de fechar seu pedido
              </h2>
              <p className={`text-sm leading-relaxed ${theme.bodyText}`}>
                Experimente cores, tecidos e tamanhos em tempo real no manequim 3D e leve o conjunto completo para a sacola em um clique.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                data-testid="open-kit3d-section-btn"
                onClick={onOpenKit3D}
                className={`h-11 px-6 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${theme.primaryBtn}`}
              >
                <span>Monte seu Kit 3D</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
