import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import type { Product } from '../types/store';
import {
  buildCuratedComboSelection,
  calculateKitPricing,
  getDefaultSizeForProduct,
  getKitCatalog,
  KIT_CAMERA_PRESETS,
  resolveKitSelection,
  type KitCameraPreset,
  type KitSelectionIds,
  type KitSlotKey,
  type MannequinPose,
} from '../utils/kit3dLogic';
import { calcDiscountPercent, formatBRL } from '../utils/storeLogic';
import type { StoreThemeConfig } from '../utils/storeTheme';
import { Mannequin3DCanvas } from './Mannequin3DCanvas';
import { ProductImage } from './ProductImage';

interface Kit3DViewProps {
  theme: StoreThemeConfig;
  products: Product[];
  onBackHome: () => void;
  onOpenProduct: (productId: string) => void;
  onAddKitToCart: (
    items: { productId: string; size: string }[]
  ) => void;
}

const SLOT_META: {
  key: KitSlotKey;
  step: string;
  label: string;
  cameraPreset: KitCameraPreset;
}[] = [
  { key: 'shirt', step: '01', label: 'Camisa', cameraPreset: 'shirt' },
  { key: 'shorts', step: '02', label: 'Bermuda', cameraPreset: 'shorts' },
  { key: 'sandal', step: '03', label: 'Chinelo', cameraPreset: 'sandals' },
];

export const Kit3DView: React.FC<Kit3DViewProps> = ({
  theme,
  products,
  onBackHome,
  onOpenProduct,
  onAddKitToCart,
}) => {
  const catalog = useMemo(() => getKitCatalog(products), [products]);

  const [selection, setSelection] = useState<KitSelectionIds>(() => ({
    shirtId: catalog.shirts[0]?.id,
    shortsId: catalog.shorts[0]?.id,
    sandalId: catalog.sandals[0]?.id,
  }));
  const [activeSlot, setActiveSlot] = useState<KitSlotKey>('shirt');
  const [cameraPreset, setCameraPreset] = useState<KitCameraPreset>('full');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [pose, setPose] = useState<MannequinPose>('athletic');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [comboIndex, setComboIndex] = useState(0);

  const resolved = useMemo(
    () => resolveKitSelection(products, selection),
    [products, selection]
  );

  const pricing = useMemo(
    () =>
      calculateKitPricing([resolved.shirt, resolved.shorts, resolved.sandal]),
    [resolved]
  );

  const activeProducts =
    activeSlot === 'shirt'
      ? catalog.shirts
      : activeSlot === 'shorts'
        ? catalog.shorts
        : catalog.sandals;

  const activeResolvedSlot =
    activeSlot === 'shirt'
      ? resolved.shirt
      : activeSlot === 'shorts'
        ? resolved.shorts
        : resolved.sandal;

  const handleSelectProduct = (slot: KitSlotKey, product: Product) => {
    const defaultSize = getDefaultSizeForProduct(product);
    setSelection((prev) => {
      if (slot === 'shirt') {
        return { ...prev, shirtId: product.id, shirtSize: defaultSize };
      }
      if (slot === 'shorts') {
        return { ...prev, shortsId: product.id, shortsSize: defaultSize };
      }
      return { ...prev, sandalId: product.id, sandalSize: defaultSize };
    });
  };

  const handleSelectSize = (slot: KitSlotKey, size: string) => {
    setSelection((prev) => {
      if (slot === 'shirt') return { ...prev, shirtSize: size };
      if (slot === 'shorts') return { ...prev, shortsSize: size };
      return { ...prev, sandalSize: size };
    });
  };

  const handleActivateSlot = (slot: KitSlotKey, focusCamera = false) => {
    setActiveSlot(slot);
    if (focusCamera) {
      const meta = SLOT_META.find((m) => m.key === slot);
      if (meta) {
        setCameraPreset(meta.cameraPreset);
        setCameraRequestNonce((n) => n + 1);
      }
    }
  };

  const handleTriggerPreset = (preset: KitCameraPreset) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
  };

  const handleShuffleCombo = () => {
    const nextIdx = comboIndex + 1;
    setComboIndex(nextIdx);
    setSelection(buildCuratedComboSelection(products, nextIdx));
    handleTriggerPreset('full');
  };

  const handleAddCompleteKit = () => {
    const kitItems: { productId: string; size: string }[] = [];
    if (resolved.shirt) {
      kitItems.push({
        productId: resolved.shirt.product.id,
        size: resolved.shirt.size,
      });
    }
    if (resolved.shorts) {
      kitItems.push({
        productId: resolved.shorts.product.id,
        size: resolved.shorts.size,
      });
    }
    if (resolved.sandal) {
      kitItems.push({
        productId: resolved.sandal.product.id,
        size: resolved.sandal.size,
      });
    }
    if (kitItems.length > 0) {
      onAddKitToCart(kitItems);
    }
  };

  return (
    <section
      aria-label="Monte seu Kit 3D"
      className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6"
    >
      {/* Top Header Strip */}
      <div
        className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 mb-5 border-b ${theme.border}`}
      >
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-2 transition-colors ${theme.accentText}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voltar para a loja</span>
          </button>
          <h1
            className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${theme.headingText}`}
          >
            Monte seu Kit 3D
          </h1>
          <p className={`text-sm mt-1 ${theme.bodyText}`}>
            Combine camisa, bermuda e chinelo no provador interativo em 360° e leve o conjunto completo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleShuffleCombo}
            className={`h-10 px-4 border text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-2 transition-colors whitespace-nowrap ${theme.outlineBtn}`}
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sugerir Combinação</span>
          </button>
          <button
            type="button"
            onClick={() => handleTriggerPreset('full')}
            className={`h-10 px-4 border text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-2 transition-colors whitespace-nowrap ${theme.outlineBtn}`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Resetar Câmera</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid: 3D Stage (Left) + Configurator Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Interactive 3D Viewport Stage */}
        <div
          className={`lg:col-span-7 xl:col-span-8 border overflow-hidden ${theme.surfaceBg} ${theme.border}`}
        >
          <div className="relative h-[380px] sm:h-[480px] lg:h-[545px] w-full">
            <Mannequin3DCanvas
              shirtProduct={resolved.shirt?.product ?? null}
              shortsProduct={resolved.shorts?.product ?? null}
              sandalProduct={resolved.sandal?.product ?? null}
              activeSlot={activeSlot}
              cameraPreset={cameraPreset}
              cameraRequestNonce={cameraRequestNonce}
              pose={pose}
              isDarkTheme={theme.isDark}
              onSelectSlot={(slot) => handleActivateSlot(slot, true)}
            />

            {/* Minimal Non-Intrusive Studio Caption */}
            <div
              className={`absolute top-3 left-3 px-3 py-1.5 border text-[11px] font-medium pointer-events-none ${theme.surfaceBg} ${theme.border} ${theme.bodyText}`}
            >
              Arraste para girar 360° · Scroll para zoom · Clique na peça para focar
            </div>

            {/* Top-right Pose Switch */}
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setPose((p) => (p === 'athletic' ? 'neutral' : 'athletic'))
                }
                className={`h-8 px-3 border text-[11px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${theme.surfaceBg} ${theme.border} ${theme.headingText}`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Postura: {pose === 'athletic' ? 'Atlética' : 'Reta'}</span>
              </button>
            </div>
          </div>

          {/* Solid Bottom Studio Camera Bar (never overlapping WebGL canvas with blur) */}
          <div className={`border-t ${theme.mutedSurfaceBg} ${theme.border}`}>
            <div className="px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                <Camera className={`w-3.5 h-3.5 ${theme.accentText}`} aria-hidden="true" />
                <span className={theme.headingText}>Ângulos de Câmera</span>
              </div>
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className={`inline-flex items-center gap-1 text-xs font-medium ${theme.mutedText} hover:opacity-80`}
              >
                <span>{dockCollapsed ? 'Mostrar controles' : 'Recolher'}</span>
                {dockCollapsed ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {!dockCollapsed && (
              <div className="px-4 pb-3.5 flex flex-wrap items-center gap-2">
                {(Object.keys(KIT_CAMERA_PRESETS) as KitCameraPreset[]).map(
                  (presetKey) => {
                    const preset = KIT_CAMERA_PRESETS[presetKey];
                    const isActive = cameraPreset === presetKey;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => handleTriggerPreset(presetKey)}
                        className={`h-8 px-3 border text-xs font-semibold transition-colors whitespace-nowrap ${
                          isActive ? theme.primaryBtn + ' border-transparent' : theme.outlineBtn
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  }
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Kit Slot Selector + Products + Sizes + Checkout */}
        <aside
          aria-label="Configurador de peças do Kit"
          className={`lg:col-span-5 xl:col-span-4 border flex flex-col ${theme.surfaceBg} ${theme.border}`}
        >
          {/* 3 Slot Tabs */}
          <div className={`grid grid-cols-3 border-b ${theme.border}`}>
            {SLOT_META.map((slotMeta) => {
              const isSelected = activeSlot === slotMeta.key;
              const slotData =
                slotMeta.key === 'shirt'
                  ? resolved.shirt
                  : slotMeta.key === 'shorts'
                    ? resolved.shorts
                    : resolved.sandal;

              return (
                <button
                  key={slotMeta.key}
                  type="button"
                  data-testid={`kit-slot-tab-${slotMeta.key}`}
                  onClick={() => handleActivateSlot(slotMeta.key, true)}
                  className={`p-3 text-left border-b-2 transition-colors flex flex-col gap-1 ${
                    isSelected
                      ? `${theme.mutedSurfaceBg} ${theme.headerNavActive}`
                      : `border-transparent ${theme.bodyText} hover:opacity-90`
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`font-mono-tabular text-[10px] font-bold ${theme.mutedText}`}>
                      {slotMeta.step}
                    </span>
                    {slotData && (
                      <span
                        className="w-3 h-3 border border-black/20 shrink-0"
                        style={{ backgroundColor: slotData.product.colorHex }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className={`text-xs font-bold ${theme.headingText}`}>
                    {slotMeta.label}
                  </span>
                  <span className={`text-[11px] truncate ${theme.mutedText}`}>
                    Tam: <strong className={theme.headingText}>{slotData?.size ?? '—'}</strong>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Product Options for Active Slot */}
          <div className="p-3.5 space-y-2.5 max-h-[258px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className={`text-xs font-bold uppercase tracking-wider ${theme.headingText}`}>
                Escolha a {SLOT_META.find((m) => m.key === activeSlot)?.label}
              </h2>
              <span className={`text-[11px] font-mono-tabular ${theme.mutedText}`}>
                {activeProducts.length} opções
              </span>
            </div>

            <div className="space-y-2.5">
              {activeProducts.map((item) => {
                const isActive = activeResolvedSlot?.product.id === item.id;
                const discountPct = calcDiscountPercent(item.price, item.originalPrice);

                return (
                  <div
                    key={item.id}
                    className={`border transition-colors ${
                      isActive
                        ? `border-2 ${theme.isDark ? 'border-[#F59E0B]' : 'border-[#0B63CE]'} ${theme.mutedSurfaceBg}`
                        : `${theme.border} ${theme.surfaceBg}`
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`kit-option-${item.id}`}
                      onClick={() => handleSelectProduct(activeSlot, item)}
                      className="w-full p-2.5 flex items-center gap-3 text-left"
                    >
                      <div className="w-16 h-14 bg-[#EFF1F5] shrink-0 overflow-hidden border border-black/5">
                        <ProductImage
                          src={item.image}
                          alt={item.name}
                          containerClassName="w-full h-full"
                          className={item.imageCropClass}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[11px] font-semibold uppercase tracking-wide ${theme.accentText}`}>
                            {item.brand}
                          </span>
                          {discountPct > 0 && (
                            <span className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 ${theme.discountBadge}`}>
                              -{discountPct}%
                            </span>
                          )}
                        </div>
                        <p className={`text-xs font-bold truncate mt-0.5 ${theme.headingText}`}>
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px]">
                            <span
                              className="w-2.5 h-2.5 border border-black/25 inline-block"
                              style={{ backgroundColor: item.colorHex }}
                              aria-hidden="true"
                            />
                            <span className={theme.mutedText}>{item.colorName}</span>
                          </span>
                          <span className={`text-xs font-bold font-mono-tabular ${theme.headingText}`}>
                            {formatBRL(item.price)}
                          </span>
                        </div>
                      </div>

                      {isActive && (
                        <span
                          className={`w-5 h-5 flex items-center justify-center shrink-0 ${theme.primaryBtn}`}
                          aria-label="Selecionado"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>

                    {isActive && (
                      <div className={`px-2.5 pb-2.5 pt-1.5 border-t flex items-center justify-between gap-2 ${theme.subtleBorder}`}>
                        <span className={`text-[11px] truncate ${theme.mutedText}`}>
                          {item.material}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(item.id)}
                          className={`text-[11px] font-semibold hover:underline shrink-0 ${theme.accentText}`}
                        >
                          Ver ficha
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Size Selector for Active Garment */}
          {activeResolvedSlot && (
            <div className={`px-4 py-3 border-t ${theme.border}`}>
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold ${theme.headingText}`}>
                  Tamanho da peça ({activeResolvedSlot.product.brand})
                </span>
                <span className={`text-xs font-mono-tabular font-bold ${theme.accentText}`}>
                  {activeResolvedSlot.size}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(activeResolvedSlot.product.sizes).map(
                  ([sizeKey, stock]) => {
                    const available = stock > 0;
                    const chosen = activeResolvedSlot.size === sizeKey;
                    return (
                      <button
                        key={sizeKey}
                        type="button"
                        disabled={!available}
                        onClick={() => handleSelectSize(activeSlot, sizeKey)}
                        className={`min-w-[40px] h-8 px-2.5 border text-xs font-mono-tabular font-semibold transition-colors ${
                          !available
                            ? 'opacity-35 line-through cursor-not-allowed border-slate-300'
                            : chosen
                              ? `${theme.primaryBtn} border-transparent`
                              : theme.outlineBtn
                        }`}
                      >
                        {sizeKey}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          )}

          {/* Selected Kit Breakdown + Total + Add to Cart CTA */}
          <div className={`p-4 border-t space-y-3 ${theme.mutedSurfaceBg} ${theme.border}`}>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className={theme.mutedText}>
                  Camisa ({resolved.shirt?.size ?? '—'}):
                </span>
                <span className={`font-medium truncate max-w-[190px] ${theme.headingText}`}>
                  {resolved.shirt?.product.name ?? 'Não selecionada'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={theme.mutedText}>
                  Bermuda ({resolved.shorts?.size ?? '—'}):
                </span>
                <span className={`font-medium truncate max-w-[190px] ${theme.headingText}`}>
                  {resolved.shorts?.product.name ?? 'Não selecionada'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={theme.mutedText}>
                  Chinelo ({resolved.sandal?.size ?? '—'}):
                </span>
                <span className={`font-medium truncate max-w-[190px] ${theme.headingText}`}>
                  {resolved.sandal?.product.name ?? 'Não selecionado'}
                </span>
              </div>
            </div>

            <div className={`pt-3 border-t ${theme.border}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className={`text-xs font-semibold uppercase tracking-wide ${theme.mutedText}`}>
                  Total do Kit ({pricing.itemCount} peças)
                </span>
                <div className="text-right">
                  {pricing.promoSavings > 0 && (
                    <span className={`block text-xs line-through font-mono-tabular ${theme.mutedText}`}>
                      {formatBRL(pricing.originalTotal)}
                    </span>
                  )}
                  <span
                    data-testid="kit-total-price"
                    className={`font-mono-tabular text-xl font-bold ${theme.headingText}`}
                  >
                    {formatBRL(pricing.subtotal)}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs mt-1">
                <span className={theme.accentText}>
                  Pix à vista (5% OFF):{' '}
                  <strong className="font-mono-tabular">{formatBRL(pricing.pixTotal)}</strong>
                </span>
                <span className={`font-mono-tabular ${theme.mutedText}`}>
                  ou {pricing.installments}x de {formatBRL(pricing.installmentValue)}
                </span>
              </div>
              {pricing.freeShippingEligible && (
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">
                  Frete grátis habilitado para este kit completo
                </p>
              )}
            </div>

            <button
              type="button"
              data-testid="add-kit-to-cart-btn"
              onClick={handleAddCompleteKit}
              className={`w-full h-11 px-4 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors ${theme.primaryBtn}`}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>Adicionar Kit Completo à Sacola</span>
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
};
