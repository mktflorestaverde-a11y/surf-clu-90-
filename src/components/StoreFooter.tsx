import React from 'react';
import type { AppView, CategorySlug } from '../types/store';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { SurfClubLogo } from './SurfClubLogo';

interface StoreFooterProps {
  theme: StoreThemeConfig;
  onNavigateCategory: (category: CategorySlug) => void;
  onNavigateView: (view: AppView) => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({
  theme,
  onNavigateCategory,
  onNavigateView,
}) => {
  return (
    <footer className={`border-t transition-colors ${theme.footerBg}`}>
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className={`grid grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b ${theme.footerBorder}`}>
          <div className="col-span-2 lg:col-span-5">
            <SurfClubLogo variant="light" size="responsive" />
            <p className={`mt-4 text-sm leading-relaxed max-w-sm ${theme.footerMutedText}`}>
              Curadoria independente de moda esportiva, tênis de performance e streetwear urbano pensado para transitar do treino à cidade com durabilidade real.
            </p>
          </div>

          <div className="col-span-1 lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Catálogo
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('tenis')}
                  className="hover:text-white transition-colors"
                >
                  Tênis
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('chinelos')}
                  className="hover:text-white transition-colors"
                >
                  Chinelos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('camisetas')}
                  className="hover:text-white transition-colors"
                >
                  Camisetas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('bermudas')}
                  className="hover:text-white transition-colors"
                >
                  Bermudas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('acessorios')}
                  className="hover:text-white transition-colors"
                >
                  Acessórios
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-1 lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Atendimento
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateView('kit3d')}
                  className="hover:text-white transition-colors"
                >
                  Monte seu Kit 3D
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateView('account')}
                  className="hover:text-white transition-colors"
                >
                  Meus Pedidos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateCategory('outlet')}
                  className="hover:text-white transition-colors"
                >
                  Ofertas Outlet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateView('admin')}
                  className="hover:text-white transition-colors"
                >
                  Painel Administrativo
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Condições Comerciais
            </h4>
            <p className={`text-sm leading-relaxed ${theme.footerMutedText}`}>
              Frete grátis em compras a partir de R$ 299,00. Pagamento via Pix com 5% de desconto ou em até 12x sem juros no cartão.
            </p>
            <p className="mt-3 text-xs opacity-80">
              Cupom da campanha:{' '}
              <span className="text-white font-mono-tabular font-semibold">
                {theme.bannerCoupon}
              </span>
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-xs opacity-70">
          <p>© 2026 SURF CLUB Comércio de Vestuário Ltda. Todos os direitos reservados.</p>
          <p>Segurança SSL · Troca facilitada em até 30 dias</p>
        </div>
      </div>
    </footer>
  );
};
