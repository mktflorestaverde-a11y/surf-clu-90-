import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_PRODUCTS } from '../data/seedData.ts';
import {
  buildCuratedComboSelection,
  calculateKitPricing,
  deriveGarmentVisualSpec,
  getCameraPreset,
  getDefaultSizeForProduct,
  getKitCatalog,
  resolveKitSelection,
} from './kit3dLogic.ts';
import { computeSobelNormalBytes } from './kit3dTextures.ts';
import {
  createTailoredNeckCollarGeometry,
  createTailoredShirtSleeveGeometry,
  createTailoredShirtTorsoGeometry,
  createTailoredShortsPelvisGeometry,
} from './kit3dGeometry.ts';

describe('kit3dLogic', () => {
  it('partitions catalog into shirts, shorts, and sandals with at least 3 items each', () => {
    const catalog = getKitCatalog(INITIAL_PRODUCTS);
    assert.ok(catalog.shirts.length >= 3, 'Expected at least 3 shirts');
    assert.ok(catalog.shorts.length >= 3, 'Expected at least 3 shorts');
    assert.ok(catalog.sandals.length >= 3, 'Expected at least 3 sandals');
  });

  it('resolves valid products and sizes when explicit or fallback IDs are given', () => {
    const resolved = resolveKitSelection(INITIAL_PRODUCTS, {
      shirtId: 'sc-tee-aero-cobalt',
      shortsId: 'sc-bermuda-stealth-black',
      sandalId: 'sc-chinelo-slide-navy',
      shirtSize: 'G',
      shortsSize: '42',
      sandalSize: '41',
    });

    assert.equal(resolved.shirt?.product.id, 'sc-tee-aero-cobalt');
    assert.equal(resolved.shirt?.size, 'G');
    assert.equal(resolved.shorts?.product.id, 'sc-bermuda-stealth-black');
    assert.equal(resolved.shorts?.size, '42');
    assert.equal(resolved.sandal?.product.id, 'sc-chinelo-slide-navy');
    assert.equal(resolved.sandal?.size, '41');

    const fallbackResolved = resolveKitSelection(INITIAL_PRODUCTS, {
      shirtId: 'non-existent-id',
      shirtSize: 'XXXG',
    });
    assert.ok(fallbackResolved.shirt !== null);
    assert.ok(
      fallbackResolved.shirt!.availableSizes.includes(fallbackResolved.shirt!.size)
    );
  });

  it('skips zero-stock sizes when picking default size', () => {
    const chineloKenner = INITIAL_PRODUCTS.find((p) => p.id === 'sc-chinelo-costa-blk')!;
    const picked = getDefaultSizeForProduct(chineloKenner, '43');
    assert.notEqual(picked, '43', 'Size 43 has 0 stock and should not be selected');
    assert.equal(picked, '40');
  });

  it('computes accurate subtotal, savings, Pix 5% discount, and free shipping threshold', () => {
    const resolved = resolveKitSelection(INITIAL_PRODUCTS, {
      shirtId: 'sc-tee-aero-cobalt', // 169.9 (orig 199.9)
      shortsId: 'sc-bermuda-stealth-black', // 229.9 (orig 269.9)
      sandalId: 'sc-chinelo-slide-navy', // 159.9 (orig 189.9)
    });

    const summary = calculateKitPricing([
      resolved.shirt,
      resolved.shorts,
      resolved.sandal,
    ]);

    assert.equal(summary.itemCount, 3);
    assert.equal(summary.subtotal, 559.7);
    assert.equal(summary.originalTotal, 659.7);
    assert.equal(summary.promoSavings, 100);
    assert.equal(summary.pixTotal, 531.72);
    assert.equal(summary.freeShippingEligible, true);
    assert.equal(summary.installments, 12);
  });

  it('derives distinct visual specs for Slide vs Thong sandals and Cotton vs Dry-Tech apparel', () => {
    const slide = INITIAL_PRODUCTS.find((p) => p.id === 'sc-chinelo-slide-navy')!;
    const sandThong = INITIAL_PRODUCTS.find((p) => p.id === 'sc-chinelo-sand-walk')!;
    const heavyTee = INITIAL_PRODUCTS.find((p) => p.id === 'sc-tee-heavy-charcoal')!;
    const aeroTee = INITIAL_PRODUCTS.find((p) => p.id === 'sc-tee-aero-cobalt')!;

    const slideSpec = deriveGarmentVisualSpec(slide);
    const thongSpec = deriveGarmentVisualSpec(sandThong);
    const cottonSpec = deriveGarmentVisualSpec(heavyTee);
    const dryTechSpec = deriveGarmentVisualSpec(aeroTee);

    assert.equal(slideSpec.sandalStyle, 'slide');
    assert.equal(thongSpec.sandalStyle, 'thong');
    assert.equal(thongSpec.isLightColor, true);
    assert.equal(cottonSpec.fabricPattern, 'cotton_weave');
    assert.equal(dryTechSpec.fabricPattern, 'dry_tech');
    assert.ok(cottonSpec.roughness > dryTechSpec.roughness);
    assert.ok(cottonSpec.roughness - slideSpec.roughness >= 0.25);
  });

  it('cycles curated combinations and returns valid camera presets', () => {
    const comboA = buildCuratedComboSelection(INITIAL_PRODUCTS, 0);
    const comboB = buildCuratedComboSelection(INITIAL_PRODUCTS, 1);
    assert.notEqual(comboA.shirtId, comboB.shirtId);

    const sandalsCam = getCameraPreset('sandals');
    assert.equal(sandalsCam.id, 'sandals');
    assert.ok(sandalsCam.target[1] < 0.3, 'Sandals camera target should focus near ground');
  });

  it('computes tangent-space Sobel normals with neutral flat zenith and bounded unit slope bytes', () => {
    const flat = computeSobelNormalBytes(0, 0, 1.0);
    assert.deepEqual(flat, [128, 128, 255]);

    const sloped = computeSobelNormalBytes(0.6, -0.4, 1.35);
    for (const channel of sloped) {
      assert.ok(channel >= 0 && channel <= 255, `Expected byte in [0,255], got ${channel}`);
    }
    assert.ok(sloped[0] < 128, 'Positive dx tilts normal toward -X');
    assert.ok(sloped[1] > 128, 'Negative dy tilts normal toward +Y');
    assert.ok(sloped[2] > 128 && sloped[2] < 255, 'Tilted normal keeps +Z zenith < 255');
  });

  it('builds finite, UV-bounded tailored garment BufferGeometries with zero NaNs', () => {
    const geometries = [
      createTailoredShirtTorsoGeometry(),
      createTailoredNeckCollarGeometry(),
      createTailoredShirtSleeveGeometry('left'),
      createTailoredShirtSleeveGeometry('right'),
      createTailoredShortsPelvisGeometry(),
    ];

    for (const geo of geometries) {
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv');
      const idx = geo.getIndex();
      assert.ok(pos && pos.count > 20, 'Expected valid position attribute');
      assert.ok(uv && uv.count === pos.count, 'Expected matching UV attribute');
      assert.ok(idx && idx.count > 30, 'Expected indexed triangles');

      for (let i = 0; i < pos.count; i++) {
        assert.ok(Number.isFinite(pos.getX(i)));
        assert.ok(Number.isFinite(pos.getY(i)));
        assert.ok(Number.isFinite(pos.getZ(i)));
        assert.ok(uv.getX(i) >= -0.001 && uv.getX(i) <= 1.001);
        assert.ok(uv.getY(i) >= -0.001 && uv.getY(i) <= 1.001);
      }
      geo.dispose();
    }
  });
});


