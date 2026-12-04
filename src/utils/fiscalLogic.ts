import type {
  CategorySlug,
  InvoiceLineItem,
  OrderItem,
  ShippingQuoteOption,
} from '../types/store';

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function maskToken(token: string): string {
  const clean = token.trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

export function formatCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

export function formatCnpj(value: string): string {
  const d = onlyDigits(value).slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

export function formatCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function getNcmForCategory(
  category?: Exclude<CategorySlug, 'all' | 'outlet'>
): string {
  switch (category) {
    case 'tenis':
      return '64041100';
    case 'chinelos':
      return '64029990';
    case 'camisetas':
      return '61091000';
    case 'bermudas':
      return '62034200';
    case 'acessorios':
    default:
      return '65050011';
  }
}

export function getCfopForDestination(originState: string, destState: string): string {
  return originState.trim().toUpperCase() === destState.trim().toUpperCase()
    ? '5102'
    : '6102';
}

export function computeMod11CheckDigit(digits43: string): string {
  const clean = onlyDigits(digits43);
  if (clean.length !== 43) {
    throw new Error('A chave base da NF-e deve possuir exatamente 43 dígitos.');
  }
  let weight = 2;
  let sum = 0;
  for (let i = clean.length - 1; i >= 0; i -= 1) {
    sum += Number(clean[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const remainder = sum % 11;
  const dv = remainder === 0 || remainder === 1 ? 0 : 11 - remainder;
  return String(dv);
}

export function generateNfeAccessKey(params: {
  stateCode?: string;
  yearMonth?: string;
  cnpj: string;
  model?: string;
  series: string;
  number: string | number;
  emissionType?: string;
  numericCode?: string;
}): string {
  const cUf = onlyDigits(params.stateCode ?? '35').padStart(2, '0').slice(0, 2);
  const now = new Date();
  const defaultYm = `${String(now.getUTCFullYear()).slice(-2)}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}`;
  const aamm = onlyDigits(params.yearMonth ?? defaultYm).padStart(4, '0').slice(0, 4);
  const cnpj = onlyDigits(params.cnpj).padStart(14, '0').slice(0, 14);
  const mod = onlyDigits(params.model ?? '55').padStart(2, '0').slice(0, 2);
  const serie = onlyDigits(params.series).padStart(3, '0').slice(0, 3);
  const nNF = onlyDigits(String(params.number)).padStart(9, '0').slice(0, 9);
  const tpEmis = onlyDigits(params.emissionType ?? '1').padStart(1, '0').slice(0, 1);
  const cNfSeed = params.numericCode ?? String(10000000 + (Number(nNF) * 7919) % 89999999);
  const cNF = onlyDigits(cNfSeed).padStart(8, '0').slice(0, 8);

  const key43 = `${cUf}${aamm}${cnpj}${mod}${serie}${nNF}${tpEmis}${cNF}`;
  const dv = computeMod11CheckDigit(key43);
  return `${key43}${dv}`;
}

export function formatAccessKeyDisplay(accessKey: string): string {
  const clean = onlyDigits(accessKey).slice(0, 44);
  return clean.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildNfeXml(params: {
  invoiceNumber: string;
  series: string;
  accessKey: string;
  protocol: string;
  environment: 'homologacao' | 'producao';
  issuedAt: string;
  emitterCnpj: string;
  emitterIe: string;
  emitterName: string;
  emitterFantasia: string;
  emitterRegime: string;
  recipientName: string;
  recipientCpf: string;
  recipientAddress: string;
  recipientCity: string;
  recipientState: string;
  recipientCep: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  totalValue: number;
  taxAmount: number;
}): string {
  const tpAmb = params.environment === 'producao' ? '1' : '2';
  const crt = params.emitterRegime === 'Simples Nacional' ? '1' : '3';
  const cleanCnpj = onlyDigits(params.emitterCnpj).padStart(14, '0').slice(0, 14);
  const cleanCpf = onlyDigits(params.recipientCpf).padStart(11, '0').slice(0, 11);
  const cleanCep = onlyDigits(params.recipientCep).padStart(8, '0').slice(0, 8);

  const detXml = params.items
    .map((item, idx) => {
      const nItem = idx + 1;
      return `      <det nItem="${nItem}">
        <prod>
          <cProd>${escapeXml(item.sku)}</cProd>
          <xProd>${escapeXml(item.name)}</xProd>
          <NCM>${escapeXml(item.ncm)}</NCM>
          <CFOP>${escapeXml(item.cfop)}</CFOP>
          <uCom>UN</uCom>
          <qCom>${item.quantity.toFixed(4)}</qCom>
          <vUnCom>${item.unitPrice.toFixed(2)}</vUnCom>
          <vProd>${item.totalPrice.toFixed(2)}</vProd>
          <indTot>1</indTot>
        </prod>
        <imposto>
          <vTotTrib>${(item.totalPrice * 0.145).toFixed(2)}</vTotTrib>
          <ICMS>
            <ICMSSN102>
              <orig>0</orig>
              <CSOSN>102</CSOSN>
            </ICMSSN102>
          </ICMS>
        </imposto>
      </det>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe xmlns="http://www.portalfiscal.inf.br/nfe">
    <infNFe Id="NFe${params.accessKey}" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <natOp>VENDA DE MERCADORIA ADQUIRIDA</natOp>
        <mod>55</mod>
        <serie>${escapeXml(params.series)}</serie>
        <nNF>${escapeXml(params.invoiceNumber)}</nNF>
        <dhEmi>${escapeXml(params.issuedAt)}</dhEmi>
        <tpNF>1</tpNF>
        <idDest>${params.recipientState.toUpperCase() === 'SP' ? '1' : '2'}</idDest>
        <tpAmb>${tpAmb}</tpAmb>
        <finNFe>1</finNFe>
        <indFinal>1</indFinal>
        <indPres>2</indPres>
      </ide>
      <emit>
        <CNPJ>${cleanCnpj}</CNPJ>
        <xNome>${escapeXml(params.emitterName)}</xNome>
        <xFant>${escapeXml(params.emitterFantasia)}</xFant>
        <IE>${escapeXml(onlyDigits(params.emitterIe) || 'ISENTO')}</IE>
        <CRT>${crt}</CRT>
      </emit>
      <dest>
        <CPF>${cleanCpf}</CPF>
        <xNome>${escapeXml(params.recipientName)}</xNome>
        <enderDest>
          <xLgr>${escapeXml(params.recipientAddress)}</xLgr>
          <xMun>${escapeXml(params.recipientCity)}</xMun>
          <UF>${escapeXml(params.recipientState.toUpperCase())}</UF>
          <CEP>${cleanCep}</CEP>
        </enderDest>
        <indIEDest>9</indIEDest>
      </dest>
${detXml}
      <total>
        <ICMSTot>
          <vProd>${params.subtotal.toFixed(2)}</vProd>
          <vFrete>${params.shippingCost.toFixed(2)}</vFrete>
          <vDesc>${params.discount.toFixed(2)}</vDesc>
          <vNF>${params.totalValue.toFixed(2)}</vNF>
          <vTotTrib>${params.taxAmount.toFixed(2)}</vTotTrib>
        </ICMSTot>
      </total>
    </infNFe>
  </NFe>
  <protNFe versao="4.00">
    <infProt>
      <tpAmb>${tpAmb}</tpAmb>
      <chNFe>${params.accessKey}</chNFe>
      <dhRecbto>${escapeXml(params.issuedAt)}</dhRecbto>
      <nProt>${escapeXml(params.protocol)}</nProt>
      <cStat>100</cStat>
      <xMotivo>Autorizado o uso da NF-e</xMotivo>
    </infProt>
  </protNFe>
</nfeProc>`;
}

export interface PackageDimensions {
  weight: number;
  height: number;
  width: number;
  length: number;
  insuranceValue: number;
}

export function calculateOrderPackageDimensions(
  items: Pick<OrderItem, 'quantity' | 'unitPrice'>[]
): PackageDimensions {
  let totalQty = 0;
  let totalValue = 0;

  for (const item of items) {
    const q = Math.max(1, item.quantity);
    totalQty += q;
    totalValue += q * Math.max(0, item.unitPrice);
  }

  const count = Math.max(1, totalQty);
  return {
    weight: Math.round(Math.min(30, count * 0.65) * 100) / 100,
    height: Math.min(45, 10 + count * 4),
    width: 24,
    length: 34,
    insuranceValue: Math.round(Math.max(50, totalValue) * 100) / 100,
  };
}

export function buildSimulationShippingQuotes(
  cepRaw: string,
  subtotal: number,
  freeShippingThreshold = 299
): ShippingQuoteOption[] {
  const digits = onlyDigits(cepRaw);
  const firstDigit = digits.length === 8 ? Number(digits[0]) : 5;
  const qualifiesFree = subtotal >= freeShippingThreshold;

  const regionFactor = firstDigit <= 3 ? 0.85 : firstDigit >= 8 ? 1.0 : 1.18;
  const basePac = Math.round(23.5 * regionFactor * 100) / 100;
  const baseSedex = Math.round(41.9 * regionFactor * 100) / 100;
  const baseJadlog = Math.round(21.9 * regionFactor * 100) / 100;

  const pacDays = firstDigit <= 3 ? 4 : firstDigit >= 8 ? 5 : 7;
  const sedexDays = firstDigit <= 3 ? 2 : firstDigit >= 8 ? 3 : 4;
  const jadlogDays = firstDigit <= 3 ? 3 : firstDigit >= 8 ? 4 : 6;

  return [
    {
      id: 1,
      name: 'PAC',
      company: 'Correios',
      price: qualifiesFree ? 0 : basePac,
      deliveryDays: pacDays,
      deliveryRange: `${Math.max(2, pacDays - 1)} a ${pacDays + 1} dias úteis`,
      source: 'simulation',
    },
    {
      id: 2,
      name: 'SEDEX',
      company: 'Correios',
      price: qualifiesFree ? Math.round(baseSedex * 0.45 * 100) / 100 : baseSedex,
      deliveryDays: sedexDays,
      deliveryRange: `${Math.max(1, sedexDays - 1)} a ${sedexDays} dias úteis`,
      source: 'simulation',
    },
    {
      id: 3,
      name: '.Package',
      company: 'Jadlog',
      price: qualifiesFree ? 0 : baseJadlog,
      deliveryDays: jadlogDays,
      deliveryRange: `${Math.max(2, jadlogDays - 1)} a ${jadlogDays + 1} dias úteis`,
      source: 'simulation',
    },
  ];
}
