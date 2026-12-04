import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesContent = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
  entities: Record<
    string,
    {
      properties: Record<string, { maxLength?: number; enum?: string[] }>;
      required?: string[];
    }
  >;
  firestore: Record<string, { schema: { $ref: string } }>;
};

test('firestore.rules starts with default-deny catch-all and enforces Eight Pillars', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /function isVerifiedUser\(\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /function isBootstrappedAdmin\(\)/);
  assert.match(rulesContent, /function isAdmin\(\)/);
  // Zero-lookup list rules: allow list must not call isAdmin() or exists()
  const listLines = rulesContent
    .split('\n')
    .filter((line) => line.includes('allow list:'));
  assert.ok(listLines.length >= 6);
  for (const line of listLines) {
    assert.equal(line.includes('isAdmin('), false, `List rule must not invoke isAdmin(): ${line}`);
    assert.equal(line.includes('exists('), false, `List rule must not invoke exists(): ${line}`);
  }
});

test('all blueprint collections exist in firestore.rules with validation helpers', () => {
  const collections = Object.keys(blueprint.firestore);
  assert.ok(collections.includes('/products/{productId}'));
  assert.ok(collections.includes('/customers/{customerId}'));
  assert.ok(collections.includes('/orders/{orderId}'));
  assert.ok(collections.includes('/coupons/{couponId}'));
  assert.ok(collections.includes('/invoices/{invoiceId}'));
  assert.ok(collections.includes('/publicSettings/{settingId}'));
  assert.ok(collections.includes('/integrations/{integrationId}'));
  assert.ok(collections.includes('/rewardWallets/{walletId}'));

  for (const helper of [
    'isValidProduct',
    'isValidCustomer',
    'isValidOrder',
    'isValidCoupon',
    'isValidInvoice',
    'isValidPublicSettings',
    'isValidIntegrationConfig',
    'isValidRewardWallet',
  ]) {
    assert.ok(rulesContent.includes(`function ${helper}(data)`), `Missing helper ${helper}`);
  }
});

test('PII collections restrict reads to owner or admin and prevent unauthorized mutations', () => {
  assert.match(rulesContent, /match \/customers\/\{customerId\}[\s\S]*?allow get: if isVerifiedUser\(\)/);
  assert.match(rulesContent, /match \/orders\/\{orderId\}[\s\S]*?incoming\(\)\.status == 'Pendente'/);
  assert.match(rulesContent, /match \/orders\/\{orderId\}[\s\S]*?existing\(\)\.status != 'Cancelado'/);
  assert.match(rulesContent, /match \/invoices\/\{invoiceId\}[\s\S]*?allow delete: if false;/);
  assert.match(rulesContent, /match \/integrations\/\{integrationId\}[\s\S]*?allow get: if isAdmin\(\)/);
  assert.match(rulesContent, /match \/rewardWallets\/\{walletId\}[\s\S]*?allow delete: if false;/);
});

test('blueprint volumetric limits match rules string limits', () => {
  assert.equal(blueprint.entities.Product.properties.name.maxLength, 140);
  assert.match(rulesContent, /data\.name is string && data\.name\.size\(\) >= 2 && data\.name\.size\(\) <= 140/);
  assert.equal(blueprint.entities.Invoice.properties.xmlContent.maxLength, 50000);
  assert.match(rulesContent, /data\.xmlContent\.size\(\) <= 50000/);
});
