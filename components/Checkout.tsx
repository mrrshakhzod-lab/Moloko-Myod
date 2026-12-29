'use client';

import { brand } from '@brand/brand';
import { Banknote, Bike, CreditCard, MapPin, Phone, Store } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { deliveryLimit, groupDigits, km, money, normalizePhone, prettyPhone } from '@/lib/shared/format';
import { deliveryFee, inDeliveryZone, roadKm } from '@/lib/shared/pricing';
import type { Order, OrderType, PaymentMethod } from '@/lib/shared/types';
import { api, ApiError } from '@/lib/client/api';
import { useShop } from '@/lib/client/store';
import { askPhone, askWriteAccess, haptic, tg } from '@/lib/client/tg';
import { useTotals } from './Cart';
import { MapPicker, MapPreview, type Point } from './MapView';
import { ActionBar, Button, Field, NumberField, Segmented, TextArea } from './ui';

export function CheckoutPage({ picking, setPicking }: { picking: boolean; setPicking: (v: boolean) => void }) {
  const { settings: s, me } = useShop((st) => st.data)!;
  const { lines, subtotal, promo, promoOk, discount } = useTotals();
  const saved = me?.lastAddress ?? null;

  const [type, setType] = useState<OrderType>(s.deliveryEnabled ? 'delivery' : 'pickup');
  const [point, setPoint] = useState<Point | null>(saved ? { lat: saved.lat, lng: saved.lng } : null);
  const [draft, setDraft] = useState<Point>(point ?? { lat: s.lat, lng: s.lng });
  const [address, setAddress] = useState(saved?.address ?? '');
  const [details, setDetails] = useState(saved?.details ?? '');
  const [name, setName] = useState(me?.firstName ?? '');
  const [phone, setPhone] = useState(me?.phone ? prettyPhone(me.phone) : '+998 ');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [change, setChange] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Internet uzilib, tugma qayta bosilsa ham buyurtma bitta bo'lib qoladi.
  const clientKey = useRef(crypto.randomUUID());

  useEffect(() => {
    const app = tg();
    if (!app?.isVersionAtLeast('6.2')) return;
    app.enableClosingConfirmation();
    return () => app.disableClosingConfirmation();
  }, []);

  // Mijoz tuzatishi bilan qizil xato yo'qolsin.
  const fix = (field: string) => setErrors((e) => (e[field] ? { ...e, [field]: '' } : e));

  const distance = (p: Point) => roadKm(s.lat, s.lng, p.lat, p.lng);
  const dist = type === 'delivery' && point ? distance(point) : null;
  const inZone = dist === null || inDeliveryZone(dist, s);
  const fee = dist !== null && inZone ? deliveryFee(dist, s) : 0;
  const total = subtotal - discount + fee;

  if (picking) {
    const d = distance(draft);
    const ok = inDeliveryZone(d, s);
    return (
      <MapPicker
        start={draft}
        zone={{ lat: s.lat, lng: s.lng, km: s.maxKm }}
        autoLocate={!point}
        onMove={setDraft}
      >
        <p>
          <strong>{ok ? `Yetkazish: ${money(deliveryFee(d, s))}` : 'Bu yerga yetkaza olmaymiz'}</strong>
          <span className="muted">{ok ? `Kafedan ≈ ${km(d)}` : `Faqat ${km(s.maxKm)} gacha, bu joy ≈ ${km(d)}`}</span>
        </p>
        <Button
          disabled={!ok}
          onClick={() => {
            haptic.ok();
            setPoint(draft);
            fix('point');
            setPicking(false);
          }}
        >
          Shu yerga yetkazish
        </Button>
      </MapPicker>
    );
  }

  async function submit() {
    const normalized = normalizePhone(phone);
    const next: Record<string, string> = {};
    if (type === 'delivery') {
      if (!point) next.point = 'Xaritada joyingizni belgilang';
      else if (!inZone) next.point = `Bu joy uzoq. ${deliveryLimit(s)}`;
      if (!address.trim()) next.address = 'Koʻcha va uy raqamini yozing';
    }
    if (!name.trim()) next.name = 'Ismingizni yozing';
    if (!normalized) next.phone = 'Raqamni toʻliq kiriting: +998 90 123 45 67';
    if (payment === 'cash' && change !== null && change < total) next.change = `Kamida ${money(total)} boʻlsin`;
    setErrors(next);
    if (Object.keys(next).length) {
      haptic.error();
      setTimeout(() => document.querySelector('.field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    const st = useShop.getState();
    setBusy(true);
    try {
      const order = await api.post<Order>('/orders', {
        type,
        clientKey: clientKey.current,
        items: lines.filter((l) => l.product.available).map((l) => ({ productId: l.product.id, option: l.option, qty: l.qty })),
        promoCode: promo && promoOk ? promo.code : null,
        customerName: name,
        phone: normalized,
        comment,
        paymentMethod: payment,
        changeFrom: payment === 'cash' ? change : null,
        expectedTotal: total,
        ...(type === 'delivery' ? { address, details, ...point } : {}),
      });
      haptic.ok();
      st.setCart({});
      st.setPromo(null);
      st.replace([{ name: 'order', id: order.id, justPlaced: true }]);
      askWriteAccess();
      void st.load();
    } catch (e) {
      st.fail(e);
      if (e instanceof ApiError && e.code === 'stale') void st.load();
      setBusy(false);
    }
  }

  const both = s.deliveryEnabled && s.pickupEnabled;
  return (
    <>
      <div className="page-head">
        <h1>Rasmiylashtirish</h1>
      </div>

      <section className="block">
        {both && (
          <Segmented
            label="Olish usuli"
            value={type}
            onChange={setType}
            options={[
              { value: 'delivery', label: <><Bike size={18} /> Yetkazish</> },
              { value: 'pickup', label: <><Store size={18} /> Olib ketish</> },
            ]}
          />
        )}
        {type === 'delivery' ? (
          <>
            {point ? (
              <button type="button" className="map-open" onClick={() => setPicking(true)} aria-label="Joyni xaritada oʻzgartirish">
                <MapPreview point={point} />
                <span className="row-between">
                  <span>{inZone ? `≈ ${km(dist!)}, yetkazish ${money(fee)}` : 'Bu joy yetkazish hududidan tashqarida'}</span>
                  <b>Oʻzgartirish</b>
                </span>
              </button>
            ) : (
              <Button
                kind="soft"
                icon={<MapPin size={20} />}
                onClick={() => setPicking(true)}
              >
                Xaritada joyni belgilash
              </Button>
            )}
            {errors.point && <p className="field-error">{errors.point}</p>}
            <Field
              label="Manzil"
              placeholder="Koʻcha, uy raqami"
              value={address}
              maxLength={200}
              autoComplete="street-address"
              error={errors.address}
              onChange={(e) => {
                setAddress(e.target.value);
                fix('address');
              }}
            />
            <Field
              label="Kuryer uchun (ixtiyoriy)"
              placeholder="Podyezd, qavat, xonadon, moʻljal"
              value={details}
              maxLength={200}
              onChange={(e) => setDetails(e.target.value)}
            />
          </>
        ) : (
          <div className="pickup-info">
            <MapPin size={20} />
            <p>
              {s.branch && <span className="muted">{s.branch} filiali</span>}
              <strong>{s.address}</strong>
              {s.landmark && <span className="muted">{s.landmark}</span>}
              <span className="muted">
                Tayyor boʻlgach, bot xabar beradi{s.prepMinutes > 0 && ` (≈ ${s.prepMinutes} daqiqa)`}
              </span>
            </p>
          </div>
        )}
      </section>

      <section className="block">
        <h2>Aloqa</h2>
        <Field label="Ism" value={name} maxLength={60} autoComplete="given-name" error={errors.name} onChange={(e) => { setName(e.target.value); fix('name'); }} />
        <Field
          label="Telefon"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          maxLength={20}
          error={errors.phone}
          onChange={(e) => {
            setPhone(e.target.value);
            fix('phone');
          }}
        />
        {!normalizePhone(phone) && tg()?.isVersionAtLeast('6.9') && (
          <Button
            kind="soft"
            icon={<Phone size={18} />}
            onClick={async () => {
              const got = await askPhone();
              const n = got && normalizePhone(got);
              if (n) {
                setPhone(prettyPhone(n));
                fix('phone');
              }
            }}
          >
            Telegramdagi raqamimni qoʻyish
          </Button>
        )}
      </section>

      <section className="block">
        <h2>Toʻlov</h2>
        {s.cardNumber && (
          <Segmented
            label="Toʻlov usuli"
            value={payment}
            onChange={setPayment}
            options={[
              { value: 'cash', label: <><Banknote size={18} /> Naqd</> },
              { value: 'card', label: <><CreditCard size={18} /> Karta</> },
            ]}
          />
        )}
        {payment === 'cash' ? (
          <>
            {!s.cardNumber && <p>Naqd pul, {type === 'delivery' ? 'kuryerga' : 'olib ketishda'} toʻlaysiz.</p>}
            <NumberField
              label="Qaysi puldan qaytim kerak? (ixtiyoriy)"
              value={change}
              placeholder={groupDigits(Math.ceil((total + 1) / 50000) * 50000)}
              onChange={(v) => {
                setChange(v);
                fix('change');
              }}
            />
            {errors.change && <p className="field-error">{errors.change}</p>}
          </>
        ) : (
          <p className="muted">Buyurtmadan keyin karta raqami chiqadi: pul oʻtkazib, chek rasmini yuklaysiz.</p>
        )}
        <TextArea label="Izoh (ixtiyoriy)" value={comment} maxLength={300} rows={2} placeholder="Buyurtma haqida qoʻshimcha" onChange={(e) => setComment(e.target.value)} />
      </section>

      <dl className="totals">
        <div>
          <dt>{brand.Item}lar</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="good">
            <dt>Chegirma ({promo?.code})</dt>
            <dd>−{money(discount)}</dd>
          </div>
        )}
        {type === 'delivery' && (
          <div>
            <dt>Yetkazish</dt>
            <dd>{point && inZone ? money(fee) : 'Joyni belgilang'}</dd>
          </div>
        )}
        <div className="sum">
          <dt>Jami</dt>
          <dd>{money(total)}</dd>
        </div>
      </dl>
      <ActionBar>
        <Button onClick={submit} busy={busy} disabled={!subtotal} aside={money(total)}>
          Buyurtma berish
        </Button>
      </ActionBar>
    </>
  );
}
