import { STORE_MEDIA } from '../data/seedData';
import type { StoreThemeId } from '../types/store';

export interface StoreThemeConfig {
  id: StoreThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  heroImage: string;
  heroImageAlt: string;
  bannerText: string;
  bannerCoupon: string;
  heroKicker: string;
  heroTitle: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  lookbookKicker: string;
  lookbookTitle: string;
  lookbookDescription: string;
  // Color & Surface classes
  pageBg: string;
  surfaceBg: string;
  mutedSurfaceBg: string;
  border: string;
  subtleBorder: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  topBannerBg: string;
  topBannerText: string;
  headerBg: string;
  headerNavText: string;
  headerNavActive: string;
  headerIconBtn: string;
  headerPanelBtn: string;
  headerCartBtn: string;
  heroBg: string;
  heroGradient: string;
  heroBrandBarBg: string;
  heroSecondaryBtn: string;
  accentText: string;
  accentBorder: string;
  primaryBtn: string;
  darkBtn: string;
  outlineBtn: string;
  discountBadge: string;
  inputClass: string;
  footerBg: string;
  footerBorder: string;
  footerMutedText: string;
}

export const STORE_THEMES: Record<StoreThemeId, StoreThemeConfig> = {
  default: {
    id: 'default',
    name: 'Padrão Esportivo',
    subtitle: 'Azul marinho e cobalto — identidade oficial SURF CLUB.',
    isDark: false,
    heroImage: STORE_MEDIA.heroEditorial,
    heroImageAlt:
      'Atleta subindo escadaria urbana em treino ao ar livre com camiseta preta, bermuda esportiva e tênis',
    bannerText: 'Frete grátis para todo o Brasil acima de R$ 299,00 · Parcele em até 12x sem juros · Use o cupom',
    bannerCoupon: 'SURF10',
    heroKicker: 'Performance & Streetwear',
    heroTitle: 'Vista a onda. Viva o agora.',
    heroDescription:
      'Curadoria esportiva SURF CLUB com tênis de alta resposta, malhas respiráveis e peças técnicas feitas para o treino e o ritmo urbano.',
    heroPrimaryCta: 'Explorar Coleção',
    heroSecondaryCta: 'Ver Outlet',
    lookbookKicker: 'Esporte & Movimento',
    lookbookTitle: 'Do treino matinal ao ritmo da cidade.',
    lookbookDescription:
      'Cada peça do acervo SURF CLUB é selecionada por respirabilidade, elasticidade e resistência ao desgaste diário. Tecidos Dry-Tech de secagem rápida, algodão 240g e calçados com amortecimento real.',
    pageBg: 'bg-white text-slate-900',
    surfaceBg: 'bg-white',
    mutedSurfaceBg: 'bg-[#F6F7F9]',
    border: 'border-slate-200',
    subtleBorder: 'border-slate-100',
    headingText: 'text-slate-900',
    bodyText: 'text-slate-600',
    mutedText: 'text-slate-500',
    topBannerBg: 'bg-[#08182E]',
    topBannerText: 'text-slate-200',
    headerBg: 'bg-white border-slate-200',
    headerNavText: 'text-slate-700 hover:text-[#08182E]',
    headerNavActive: 'border-[#0B63CE] text-[#08182E] font-semibold',
    headerIconBtn: 'text-slate-700 hover:text-[#08182E] hover:bg-slate-100',
    headerPanelBtn: 'border-slate-200 text-slate-700 hover:border-slate-300 hover:text-[#08182E] hover:bg-slate-50',
    headerCartBtn: 'bg-[#08182E] hover:bg-[#0B63CE] text-white',
    heroBg: 'bg-[#08182E] text-white',
    heroGradient: 'from-[#08182E]',
    heroBrandBarBg: 'bg-[#061224] border-slate-800',
    heroSecondaryBtn: 'border-slate-600 hover:border-slate-300 text-slate-200 hover:text-white',
    accentText: 'text-[#0B63CE]',
    accentBorder: 'hover:border-[#0B63CE]',
    primaryBtn: 'bg-[#0B63CE] hover:bg-[#094FA6] text-white',
    darkBtn: 'bg-[#08182E] hover:bg-[#0B63CE] text-white',
    outlineBtn: 'border-slate-300 hover:border-slate-900 text-slate-900 bg-white',
    discountBadge: 'bg-[#08182E] text-white',
    inputClass: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0B63CE]',
    footerBg: 'bg-[#08182E] text-slate-300 border-slate-800',
    footerBorder: 'border-slate-800/80',
    footerMutedText: 'text-slate-400',
  },
  black_friday: {
    id: 'black_friday',
    name: 'Black Friday',
    subtitle: 'Obsidiana fosca, contraste alto e destaque âmbar-ouro para ofertas.',
    isDark: true,
    heroImage: STORE_MEDIA.heroBlackFriday,
    heroImageAlt:
      'Campanha Black Friday SURF CLUB com tênis de corrida preto, camiseta técnica e etiqueta de desconto -40% OFF sobre blocos escuros',
    bannerText: 'BLACK FRIDAY SURF CLUB · Ofertas exclusivas em tênis e vestuário técnico · Use o cupom',
    bannerCoupon: 'BLACK15',
    heroKicker: 'Black Friday · Edição Especial',
    heroTitle: 'Black Friday. Performance máxima.',
    heroDescription:
      'Condições especiais de temporada em tênis de corrida, treinamento e peças essenciais. Estoque limitado com envio imediato para todo o Brasil.',
    heroPrimaryCta: 'Ver Ofertas Black',
    heroSecondaryCta: 'Explorar Outlet',
    lookbookKicker: 'Seleção Black Friday',
    lookbookTitle: 'Equipamento de alta resposta com valor de temporada.',
    lookbookDescription:
      'Garanta tênis com amortecimento responsivo, camisetas heavyweight e bermudas stretch com condições exclusivas de Black Friday e 5% extra no Pix.',
    pageBg: 'bg-[#09090B] text-zinc-100',
    surfaceBg: 'bg-[#121216]',
    mutedSurfaceBg: 'bg-[#16161B]',
    border: 'border-zinc-800',
    subtleBorder: 'border-zinc-800/80',
    headingText: 'text-zinc-50',
    bodyText: 'text-zinc-300',
    mutedText: 'text-zinc-400',
    topBannerBg: 'bg-[#141418] border-b border-zinc-800',
    topBannerText: 'text-amber-300',
    headerBg: 'bg-[#0B0B0E] border-zinc-800',
    headerNavText: 'text-zinc-300 hover:text-white',
    headerNavActive: 'border-[#F59E0B] text-white font-semibold',
    headerIconBtn: 'text-zinc-300 hover:text-white hover:bg-zinc-800',
    headerPanelBtn: 'border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-white hover:bg-zinc-800',
    headerCartBtn: 'bg-[#F59E0B] hover:bg-[#D97706] text-zinc-950',
    heroBg: 'bg-[#0D0D11] text-white',
    heroGradient: 'from-[#0D0D11]',
    heroBrandBarBg: 'bg-[#060608] border-zinc-800',
    heroSecondaryBtn: 'border-zinc-600 hover:border-amber-400 text-zinc-200 hover:text-white',
    accentText: 'text-[#F59E0B]',
    accentBorder: 'hover:border-[#F59E0B]',
    primaryBtn: 'bg-[#F59E0B] hover:bg-[#D97706] text-zinc-950',
    darkBtn: 'bg-zinc-100 hover:bg-[#F59E0B] text-zinc-950',
    outlineBtn: 'border-zinc-700 hover:border-amber-400 text-zinc-100 bg-[#121216]',
    discountBadge: 'bg-[#DC2626] text-white',
    inputClass: 'bg-[#18181D] border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus:border-[#F59E0B]',
    footerBg: 'bg-[#050507] text-zinc-300 border-zinc-800',
    footerBorder: 'border-zinc-800',
    footerMutedText: 'text-zinc-400',
  },
  christmas: {
    id: 'christmas',
    name: 'Edição Natalina',
    subtitle: 'Verde pinho profundo, ouro champanhe e bordeaux clássico.',
    isDark: false,
    heroImage: STORE_MEDIA.heroChristmas,
    heroImageAlt:
      'Campanha de Natal SURF CLUB com tênis esportivos, malhas técnicas, gorro natalino e pinheiros iluminados',
    bannerText: 'Edição de Fim de Ano SURF CLUB · Troca estendida até 31 de janeiro · Cupom',
    bannerCoupon: 'NATAL15',
    heroKicker: 'Edição de Fim de Ano · Curadoria Natalina',
    heroTitle: 'Presenteie movimento. Viva o agora.',
    heroDescription:
      'Seleção especial de tênis de performance, malhas encorpadas e acessórios técnicos com troca facilitada estendida para presentear com precisão.',
    heroPrimaryCta: 'Explorar Presentes',
    heroSecondaryCta: 'Ver Ofertas',
    lookbookKicker: 'Curadoria de Fim de Ano',
    lookbookTitle: 'Peças duráveis para iniciar o próximo ano em ritmo máximo.',
    lookbookDescription:
      'Combine calçados de alta resposta, algodão 240g e acessórios versáteis em uma seleção pensada para quem vive o esporte todos os dias.',
    pageBg: 'bg-[#FAF8F4] text-stone-900',
    surfaceBg: 'bg-white',
    mutedSurfaceBg: 'bg-[#F3EFE8]',
    border: 'border-[#E6E0D6]',
    subtleBorder: 'border-[#EDE8DF]',
    headingText: 'text-stone-900',
    bodyText: 'text-stone-600',
    mutedText: 'text-stone-500',
    topBannerBg: 'bg-[#0A231B]',
    topBannerText: 'text-[#EAE3D2]',
    headerBg: 'bg-[#FAF8F4] border-[#E6E0D6]',
    headerNavText: 'text-stone-700 hover:text-[#0A231B]',
    headerNavActive: 'border-[#861C24] text-[#0A231B] font-semibold',
    headerIconBtn: 'text-stone-700 hover:text-[#0A231B] hover:bg-stone-200/60',
    headerPanelBtn: 'border-[#D8D0C4] text-stone-800 hover:border-[#0A231B] hover:bg-[#F3EFE8]',
    headerCartBtn: 'bg-[#0A231B] hover:bg-[#861C24] text-white',
    heroBg: 'bg-[#0A231B] text-white',
    heroGradient: 'from-[#0A231B]',
    heroBrandBarBg: 'bg-[#071A14] border-[#153A2E]',
    heroSecondaryBtn: 'border-[#D4B475]/45 hover:border-[#D4B475] text-[#F5EFE2] hover:text-white',
    accentText: 'text-[#861C24]',
    accentBorder: 'hover:border-[#861C24]',
    primaryBtn: 'bg-[#861C24] hover:bg-[#6D161D] text-white',
    darkBtn: 'bg-[#0A231B] hover:bg-[#861C24] text-white',
    outlineBtn: 'border-[#D8D0C4] hover:border-[#0A231B] text-stone-900 bg-white',
    discountBadge: 'bg-[#861C24] text-white',
    inputClass: 'bg-white border-[#D8D0C4] text-stone-900 placeholder:text-stone-400 focus:border-[#861C24]',
    footerBg: 'bg-[#071A14] text-stone-200 border-[#153A2E]',
    footerBorder: 'border-[#153A2E]',
    footerMutedText: 'text-stone-300',
  },
};

export function getStoreTheme(themeId: StoreThemeId): StoreThemeConfig {
  return STORE_THEMES[themeId] ?? STORE_THEMES.default;
}
