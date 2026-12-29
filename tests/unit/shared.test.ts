import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { cartKey, itemName, priceVaries, variants } from '../../lib/shared/cart.ts';
import { money, normalizePhone, prettyCard, prettyPhone } from '../../lib/shared/format.ts';
import { deliveryFee, isOpenAt, nextStatus, promoDiscount, roadKm } from '../../lib/shared/pricing.ts';
import { verifyInitData } from '../../lib/server/telegram.ts';

const fee = { baseKm: 3, baseFee: 10000, perKmFee: 2000, maxKm: 15 };

test('yetkazish narxi: boshlangan har km to‘liq hisoblanadi', () => {
  assert.equal(deliveryFee(0, fee), 10000);
  assert.equal(deliveryFee(3, fee), 10000);
  assert.equal(deliveryFee(3.1, fee), 12000);
  assert.equal(deliveryFee(4, fee), 12000);
  assert.equal(deliveryFee(4.1, fee), 14000);
  assert.equal(deliveryFee(5.3, { ...fee, baseKm: 0.3 }), 20000); // 5.3-0.3 suzuvchi xatosi
});

test('masofa: Toshkent markazidan ~1 km shimolga', () => {
  assert.equal(roadKm(41.3, 69.24, 41.3, 69.24), 0);
  assert.ok(Math.abs(roadKm(41.3, 69.24, 41.309, 69.24) - 1.3) <= 0.1);
});

test('ish vaqti Toshkent bo‘yicha', () => {
  const s = { openTime: '09:00', closeTime: '22:00', accepting: true };
  assert.equal(isOpenAt(s, new Date('2026-01-01T03:59:00Z')), false); // 08:59
  assert.equal(isOpenAt(s, new Date('2026-01-01T04:00:00Z')), true); // 09:00
  assert.equal(isOpenAt(s, new Date('2026-01-01T16:59:00Z')), true); // 21:59
  assert.equal(isOpenAt(s, new Date('2026-01-01T17:00:00Z')), false); // 22:00
  assert.equal(isOpenAt({ ...s, accepting: false }, new Date('2026-01-01T10:00:00Z')), false);
  const night = { openTime: '18:00', closeTime: '02:00', accepting: true };
  assert.equal(isOpenAt(night, new Date('2026-01-01T20:30:00Z')), true); // 01:30
  assert.equal(isOpenAt(night, new Date('2026-01-01T21:30:00Z')), false); // 02:30
  assert.equal(isOpenAt({ openTime: '00:00', closeTime: '00:00', accepting: true }, new Date()), true);
});

test('chegirma summadan oshmaydi', () => {
  assert.equal(promoDiscount({ kind: 'percent', value: 10 }, 185000), 18500);
  assert.equal(promoDiscount({ kind: 'fixed', value: 50000 }, 30000), 30000);
});

test('holatlar ketma-ketligi', () => {
  assert.equal(nextStatus('preparing', 'delivery'), 'on_way');
  assert.equal(nextStatus('preparing', 'pickup'), 'ready');
  assert.equal(nextStatus('done', 'pickup'), null);
  assert.equal(nextStatus('cancelled', 'delivery'), null);
});

test('formatlar', () => {
  assert.equal(money(1234567).replace(/\u00a0/g, ' '), '1 234 567 soʻm');
  assert.equal(normalizePhone('90 123-45-67'), '+998901234567');
  assert.equal(normalizePhone('+998 (90) 123 45 67'), '+998901234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(prettyPhone('+998901234567').replace(/\u00a0/g, ' '), '+998 90 123 45 67');
  assert.equal(prettyCard('8600123412341234').replace(/\u00a0/g, ' '), '8600 1234 1234 1234');
});

test('Telegram imzosi', () => {
  const token = '123:TEST';
  const sign = (fields: Record<string, string>) => {
    const check = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const secret = createHmac('sha256', 'WebAppData').update(token).digest();
    return new URLSearchParams({ ...fields, hash: createHmac('sha256', secret).update(check).digest('hex') }).toString();
  };
  const now = Date.now();
  const fields = { auth_date: String(Math.floor(now / 1000)), user: JSON.stringify({ id: 7, first_name: 'Ali & Vali' }) };
  assert.equal(verifyInitData(sign(fields), token, now)?.id, 7);
  assert.equal(verifyInitData(sign(fields), '123:OTHER', now), null);
  assert.equal(verifyInitData(sign(fields).replace('Ali', 'Eva'), token, now), null);
  assert.equal(verifyInitData(sign({ ...fields, auth_date: '1' }), token, now), null);
  assert.equal(verifyInitData('', token, now), null);
});

test('turlar: savat kaliti, nom va narx', () => {
  const plain = { price: 5000, options: [] };
  const sized = { price: 50000, options: [{ name: '30 sm', price: 50000 }, { name: '40 sm', price: 75000 }] };
  assert.deepEqual(variants(plain), [{ option: '', price: 5000 }]);
  assert.deepEqual(variants(sized).map((v) => cartKey(7, v.option)), ['7:30 sm', '7:40 sm']);
  assert.equal(cartKey(7, ''), '7');
  assert.equal(priceVaries(plain), false);
  assert.equal(priceVaries(sized), true);
  assert.equal(itemName({ name: 'Fakel', option: 'Miks' }), 'Fakel (Miks)');
  assert.equal(itemName({ name: 'Fakel', option: '' }), 'Fakel');
});
