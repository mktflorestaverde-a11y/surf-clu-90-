import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_COUPONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from './src/data/seedData.ts';
import type {
  Coupon,
  CustomerRecord,
  IntegrationSettingsPublic,
  InvoiceLineItem,
  InvoiceRecord,
  Order,
  OrderStatus,
  Product,
  RewardWallet,
  ShippingAddress,
  ShippingQuoteOption,
  StoreThemeId,
} from './src/types/store.ts';
import {
  buildNfeXml,
  buildSimulationShippingQuotes,
  calculateOrderPackageDimensions,
  generateNfeAccessKey,
  getCfopForDestination,
  getNcmForCategory,
  maskToken,
  onlyDigits,
} from './src/utils/fiscalLogic.ts';
import { FREE_SHIPPING_THRESHOLD } from './src/utils/storeLogic.ts';
import {
  buildWheelCoupon,
  createInitialRewardWallet,
  creditPurchaseCoinsToWallet,
  executeWheelSpin,
  pickRandomWheelSegmentIndex,
  WHEEL_SEGMENTS,
} from './src/utils/wheelLogic.ts';

interface IntegrationSecrets {
  melhorEnvioToken: string;
  fiscalToken: string;
}

interface IntegrationState {
  melhorEnvioEnvironment: 'sandbox' | 'production';
  melhorEnvioOriginCep: string;
  fiscalCnpj: string;
  fiscalIe: string;
  fiscalRazaoSocial: string;
  fiscalNomeFantasia: string;
  fiscalRegime: 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real';
  fiscalSeries: string;
  fiscalNextNumber: number;
  fiscalEnvironment: 'homologacao' | 'producao';
  fiscalProvider: 'sefaz_proprio' | 'focus_nfe' | 'webmania' | 'nuvem_fiscal';
}

interface StoreDatabase {
  products: Product[];
  orders: Order[];
  customers: CustomerRecord[];
  coupons: Coupon[];
  invoices: InvoiceRecord[];
  wallet: RewardWallet;
  storeTheme: StoreThemeId;
  integrations: IntegrationState;
  secrets: IntegrationSecrets;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'store-runtime.json');

function buildInitialCustomers(orders: Order[]): CustomerRecord[] {
  const byEmail = new Map<string, CustomerRecord>();
  for (const order of orders) {
    const key = order.customerEmail.toLowerCase();
    const existing = byEmail.get(key);
    const validSpent = order.status === 'Cancelado' ? 0 : order.total;
    if (!existing) {
      byEmail.set(key, {
        id: `cust-${key.replace(/[^a-z0-9]/g, '-')}`,
        fullName: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone,
        cpf: order.customerCpf ?? '000.000.000-00',
        cep: order.cep ?? '01310-100',
        street: order.street ?? 'Av. Paulista',
        number: order.number ?? '1000',
        complement: order.complement ?? '',
        neighborhood: order.neighborhood ?? 'Bela Vista',
        city: order.city,
        state: order.state,
        ordersCount: 1,
        totalSpent: Math.round(validSpent * 100) / 100,
        lastOrderDate: order.createdAt,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpent = Math.round((existing.totalSpent + validSpent) * 100) / 100;
      if (order.createdAt > existing.lastOrderDate) {
        existing.lastOrderDate = order.createdAt;
      }
    }
  }
  return Array.from(byEmail.values());
}

function createInitialDb(): StoreDatabase {
  return {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    customers: buildInitialCustomers(INITIAL_ORDERS),
    coupons: INITIAL_COUPONS,
    invoices: [],
    wallet: createInitialRewardWallet(),
    storeTheme: 'default',
    integrations: {
      melhorEnvioEnvironment:
        process.env.MELHOR_ENVIO_ENV === 'production' ? 'production' : 'sandbox',
      melhorEnvioOriginCep: '11010-100',
      fiscalCnpj: '48.912.345/0001-90',
      fiscalIe: '110042490114',
      fiscalRazaoSocial: 'SURF CLUB ESPORTES E COMERCIO LTDA',
      fiscalNomeFantasia: 'SURF CLUB',
      fiscalRegime: 'Simples Nacional',
      fiscalSeries: '1',
      fiscalNextNumber: 1001,
      fiscalEnvironment: 'homologacao',
      fiscalProvider: 'sefaz_proprio',
    },
    secrets: {
      melhorEnvioToken: process.env.MELHOR_ENVIO_TOKEN ?? '',
      fiscalToken: process.env.FISCAL_API_TOKEN ?? '',
    },
  };
}

function loadDatabase(): StoreDatabase {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      const fallback = createInitialDb();
      const existingProducts =
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : fallback.products;
      const existingIds = new Set(existingProducts.map((p) => p.id));
      const missingSeeds = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id));
      const mergedProducts =
        missingSeeds.length > 0 ? [...existingProducts, ...missingSeeds] : existingProducts;

      const parsedWallet = parsed.wallet;
      const loadedWallet: RewardWallet =
        parsedWallet && typeof parsedWallet.coins === 'number'
          ? {
              coins: Math.max(0, Math.floor(parsedWallet.coins)),
              initialSpinClaimed: Boolean(parsedWallet.initialSpinClaimed),
              totalEarnedCoins: Math.max(
                0,
                Math.floor(parsedWallet.totalEarnedCoins ?? parsedWallet.coins)
              ),
              history: Array.isArray(parsedWallet.history) ? parsedWallet.history : [],
            }
          : fallback.wallet;

      const loaded: StoreDatabase = {
        products: mergedProducts,
        orders: Array.isArray(parsed.orders) ? parsed.orders : fallback.orders,
        customers: Array.isArray(parsed.customers) ? parsed.customers : buildInitialCustomers(parsed.orders ?? fallback.orders),
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : fallback.coupons,
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
        wallet: loadedWallet,
        storeTheme:
          parsed.storeTheme === 'black_friday' || parsed.storeTheme === 'christmas'
            ? parsed.storeTheme
            : 'default',
        integrations: {
          ...fallback.integrations,
          ...(parsed.integrations ?? {}),
        },
        secrets: {
          melhorEnvioToken:
            parsed.secrets?.melhorEnvioToken ?? fallback.secrets.melhorEnvioToken,
          fiscalToken: parsed.secrets?.fiscalToken ?? fallback.secrets.fiscalToken,
        },
      };
      if (missingSeeds.length > 0) {
        saveDatabase(loaded);
      }
      return loaded;
    }
  } catch (err) {
    console.error('Erro ao ler banco local, recriando seed:', err);
  }
  const initial = createInitialDb();
  saveDatabase(initial);
  return initial;
}

function saveDatabase(db: StoreDatabase): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Persistência em arquivo indisponível, mantendo estado em memória:', err);
  }
}

function toPublicIntegrations(db: StoreDatabase): IntegrationSettingsPublic {
  const meToken = db.secrets.melhorEnvioToken || process.env.MELHOR_ENVIO_TOKEN || '';
  const fToken = db.secrets.fiscalToken || process.env.FISCAL_API_TOKEN || '';
  return {
    ...db.integrations,
    melhorEnvioHasToken: meToken.trim().length > 0,
    melhorEnvioTokenMasked: maskToken(meToken),
    fiscalHasToken: fToken.trim().length > 0,
    fiscalTokenMasked: maskToken(fToken),
  };
}

function getMelhorEnvioBaseUrl(env: 'sandbox' | 'production'): string {
  return env === 'production'
    ? 'https://www.melhorenvio.com.br'
    : 'https://sandbox.melhorenvio.com.br';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const db = loadDatabase();

  // 1. Consolidated store bootstrap state
  app.get('/api/store/state', (_req, res) => {
    res.json({
      products: db.products,
      orders: db.orders,
      customers: db.customers,
      coupons: db.coupons,
      invoices: db.invoices,
      wallet: db.wallet,
      storeTheme: db.storeTheme,
      integrations: toPublicIntegrations(db),
    });
  });

  // 1b. Prize Wheel spin endpoint (consumes 1 coin, mints real 5/10/15% coupon)
  app.post('/api/store/wheel/spin', (_req, res) => {
    if (db.wallet.coins <= 0) {
      res.status(400).json({ error: 'Você não possui moedas disponíveis. Compre R$ 150 ou mais para ganhar +1 moeda.' });
      return;
    }
    const result = executeWheelSpin(db.wallet);
    db.wallet = result.wallet;
    db.coupons = [result.coupon, ...db.coupons];
    saveDatabase(db);
    res.status(201).json({
      winningIndex: result.winningIndex,
      discountPercent: result.discountPercent,
      coupon: result.coupon,
      coupons: db.coupons,
      wallet: db.wallet,
    });
  });

  // 2. Storefront theme
  app.post('/api/store/theme', (req, res) => {
    const { storeTheme } = req.body as { storeTheme?: StoreThemeId };
    if (storeTheme !== 'default' && storeTheme !== 'black_friday' && storeTheme !== 'christmas') {
      res.status(400).json({ error: 'Tema inválido.' });
      return;
    }
    db.storeTheme = storeTheme;
    saveDatabase(db);
    res.json({ storeTheme: db.storeTheme });
  });

  // 3. Products CRUD
  app.post('/api/store/products', (req, res) => {
    const product = req.body as Product;
    if (!product || !product.id || !product.name || typeof product.price !== 'number') {
      res.status(400).json({ error: 'Dados do produto incompletos.' });
      return;
    }
    const existingIndex = db.products.findIndex((p) => p.id === product.id);
    if (existingIndex >= 0) {
      db.products[existingIndex] = product;
    } else {
      db.products = [product, ...db.products];
    }
    saveDatabase(db);
    res.json({ product, products: db.products });
  });

  app.delete('/api/store/products/:id', (req, res) => {
    const { id } = req.params;
    db.products = db.products.filter((p) => p.id !== id);
    saveDatabase(db);
    res.json({ products: db.products });
  });

  // 4. Orders + Customer database persistence
  app.post('/api/store/orders', (req, res) => {
    const body = req.body as {
      order: Order;
      address: ShippingAddress;
      userId?: string;
    };
    const { order, address, userId } = body;
    if (!order || !order.id || !address || !address.email) {
      res.status(400).json({ error: 'Dados do pedido e cliente são obrigatórios.' });
      return;
    }

    const enrichedOrder: Order = {
      ...order,
      userId: userId ?? order.userId,
      customerCpf: address.cpf,
      cep: address.cep,
      street: address.street,
      number: address.number,
      complement: address.complement,
      neighborhood: address.neighborhood,
      city: address.city.trim(),
      state: address.state.trim().toUpperCase(),
    };

    // Decrement stock and increment soldCount in DB
    db.products = db.products.map((prod) => {
      const bought = enrichedOrder.items.filter((i) => i.productId === prod.id);
      if (bought.length === 0) return prod;
      const nextSizes = { ...prod.sizes };
      let qtyBought = 0;
      for (const item of bought) {
        nextSizes[item.size] = Math.max(0, (nextSizes[item.size] ?? 0) - item.quantity);
        qtyBought += item.quantity;
      }
      return {
        ...prod,
        sizes: nextSizes,
        soldCount: prod.soldCount + qtyBought,
      };
    });

    if (enrichedOrder.couponCode) {
      const codeUpper = enrichedOrder.couponCode.toUpperCase();
      db.coupons = db.coupons.map((c) =>
        c.code.toUpperCase() === codeUpper ? { ...c, uses: c.uses + 1 } : c
      );
    }

    db.orders = [enrichedOrder, ...db.orders];

    // Upsert CustomerRecord
    const emailLower = address.email.trim().toLowerCase();
    const existingCustomerIdx = db.customers.findIndex(
      (c) => c.email.toLowerCase() === emailLower
    );
    let savedCustomer: CustomerRecord;
    if (existingCustomerIdx >= 0) {
      const prev = db.customers[existingCustomerIdx];
      savedCustomer = {
        ...prev,
        userId: userId ?? prev.userId,
        fullName: address.fullName.trim(),
        phone: address.phone.trim(),
        cpf: address.cpf.trim(),
        cep: address.cep.trim(),
        street: address.street.trim(),
        number: address.number.trim(),
        complement: address.complement.trim(),
        neighborhood: address.neighborhood.trim(),
        city: address.city.trim(),
        state: address.state.trim().toUpperCase(),
        ordersCount: prev.ordersCount + 1,
        totalSpent: Math.round((prev.totalSpent + enrichedOrder.total) * 100) / 100,
        lastOrderDate: enrichedOrder.createdAt,
      };
      db.customers[existingCustomerIdx] = savedCustomer;
    } else {
      savedCustomer = {
        id: `cust-${Date.now()}`,
        userId,
        fullName: address.fullName.trim(),
        email: address.email.trim(),
        phone: address.phone.trim(),
        cpf: address.cpf.trim(),
        cep: address.cep.trim(),
        street: address.street.trim(),
        number: address.number.trim(),
        complement: address.complement.trim(),
        neighborhood: address.neighborhood.trim(),
        city: address.city.trim(),
        state: address.state.trim().toUpperCase(),
        ordersCount: 1,
        totalSpent: enrichedOrder.total,
        lastOrderDate: enrichedOrder.createdAt,
      };
      db.customers = [savedCustomer, ...db.customers];
    }

    // Credit +1 Prize Wheel coin for every R$ 150,00 in completed order total
    const coinResult = creditPurchaseCoinsToWallet(db.wallet, enrichedOrder.total);
    db.wallet = coinResult.wallet;

    saveDatabase(db);
    res.status(201).json({
      order: enrichedOrder,
      customer: savedCustomer,
      products: db.products,
      coupons: db.coupons,
      customers: db.customers,
      wallet: db.wallet,
      coinsEarned: coinResult.coinsEarned,
    });
  });

  app.patch('/api/store/orders/:id', (req, res) => {
    const { id } = req.params;
    const { status, trackingCode } = req.body as {
      status?: OrderStatus;
      trackingCode?: string;
    };
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    db.orders[idx] = {
      ...db.orders[idx],
      ...(status ? { status } : {}),
      ...(trackingCode !== undefined ? { trackingCode } : {}),
    };
    saveDatabase(db);
    res.json({ order: db.orders[idx] });
  });

  // 5. Customer direct profile save
  app.post('/api/store/customers', (req, res) => {
    const payload = req.body as Partial<CustomerRecord>;
    if (!payload.email || !payload.fullName) {
      res.status(400).json({ error: 'Nome e e-mail do cliente são obrigatórios.' });
      return;
    }
    const emailLower = payload.email.trim().toLowerCase();
    const idx = db.customers.findIndex((c) => c.email.toLowerCase() === emailLower);
    let customer: CustomerRecord;
    if (idx >= 0) {
      customer = {
        ...db.customers[idx],
        ...payload,
        email: payload.email.trim(),
        fullName: payload.fullName.trim(),
      };
      db.customers[idx] = customer;
    } else {
      customer = {
        id: payload.id ?? `cust-${Date.now()}`,
        userId: payload.userId,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone ?? '',
        cpf: payload.cpf ?? '',
        cep: payload.cep ?? '',
        street: payload.street ?? '',
        number: payload.number ?? '',
        complement: payload.complement ?? '',
        neighborhood: payload.neighborhood ?? '',
        city: payload.city ?? '',
        state: (payload.state ?? 'SP').toUpperCase(),
        ordersCount: payload.ordersCount ?? 0,
        totalSpent: payload.totalSpent ?? 0,
        lastOrderDate: payload.lastOrderDate ?? new Date().toISOString().slice(0, 10),
      };
      db.customers = [customer, ...db.customers];
    }
    saveDatabase(db);
    res.json({ customer, customers: db.customers });
  });

  // 6. Coupons CRUD
  app.post('/api/store/coupons', (req, res) => {
    const coupon = req.body as Coupon;
    if (!coupon || !coupon.code) {
      res.status(400).json({ error: 'Dados do cupom inválidos.' });
      return;
    }
    db.coupons = [coupon, ...db.coupons];
    saveDatabase(db);
    res.status(201).json({ coupon, coupons: db.coupons });
  });

  app.patch('/api/store/coupons/:id', (req, res) => {
    const { id } = req.params;
    db.coupons = db.coupons.map((c) =>
      c.id === id ? { ...c, active: !c.active } : c
    );
    saveDatabase(db);
    res.json({ coupons: db.coupons });
  });

  app.delete('/api/store/coupons/:id', (req, res) => {
    const { id } = req.params;
    db.coupons = db.coupons.filter((c) => c.id !== id);
    saveDatabase(db);
    res.json({ coupons: db.coupons });
  });

  // 7. Integrations (Melhor Envio + Fiscal NF-e)
  app.get('/api/integrations', (_req, res) => {
    res.json({ integrations: toPublicIntegrations(db) });
  });

  app.post('/api/integrations', (req, res) => {
    const body = req.body as Partial<IntegrationState> & {
      melhorEnvioToken?: string;
      fiscalToken?: string;
      clearMelhorEnvioToken?: boolean;
      clearFiscalToken?: boolean;
    };

    db.integrations = {
      ...db.integrations,
      ...(body.melhorEnvioEnvironment
        ? { melhorEnvioEnvironment: body.melhorEnvioEnvironment }
        : {}),
      ...(body.melhorEnvioOriginCep
        ? { melhorEnvioOriginCep: body.melhorEnvioOriginCep.trim() }
        : {}),
      ...(body.fiscalCnpj ? { fiscalCnpj: body.fiscalCnpj.trim() } : {}),
      ...(body.fiscalIe ? { fiscalIe: body.fiscalIe.trim() } : {}),
      ...(body.fiscalRazaoSocial
        ? { fiscalRazaoSocial: body.fiscalRazaoSocial.trim() }
        : {}),
      ...(body.fiscalNomeFantasia !== undefined
        ? { fiscalNomeFantasia: body.fiscalNomeFantasia.trim() }
        : {}),
      ...(body.fiscalRegime ? { fiscalRegime: body.fiscalRegime } : {}),
      ...(body.fiscalSeries ? { fiscalSeries: body.fiscalSeries.trim() } : {}),
      ...(typeof body.fiscalNextNumber === 'number' && body.fiscalNextNumber >= 1
        ? { fiscalNextNumber: Math.floor(body.fiscalNextNumber) }
        : {}),
      ...(body.fiscalEnvironment
        ? { fiscalEnvironment: body.fiscalEnvironment }
        : {}),
      ...(body.fiscalProvider ? { fiscalProvider: body.fiscalProvider } : {}),
    };

    if (body.clearMelhorEnvioToken) {
      db.secrets.melhorEnvioToken = '';
    } else if (typeof body.melhorEnvioToken === 'string' && body.melhorEnvioToken.trim()) {
      db.secrets.melhorEnvioToken = body.melhorEnvioToken.trim();
    }

    if (body.clearFiscalToken) {
      db.secrets.fiscalToken = '';
    } else if (typeof body.fiscalToken === 'string' && body.fiscalToken.trim()) {
      db.secrets.fiscalToken = body.fiscalToken.trim();
    }

    saveDatabase(db);
    res.json({ integrations: toPublicIntegrations(db) });
  });

  // 8. Melhor Envio: Test Connection
  app.post('/api/melhor-envio/test', async (req, res) => {
    const { tokenOverride, environmentOverride } = req.body as {
      tokenOverride?: string;
      environmentOverride?: 'sandbox' | 'production';
    };
    const token =
      tokenOverride?.trim() ||
      db.secrets.melhorEnvioToken ||
      process.env.MELHOR_ENVIO_TOKEN ||
      '';
    const env = environmentOverride ?? db.integrations.melhorEnvioEnvironment;

    if (!token) {
      res.json({
        ok: true,
        mode: 'simulation',
        message:
          'Nenhum token Bearer do Melhor Envio salvo ainda. A cotação usa cálculo regional automático até o token ser informado.',
      });
      return;
    }

    try {
      const baseUrl = getMelhorEnvioBaseUrl(env);
      const response = await fetch(`${baseUrl}/api/v2/me`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'SURF CLUB Ecommerce (contato@surfclub.com.br)',
        },
      });
      if (!response.ok) {
        const text = await response.text();
        res.status(400).json({
          ok: false,
          mode: 'live',
          message: `Melhor Envio retornou HTTP ${response.status}. Verifique se o token corresponde ao ambiente ${env}.`,
          details: text.slice(0, 220),
        });
        return;
      }
      const account = (await response.json()) as {
        firstname?: string;
        lastname?: string;
        email?: string;
      };
      res.json({
        ok: true,
        mode: 'live',
        message: `Conectado ao Melhor Envio (${env === 'production' ? 'Produção' : 'Sandbox'}) como ${
          account.firstname ?? ''
        } ${account.lastname ?? ''} (${account.email ?? 'conta autenticada'}).`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        mode: 'live',
        message:
          err instanceof Error
            ? `Falha de rede ao consultar Melhor Envio: ${err.message}`
            : 'Erro ao testar Melhor Envio.',
      });
    }
  });

  // 9. Melhor Envio: Live Shipping Quote with transparent fallback
  app.post('/api/melhor-envio/quote', async (req, res) => {
    const { destinationCep, subtotal, items } = req.body as {
      destinationCep: string;
      subtotal: number;
      items?: Array<{ quantity: number; unitPrice: number }>;
    };

    const destDigits = onlyDigits(destinationCep ?? '');
    if (destDigits.length !== 8) {
      res.status(400).json({ error: 'Informe um CEP válido com 8 dígitos.' });
      return;
    }

    const originDigits = onlyDigits(db.integrations.melhorEnvioOriginCep).padStart(8, '0');
    const pkg = calculateOrderPackageDimensions(
      items && items.length > 0 ? items : [{ quantity: 1, unitPrice: subtotal || 199 }]
    );
    const token = db.secrets.melhorEnvioToken || process.env.MELHOR_ENVIO_TOKEN || '';

    if (token) {
      try {
        const baseUrl = getMelhorEnvioBaseUrl(db.integrations.melhorEnvioEnvironment);
        const response = await fetch(`${baseUrl}/api/v2/me/shipment/calculate`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'SURF CLUB Ecommerce (contato@surfclub.com.br)',
          },
          body: JSON.stringify({
            from: { postal_code: originDigits },
            to: { postal_code: destDigits },
            package: {
              height: pkg.height,
              width: pkg.width,
              length: pkg.length,
              weight: pkg.weight,
            },
            options: {
              insurance_value: pkg.insuranceValue,
              receipt: false,
              own_hand: false,
            },
          }),
        });

        if (response.ok) {
          const rawList = (await response.json()) as Array<{
            id: number;
            name: string;
            price?: string;
            custom_price?: string;
            delivery_time?: number;
            delivery_range?: { min: number; max: number };
            error?: string;
            company?: { name: string };
          }>;

          const validOptions: ShippingQuoteOption[] = rawList
            .filter((item) => !item.error && (item.custom_price || item.price))
            .slice(0, 5)
            .map((item) => {
              const rawPrice = Number(item.custom_price ?? item.price ?? 0);
              const isStandardEligibleFree =
                subtotal >= FREE_SHIPPING_THRESHOLD &&
                (item.name.toUpperCase().includes('PAC') ||
                  item.name.toLowerCase().includes('package'));
              const finalPrice = isStandardEligibleFree ? 0 : rawPrice;
              const minD = item.delivery_range?.min ?? item.delivery_time ?? 3;
              const maxD = item.delivery_range?.max ?? (item.delivery_time ?? 4) + 1;
              return {
                id: item.id,
                name: item.name,
                company: item.company?.name ?? 'Transportadora',
                price: Math.round(finalPrice * 100) / 100,
                deliveryDays: item.delivery_time ?? maxD,
                deliveryRange: `${minD} a ${maxD} dias úteis`,
                source: 'melhor_envio',
              };
            });

          if (validOptions.length > 0) {
            res.json({ quotes: validOptions, source: 'melhor_envio' });
            return;
          }
        }
      } catch (err) {
        console.warn('Fallback para cotação simulada Melhor Envio:', err);
      }
    }

    const simulated = buildSimulationShippingQuotes(
      destDigits,
      subtotal,
      FREE_SHIPPING_THRESHOLD
    );
    res.json({
      quotes: simulated,
      source: 'simulation',
      originCep: db.integrations.melhorEnvioOriginCep,
    });
  });

  // 10. Melhor Envio: Generate Shipping Label / Cart Item for Order
  app.post('/api/melhor-envio/shipment', async (req, res) => {
    const { orderId } = req.body as { orderId?: string };
    const idx = db.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    const order = db.orders[idx];
    const token = db.secrets.melhorEnvioToken || process.env.MELHOR_ENVIO_TOKEN || '';
    let melhorEnvioOrderId = order.melhorEnvioOrderId;
    let trackingCode = order.trackingCode;
    let mode: 'melhor_envio' | 'simulation' = 'simulation';

    if (token) {
      try {
        const baseUrl = getMelhorEnvioBaseUrl(db.integrations.melhorEnvioEnvironment);
        const pkg = calculateOrderPackageDimensions(order.items);
        const response = await fetch(`${baseUrl}/api/v2/me/cart`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'SURF CLUB Ecommerce (contato@surfclub.com.br)',
          },
          body: JSON.stringify({
            service: order.shippingService === 'SEDEX' ? 2 : 1,
            from: {
              name: db.integrations.fiscalNomeFantasia || 'SURF CLUB',
              phone: '11999990000',
              email: 'logistica@surfclub.com.br',
              document: onlyDigits(db.integrations.fiscalCnpj),
              address: 'Av. Atlântica',
              number: '420',
              city: 'Santos',
              state_abbr: 'SP',
              country_id: 'BR',
              postal_code: onlyDigits(db.integrations.melhorEnvioOriginCep),
            },
            to: {
              name: order.customerName,
              phone: onlyDigits(order.customerPhone),
              email: order.customerEmail,
              document: onlyDigits(order.customerCpf ?? '00000000000'),
              address: order.street ?? 'Endereço cadastrado',
              number: order.number ?? 'S/N',
              complement: order.complement ?? '',
              district: order.neighborhood ?? 'Centro',
              city: order.city,
              state_abbr: order.state,
              country_id: 'BR',
              postal_code: onlyDigits(order.cep ?? '01310100'),
            },
            products: order.items.map((item) => ({
              name: `${item.productName} (${item.size})`,
              quantity: item.quantity,
              unitary_value: item.unitPrice,
            })),
            volumes: [
              {
                height: pkg.height,
                width: pkg.width,
                length: pkg.length,
                weight: pkg.weight,
              },
            ],
            options: {
              insurance_value: pkg.insuranceValue,
              receipt: false,
              own_hand: false,
              invoice: order.invoiceNumber
                ? { key: db.invoices.find((i) => i.id === order.invoiceId)?.accessKey ?? '' }
                : undefined,
            },
          }),
        });

        if (response.ok) {
          const meRes = (await response.json()) as { id?: string; protocol?: string };
          melhorEnvioOrderId = meRes.id ?? `me-${Date.now()}`;
          trackingCode = meRes.protocol ?? `ME${String(Date.now()).slice(-9)}BR`;
          mode = 'melhor_envio';
        }
      } catch (err) {
        console.warn('Usando geração local de etiqueta Melhor Envio:', err);
      }
    }

    if (!melhorEnvioOrderId) {
      melhorEnvioOrderId = `me-sim-${Date.now()}`;
    }
    if (!trackingCode) {
      trackingCode = `ME${String(Date.now()).slice(-8)}BR`;
    }

    db.orders[idx] = {
      ...order,
      status: order.status === 'Pendente' ? 'Em Envio' : order.status,
      melhorEnvioOrderId,
      trackingCode,
      shippingCarrier: order.shippingCarrier ?? 'Correios',
      shippingService: order.shippingService ?? 'PAC',
    };
    saveDatabase(db);
    res.json({ order: db.orders[idx], mode });
  });

  // 11. Fiscal NF-e: Emit Invoice
  app.post('/api/nfe/emit', (req, res) => {
    const { orderId } = req.body as { orderId?: string };
    const idx = db.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido não encontrado para emissão fiscal.' });
      return;
    }
    const order = db.orders[idx];
    if (order.status === 'Cancelado') {
      res.status(400).json({ error: 'Não é possível emitir NF-e para pedido cancelado.' });
      return;
    }

    const activeExisting = db.invoices.find(
      (inv) => inv.orderId === order.id && inv.status === 'Autorizada'
    );
    if (activeExisting) {
      res.status(400).json({
        error: `Este pedido já possui a NF-e nº ${activeExisting.number} autorizada.`,
      });
      return;
    }

    const nfNumberNum = db.integrations.fiscalNextNumber || 1001;
    const nfNumberStr = String(nfNumberNum).padStart(6, '0');
    const series = db.integrations.fiscalSeries || '1';
    const issuedAt = new Date().toISOString();
    const accessKey = generateNfeAccessKey({
      stateCode: '35',
      cnpj: db.integrations.fiscalCnpj,
      series,
      number: nfNumberNum,
    });
    const protocol = `13526${String(Date.now()).slice(-10)}`;

    const lineItems: InvoiceLineItem[] = order.items.map((item) => {
      const prod = db.products.find((p) => p.id === item.productId);
      const totalPrice = Math.round(item.unitPrice * item.quantity * 100) / 100;
      return {
        sku: prod?.sku ?? item.sku ?? item.productId.toUpperCase().slice(0, 12),
        name: `${item.productName} (Tam. ${item.size})`,
        ncm: getNcmForCategory(prod?.category ?? item.category),
        cfop: getCfopForDestination('SP', order.state),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice,
      };
    });

    const taxAmount = Math.round(order.total * 0.145 * 100) / 100;
    const recipientAddress = [
      order.street || 'Endereço informado no pedido',
      order.number || 'S/N',
      order.neighborhood || '',
    ]
      .filter(Boolean)
      .join(', ');

    const xmlContent = buildNfeXml({
      invoiceNumber: nfNumberStr,
      series,
      accessKey,
      protocol,
      environment: db.integrations.fiscalEnvironment,
      issuedAt,
      emitterCnpj: db.integrations.fiscalCnpj,
      emitterIe: db.integrations.fiscalIe,
      emitterName: db.integrations.fiscalRazaoSocial,
      emitterFantasia: db.integrations.fiscalNomeFantasia || 'SURF CLUB',
      emitterRegime: db.integrations.fiscalRegime,
      recipientName: order.customerName,
      recipientCpf: order.customerCpf ?? '000.000.000-00',
      recipientAddress,
      recipientCity: order.city,
      recipientState: order.state,
      recipientCep: order.cep ?? '01310-100',
      items: lineItems,
      subtotal: order.subtotal,
      discount: order.discount,
      shippingCost: order.shippingCost,
      totalValue: order.total,
      taxAmount,
    });

    const invoice: InvoiceRecord = {
      id: `nfe-${Date.now()}`,
      orderId: order.id,
      userId: order.userId,
      number: nfNumberStr,
      series,
      accessKey,
      protocol,
      status: 'Autorizada',
      environment: db.integrations.fiscalEnvironment,
      emitterCnpj: db.integrations.fiscalCnpj,
      emitterName: db.integrations.fiscalRazaoSocial,
      recipientName: order.customerName,
      recipientCpf: order.customerCpf ?? '000.000.000-00',
      recipientAddress,
      recipientCity: order.city,
      recipientState: order.state,
      recipientCep: order.cep ?? '01310-100',
      items: lineItems,
      subtotal: order.subtotal,
      discount: order.discount,
      shippingCost: order.shippingCost,
      totalValue: order.total,
      taxAmount,
      issuedAt,
      xmlContent,
    };

    db.invoices = [invoice, ...db.invoices];
    db.integrations.fiscalNextNumber = nfNumberNum + 1;
    db.orders[idx] = {
      ...order,
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      invoiceStatus: 'Autorizada',
    };

    saveDatabase(db);
    res.status(201).json({
      invoice,
      order: db.orders[idx],
      integrations: toPublicIntegrations(db),
    });
  });

  // 12. Fiscal NF-e: Cancel Invoice
  app.post('/api/nfe/:id/cancel', (req, res) => {
    const { id } = req.params;
    const { justification } = req.body as { justification?: string };
    if (!justification || justification.trim().length < 15) {
      res.status(400).json({
        error: 'A justificativa de cancelamento na SEFAZ exige no mínimo 15 caracteres.',
      });
      return;
    }
    const invIdx = db.invoices.findIndex((i) => i.id === id);
    if (invIdx < 0) {
      res.status(404).json({ error: 'Nota fiscal não encontrada.' });
      return;
    }
    if (db.invoices[invIdx].status === 'Cancelada') {
      res.status(400).json({ error: 'Esta NF-e já foi cancelada.' });
      return;
    }

    const cancelledAt = new Date().toISOString();
    db.invoices[invIdx] = {
      ...db.invoices[invIdx],
      status: 'Cancelada',
      cancelJustification: justification.trim(),
      cancelledAt,
    };

    const ordIdx = db.orders.findIndex((o) => o.id === db.invoices[invIdx].orderId);
    if (ordIdx >= 0) {
      db.orders[ordIdx] = {
        ...db.orders[ordIdx],
        invoiceStatus: 'Cancelada',
      };
    }

    saveDatabase(db);
    res.json({
      invoice: db.invoices[invIdx],
      order: ordIdx >= 0 ? db.orders[ordIdx] : null,
    });
  });

  // 13. Fiscal NF-e: Download XML
  app.get('/api/nfe/:id/xml', (req, res) => {
    const { id } = req.params;
    const inv = db.invoices.find((i) => i.id === id);
    if (!inv) {
      res.status(404).send('NF-e não encontrada');
      return;
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="NFe-${inv.number}-serie-${inv.series}.xml"`
    );
    res.send(inv.xmlContent);
  });

  // Vite in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    let viteMiddleware: express.RequestHandler | null = null;
    const viteReady = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteMiddleware = vite.middlewares;
      });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      viteReady
        .then(() => {
          if (viteMiddleware) {
            viteMiddleware(req, res, next);
          } else {
            next();
          }
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SURF CLUB server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SURF CLUB server:', err);
  process.exit(1);
});
