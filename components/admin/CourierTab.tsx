'use client';

import { Bike, Phone, Route } from 'lucide-react';
import { useState } from 'react';
import { itemName } from '@/lib/shared/cart';
import { clock, km, money, prettyPhone } from '@/lib/shared/format';
import type { CourierDesk, Order } from '@/lib/shared/types';
import { api } from '@/lib/client/api';
import { useShop } from '@/lib/client/store';
import { confirmDialog, haptic, openExternal } from '@/lib/client/tg';
import { Button, Empty, Loading, LoadError, useLoad } from '../ui';
import { LeaveButton } from './LeaveButton';

export function CourierTab() {
  const { data, setData, error, reload } = useLoad<CourierDesk>('/courier/orders', 10_000);
  const [busy, setBusy] = useState<number | null>(null);
  const { fail, notify } = useShop.getState();

  async function step(o: Order) {
    if (o.status === 'on_way') {
      const ask =
        o.paymentMethod === 'cash'
          ? `№${o.id}: mijozdan ${money(o.total)} oldingizmi va buyurtmani topshirdingizmi?`
          : `№${o.id}: buyurtmani mijozga topshirdingizmi?`;
      if (!(await confirmDialog(ask))) return;
    }
    setBusy(o.id);
    try {
      setData(await api.post<CourierDesk>(`/courier/orders/${o.id}/${o.status}`));
      haptic.ok();
      notify(o.status === 'on_way' ? 'Barakalla, yetkazildi!' : 'Mijozga xabar berildi: yoʻldasiz');
    } catch (e) {
      fail(e);
      void reload();
    } finally {
      setBusy(null);
    }
  }

  // Kafe «Kuryerga berildi»ni o'zi bossa, buyurtma hali hech kimga yozilmagan bo'ladi: u ham yo'lda hisoblanadi.
  const mine = data?.orders.filter((o) => o.status === 'on_way') ?? [];
  const waiting = data?.orders.filter((o) => o.status === 'preparing') ?? [];
  const card = (o: Order) => <DeliveryCard key={o.id} order={o} busy={busy === o.id} onStep={() => step(o)} />;
  return (
    <main className="view">
      <h1 className="script title">Kuryer</h1>
      {!data ? (
        error ? <LoadError text={error} retry={reload} /> : <Loading />
      ) : (
        <>
          <div className="tiles">
            <div className="tile">
              <span>Bugun yetkazdingiz</span>
              <b>{data.today.count} ta</b>
            </div>
            <div className="tile">
              <span>Olingan naqd pul</span>
              <b>{money(data.today.cash)}</b>
            </div>
          </div>
          {mine.length > 0 && (
            <section className="deliveries">
              <h2>Yoʻlda</h2>
              {mine.map(card)}
            </section>
          )}
          {waiting.length > 0 && (
            <section className="deliveries">
              <h2>Kafedan olib ketish kerak</h2>
              {waiting.map(card)}
            </section>
          )}
          {!data.orders.length && (
            <Empty
              icon={<Bike size={34} />}
              title="Hozir yetkazish yoʻq"
              text="Kafe buyurtmani tayyorlay boshlashi bilan bot sizga xabar yuboradi."
            />
          )}
        </>
      )}
      <LeaveButton />
    </main>
  );
}

function DeliveryCard({ order: o, busy, onStep }: { order: Order; busy: boolean; onStep: () => void }) {
  return (
    <article className="panel delivery" aria-label={`Buyurtma №${o.id}`}>
      <p className="row-between muted">
        <span>
          №{o.id}, {clock(o.createdAt)}
        </span>
        <span>≈ {km(o.distanceKm ?? 0)}</span>
      </p>
      <p className="delivery-to">
        <strong>{o.address}</strong>
        {o.details && <span className="muted">{o.details}</span>}
      </p>
      <div className="stack-row">
        <Button
          kind="soft"
          small
          icon={<Route size={18} />}
          onClick={() => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`)}
        >
          Yoʻl koʻrsatish
        </Button>
        <a className="btn btn-soft btn-small" href={`tel:${o.phone}`}>
          <Phone size={18} />
          <span>Qoʻngʻiroq</span>
        </a>
      </div>
      <p className="muted">
        {o.customerName}, {prettyPhone(o.phone)}
      </p>
      <p>{o.items.map((i) => `${itemName(i)} × ${i.qty}`).join(', ')}</p>
      {o.comment && <p className="muted">Izoh: {o.comment}</p>}
      <Payment order={o} />
      <Button busy={busy} onClick={onStep}>
        {o.status === 'preparing' ? 'Oldim, yoʻlga chiqdim' : 'Yetkazildi'}
      </Button>
    </article>
  );
}

function Payment({ order: o }: { order: Order }) {
  if (o.paymentMethod === 'cash')
    return (
      <div className="delivery-pay">
        <span className="row-between">
          Mijozdan oling <b>{money(o.total)}</b>
        </span>
        {o.changeFrom && (
          <span className="row-between muted">
            {money(o.changeFrom)}dan qaytim <b>{money(o.changeFrom - o.total)}</b>
          </span>
        )}
      </div>
    );
  return (
    <div className={`delivery-pay ${o.paymentStatus === 'paid' ? 'ok' : 'warn'}`}>
      {o.paymentStatus === 'paid' ? 'Karta orqali toʻlangan, pul olmang' : 'Karta toʻlovi hali tasdiqlanmagan, kafedan soʻrang'}
    </div>
  );
}
