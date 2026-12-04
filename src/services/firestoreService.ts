import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isBootstrappedAdminUser,
  OperationType,
} from '../firebase';
import type {
  CustomerRecord,
  IntegrationSettingsPublic,
  InvoiceRecord,
  Order,
  RewardWallet,
  ShippingAddress,
  StoreThemeId,
} from '../types/store';

function clampStr(value: string | undefined, maxLen: number, fallback = ''): string {
  const s = (value ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export async function syncCustomerAndOrderToFirestore(
  order: Order,
  address: ShippingAddress,
  user: User | null,
  customerStats?: { ordersCount: number; totalSpent: number }
): Promise<void> {
  if (!user || !user.emailVerified) return;

  const customerPath = `customers/${user.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'customers', user.uid));
    const prevOrdersCount = existingSnap.exists()
      ? Number(existingSnap.data().ordersCount ?? 0)
      : 0;
    const prevTotalSpent = existingSnap.exists()
      ? Number(existingSnap.data().totalSpent ?? 0)
      : 0;

    const customerPayload: Record<string, unknown> = {
      userId: user.uid,
      fullName: clampStr(address.fullName, 120),
      email: clampStr(address.email, 140),
      phone: clampStr(address.phone, 30),
      cpf: clampStr(address.cpf, 20),
      cep: clampStr(address.cep, 12),
      street: clampStr(address.street, 160),
      number: clampStr(address.number, 20),
      city: clampStr(address.city, 80),
      state: clampStr(address.state.toUpperCase(), 2, 'SP'),
      ordersCount: customerStats?.ordersCount ?? prevOrdersCount + 1,
      totalSpent:
        customerStats?.totalSpent ??
        Math.round((prevTotalSpent + order.total) * 100) / 100,
      lastOrderDate: clampStr(order.createdAt, 30),
      updatedAt: serverTimestamp(),
    };
    if (address.complement.trim()) {
      customerPayload.complement = clampStr(address.complement, 80);
    }
    if (address.neighborhood.trim()) {
      customerPayload.neighborhood = clampStr(address.neighborhood, 80);
    }
    if (!existingSnap.exists()) {
      customerPayload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'customers', user.uid), customerPayload);
    } else {
      await updateDoc(doc(db, 'customers', user.uid), customerPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, customerPath);
  }

  const orderPath = `orders/${order.id}`;
  try {
    const orderPayload: Record<string, unknown> = {
      userId: user.uid,
      customerName: clampStr(order.customerName, 120),
      customerEmail: clampStr(order.customerEmail, 140),
      customerPhone: clampStr(order.customerPhone, 30),
      customerCpf: clampStr(address.cpf, 20),
      cep: clampStr(address.cep, 12),
      street: clampStr(address.street, 160),
      number: clampStr(address.number, 20),
      city: clampStr(order.city, 80),
      state: clampStr(order.state.toUpperCase(), 2, 'SP'),
      status: 'Pendente',
      paymentMethod: order.paymentMethod,
      installments: Math.min(12, Math.max(1, order.installments)),
      items: order.items.slice(0, 30),
      subtotal: order.subtotal,
      discount: order.discount,
      shippingCost: order.shippingCost,
      total: order.total,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (address.complement.trim()) {
      orderPayload.complement = clampStr(address.complement, 80);
    }
    if (address.neighborhood.trim()) {
      orderPayload.neighborhood = clampStr(address.neighborhood, 80);
    }
    if (order.couponCode) {
      orderPayload.couponCode = clampStr(order.couponCode, 30);
    }
    if (order.shippingCarrier) {
      orderPayload.shippingCarrier = clampStr(order.shippingCarrier, 80);
    }
    if (order.shippingService) {
      orderPayload.shippingService = clampStr(order.shippingService, 80);
    }
    await setDoc(doc(db, 'orders', order.id), orderPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function syncCustomerProfileToFirestore(
  customer: CustomerRecord,
  user: User | null
): Promise<void> {
  if (!user || !user.emailVerified) return;
  const path = `customers/${user.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'customers', user.uid));
    const payload: Record<string, unknown> = {
      userId: user.uid,
      fullName: clampStr(customer.fullName, 120),
      email: clampStr(customer.email, 140),
      phone: clampStr(customer.phone, 30, '11999990000'),
      cpf: clampStr(customer.cpf, 20, '000.000.000-00'),
      cep: clampStr(customer.cep, 12, '01310-100'),
      street: clampStr(customer.street, 160, 'Não informado'),
      number: clampStr(customer.number, 20, 'S/N'),
      city: clampStr(customer.city, 80, 'São Paulo'),
      state: clampStr(customer.state, 2, 'SP').toUpperCase(),
      ordersCount: Math.max(0, Math.floor(customer.ordersCount)),
      totalSpent: Math.max(0, customer.totalSpent),
      lastOrderDate: clampStr(customer.lastOrderDate, 30),
      updatedAt: serverTimestamp(),
    };
    if (customer.complement) {
      payload.complement = clampStr(customer.complement, 80);
    }
    if (customer.neighborhood) {
      payload.neighborhood = clampStr(customer.neighborhood, 80);
    }
    if (!existingSnap.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'customers', user.uid), payload);
    } else {
      await updateDoc(doc(db, 'customers', user.uid), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAdminSettingsToFirestore(
  user: User | null,
  theme: StoreThemeId,
  integrations: IntegrationSettingsPublic
): Promise<void> {
  if (!isBootstrappedAdminUser(user)) return;

  try {
    await setDoc(doc(db, 'publicSettings', 'storefront'), {
      activeTheme: theme,
      originCep: clampStr(integrations.melhorEnvioOriginCep, 12, '11010-100'),
      freeShippingThreshold: 299,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicSettings/storefront');
  }

  try {
    await setDoc(doc(db, 'integrations', 'default'), {
      melhorEnvioEnvironment: integrations.melhorEnvioEnvironment,
      melhorEnvioOriginCep: clampStr(integrations.melhorEnvioOriginCep, 12, '11010-100'),
      melhorEnvioHasToken: Boolean(integrations.melhorEnvioHasToken),
      fiscalCnpj: clampStr(integrations.fiscalCnpj, 20, '48.912.345/0001-90'),
      fiscalIe: clampStr(integrations.fiscalIe, 30, '110042490114'),
      fiscalRazaoSocial: clampStr(integrations.fiscalRazaoSocial, 140, 'SURF CLUB LTDA'),
      fiscalNomeFantasia: clampStr(integrations.fiscalNomeFantasia, 120, 'SURF CLUB'),
      fiscalRegime: clampStr(integrations.fiscalRegime, 40, 'Simples Nacional'),
      fiscalSeries: clampStr(integrations.fiscalSeries, 10, '1'),
      fiscalNextNumber: Math.max(1, Math.floor(integrations.fiscalNextNumber)),
      fiscalEnvironment: integrations.fiscalEnvironment,
      fiscalProvider: clampStr(integrations.fiscalProvider, 40, 'sefaz_proprio'),
      fiscalHasToken: Boolean(integrations.fiscalHasToken),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'integrations/default');
  }
}

export async function syncInvoiceToFirestore(
  user: User | null,
  invoice: InvoiceRecord,
  order: Order
): Promise<void> {
  if (!isBootstrappedAdminUser(user)) return;
  const path = `invoices/${invoice.id}`;
  try {
    await setDoc(doc(db, 'invoices', invoice.id), {
      orderId: invoice.orderId,
      userId: order.userId || user!.uid,
      number: clampStr(invoice.number, 20),
      series: clampStr(invoice.series, 10),
      accessKey: clampStr(invoice.accessKey, 44),
      protocol: clampStr(invoice.protocol, 40),
      status: invoice.status,
      environment: invoice.environment,
      emitterCnpj: clampStr(invoice.emitterCnpj, 20),
      emitterName: clampStr(invoice.emitterName, 140),
      recipientName: clampStr(invoice.recipientName, 120),
      recipientCpf: clampStr(invoice.recipientCpf, 20),
      recipientCity: clampStr(invoice.recipientCity, 80),
      recipientState: clampStr(invoice.recipientState, 2, 'SP'),
      totalValue: invoice.totalValue,
      taxAmount: invoice.taxAmount,
      issuedAt: clampStr(invoice.issuedAt, 40),
      xmlContent: clampStr(invoice.xmlContent, 50000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToAuthenticatedOrders(
  user: User,
  onSync: (orders: Array<{ id: string; status: Order['status']; trackingCode?: string }>) => void
): Unsubscribe {
  const isAdmin = isBootstrappedAdminUser(user);
  const targetQuery = isAdmin
    ? collection(db, 'orders')
    : query(collection(db, 'orders'), where('userId', '==', user.uid));

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          status: (data.status as Order['status']) ?? 'Pendente',
          trackingCode: typeof data.trackingCode === 'string' ? data.trackingCode : undefined,
        };
      });
      onSync(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'orders');
    }
  );
}

export async function syncRewardWalletToFirestore(
  wallet: RewardWallet,
  user: User | null
): Promise<void> {
  if (!user || !user.emailVerified) return;
  const path = `rewardWallets/${user.uid}`;
  try {
    const ref = doc(db, 'rewardWallets', user.uid);
    const existingSnap = await getDoc(ref);
    const sanitizedHistory = wallet.history.slice(0, 20).map((item) => ({
      id: clampStr(item.id, 60),
      couponCode: clampStr(item.couponCode, 30),
      discountPercent: item.discountPercent,
      spunAt: clampStr(item.spunAt, 40),
      applied: Boolean(item.applied),
    }));
    const payload: Record<string, unknown> = {
      userId: user.uid,
      coins: Math.min(1000, Math.max(0, Math.floor(wallet.coins))),
      initialSpinClaimed: Boolean(wallet.initialSpinClaimed),
      totalEarnedCoins: Math.min(10000, Math.max(0, Math.floor(wallet.totalEarnedCoins))),
      history: sanitizedHistory,
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchRewardWalletFromFirestore(
  user: User | null
): Promise<RewardWallet | null> {
  if (!user || !user.emailVerified) return null;
  const path = `rewardWallets/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'rewardWallets', user.uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      coins: Math.max(0, Math.floor(Number(data.coins ?? 0))),
      initialSpinClaimed: Boolean(data.initialSpinClaimed),
      totalEarnedCoins: Math.max(0, Math.floor(Number(data.totalEarnedCoins ?? 0))),
      history: Array.isArray(data.history) ? (data.history as RewardWallet['history']) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}
