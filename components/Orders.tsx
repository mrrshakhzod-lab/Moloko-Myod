'use client';

import { brand } from '@brand/brand';
import { Check, CircleCheckBig, Copy, ImageUp, Phone, ReceiptText, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { cartKey, itemName, variants } from '@/lib/shared/cart';
import { clock, dateTime, km, money, prettyCard, prettyPhone } from '@/lib/shared/format';
import { statusFlow, statusLabel } from '@/lib/shared/pricing';
import type { Order, OrderItem } from '@/lib/shared/types';
import { api } from '@/lib/client/api';
import { shrinkImage } from '@/lib/client/image';
import { useShop } from '@/lib/client/store';
import { confirmDialog, haptic } from '@/lib/client/tg';
import { Photo } from './Menu';
import { ReviewSheet } from './ProductPage';
import { Button, Empty, Loading, LoadError, useLoad } from './ui';

export const isActive = (o: Order) => o.status !== 'done' && o.status !== 'cancelled';

export function StatusPill({ order: o }: { order: Order }) {
  return <span className={`pill pill-${o.status}`}>{statusLabel(o.status, o.type)}</span>;
}

export function OrdersTab() {
  const me = useShop((s) => s.data?.me);
  const { open, setTab } = useShop.getState();
  const { data, error, reload } = useLoad<Order[]>(me ? '/orders' : null, 20_000);
  return (
    <main className="view">
      <h1 className="script title">Buyurtmalar</h1>
      {!me || data?.length === 0 ? (
        <Empty
          icon={<ReceiptText size={34} />}
          title="Hali buyurtma yoʻq"
          text={me ? 'Birinchi buyurtmangiz shu yerda koʻrinadi.' : 'Buyurtmalarni koʻrish uchun ilovani Telegram bot orqali oching.'}
          action={<Button onClick={() => setTab('menu')}>Menyuni ochish</Button>}
        />
      ) : data ? (
        <ul className="order-list">
          {data.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => open({ name: 'order', id: o.id })}>
                <span className="row-between">
                  <strong>№{o.id}</strong>
                  <StatusPill order={o} />
                </span>
                <span className="order-names">{o.items.map((i) => `${itemName(i)} × ${i.qty}`).join(', ')}</span>
                <span className="row-between">
                  <span className="muted">{dateTime(o.createdAt)}</span>
                  <strong>{money(o.total)}</strong>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : error ? (
        <LoadError text={error} retry={reload} />
      ) : (
        <Loading />
      )}
    </main>
  );
}

export function Timeline({ order: o }: { order: Order }) {
  const at = new Map(o.events.map((e) => [e.status, e.at]));
  if (o.status === 'cancelled') {
    return (
      <div className="cancelled-note">
        <X size={22} />
        <p>
          <strong>Buyurtma bekor qilindi</strong>
          {o.cancelReason && <span>{o.cancelReason}</span>}
        </p>
      </div>
    );
  }
  const flow = statusFlow(o.type);
  const now = flow.indexOf(o.status);
  return (
    <ol className="timeline">
      {flow.map((st, i) => (
        <li key={st} className={i < now || o.status === 'done' ? 'past' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}>
          <i aria-hidden="true">{(i < now || o.status === 'done') && <Check size={14} strokeWidth={3} />}</i>
          <span>{i === 0 && now > 0 ? 'Buyurtma berildi' : statusLabel(st, o.type)}</span>
          {at.has(st) && <time>{clock(at.get(st)!)}</time>}
        </li>
      ))}
    </ol>
  );
}

export function OrderSummary({ order: o, onItem }: { order: Order; onItem?: (i: OrderItem) => React.ReactNode }) {
  return (
    <>
      <ul className="cart-list compact">
        {o.items.map((i, n) => (
          <li key={n}>
            <div className="thumb">
              <Photo src={i.image} />
            </div>
            <div className="cart-info">
              <strong>{itemName(i)}</strong>
              <span className="muted">
                {i.qty} × {money(i.price)}
              </span>
              {onItem?.(i)}
            </div>
            <span className="price">{money(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="totals">
        {o.discount > 0 && (
          <div className="good">
            <dt>Chegirma ({o.promoCode})</dt>
            <dd>−{money(o.discount)}</dd>
          </div>
        )}
        {o.type === 'delivery' && (
          <div>
            <dt>Yetkazish{o.distanceKm !== null && ` (≈ ${km(o.distanceKm)})`}</dt>
            <dd>{money(o.deliveryFee)}</dd>
          </div>
        )}
        <div className="sum">
          <dt>Jami</dt>
          <dd>{money(o.total)}</dd>
        </div>
      </dl>
    </>
  );
}

function CardPayment({ order: o, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const s = useShop((st) => st.data!.settings);
  const { notify, fail } = useShop.getState();
  const [busy, setBusy] = useState(false);
  if (o.paymentStatus === 'paid') {
    return (
      <div className="pay-note good">
        <CircleCheckBig size={20} /> Toʻlov tasdiqlandi
      </div>
    );
  }
  const copy = (value: string, done: string) =>
    navigator.clipboard.writeText(value).then(
      () => {
        haptic.ok();
        notify(done);
      },
      () => notify('Nusxalab boʻlmadi, raqamni qoʻlda yozing', 'error'),
    );
  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await api.post<Order>(`/orders/${o.id}/receipt`, await shrinkImage(file)));
      haptic.ok();
      notify('Chek yuborildi. Tekshirib, xabar beramiz');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="pay-card">
      <h2>Kartaga oʻtkazish</h2>
      {o.paymentStatus === 'rejected' && (
        <p className="field-error">Chekni tasdiqlay olmadik. Toʻlovni tekshirib, chekni qayta yuklang.</p>
      )}
      <button type="button" className="plastic" onClick={() => copy(s.cardNumber, 'Karta raqami nusxalandi')}>
        <span>{prettyCard(s.cardNumber)}</span>
        <Copy size={18} aria-label="Nusxalash" />
        <small>{s.cardOwner}</small>
      </button>
      <button type="button" className="amount" onClick={() => copy(String(o.total), 'Summa nusxalandi')}>
        <span className="muted">Summa</span>
        <strong>{money(o.total)}</strong>
        <Copy size={16} aria-label="Nusxalash" />
      </button>
      {o.paymentStatus === 'receipt' && (
        <div className="pay-note">
          <CircleCheckBig size={20} /> Chek yuborilgan, tekshirilmoqda
        </div>
      )}
      <label className={`btn ${o.paymentStatus === 'receipt' ? 'btn-soft' : 'btn-primary'}`} aria-busy={busy}>
        <ImageUp size={20} />
        <span>{busy ? 'Yuklanmoqda…' : o.paymentStatus === 'receipt' ? 'Chekni almashtirish' : 'Chek rasmini yuklash'}</span>
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
    </section>
  );
}

export function OrderPage({ id, justPlaced }: { id: number; justPlaced?: boolean }) {
  const { data: o, setData, error, reload } = useLoad<Order>(`/orders/${id}`, 10_000);
  const settings = useShop((s) => s.data!.settings);
  const products = useShop((s) => s.data!.products);
  const { fail, setCart, open, notify, load } = useShop.getState();
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<OrderItem | null>(null);
  if (!o) return error ? <LoadError text={error} retry={reload} /> : <Loading />;

  async function cancel() {
    if (!(await confirmDialog('Buyurtmani bekor qilasizmi?'))) return;
    setBusy(true);
    try {
      setData(await api.post<Order>(`/orders/${id}/cancel`));
      void load();
    } catch (e) {
      fail(e);
      void reload();
    } finally {
      setBusy(false);
    }
  }
  function repeat() {
    const ok = o!.items.filter((i) => products.some((p) => p.id === i.productId && p.available && variants(p).some((v) => v.option === i.option)));
    if (!ok.length) return notify(`Bu ${brand.item}lar hozir menyuda yoʻq`, 'error');
    setCart(Object.fromEntries(ok.map((i) => [cartKey(i.productId!, i.option), i.qty])));
    if (ok.length < o!.items.length) notify(`Baʼzi ${brand.item}lar tugagan, qolganlari savatga qoʻshildi`);
    open({ name: 'cart' });
  }

  return (
    <>
      {justPlaced && o.status === 'new' ? (
        <div className="placed">
          <CircleCheckBig size={44} strokeWidth={1.6} />
          <h1>Rahmat! Buyurtma №{o.id}</h1>
          <p>
            {o.paymentMethod === 'card'
              ? 'Endi pulni kartaga oʻtkazib, chekni yuklang.'
              : 'Kafe tasdiqlashi bilan bot sizga xabar yuboradi.'}
          </p>
        </div>
      ) : (
        <div className="page-head">
          <h1>Buyurtma №{o.id}</h1>
          <span className="muted">{dateTime(o.createdAt)}</span>
        </div>
      )}
      {o.paymentMethod === 'card' && o.status !== 'cancelled' && settings.cardNumber && (
        <CardPayment order={o} onChange={setData} />
      )}
      <Timeline order={o} />
      <OrderSummary
        order={o}
        onItem={(i) =>
          o.status === 'done' && i.productId !== null ? (
            <button type="button" className="text-btn" onClick={() => setReview(i)}>
              Baholash
            </button>
          ) : null
        }
      />
      <dl className="facts">
        <div>
          <dt>{o.type === 'delivery' ? 'Yetkazish manzili' : 'Olib ketish joyi'}</dt>
          <dd>{o.type === 'delivery' ? [o.address, o.details].filter(Boolean).join(', ') : settings.address}</dd>
        </div>
        <div>
          <dt>Toʻlov</dt>
          <dd>{o.paymentMethod === 'cash' ? 'Naqd pul' : 'Kartaga oʻtkazma'}</dd>
        </div>
        {o.comment && (
          <div>
            <dt>Izoh</dt>
            <dd>{o.comment}</dd>
          </div>
        )}
      </dl>
      <div className="stack">
        <a className="btn btn-soft" href={`tel:${settings.phone}`}>
          <Phone size={18} />
          <span>Kafega qoʻngʻiroq: {prettyPhone(settings.phone)}</span>
        </a>
        {!isActive(o) && (
          <Button icon={<RotateCcw size={18} />} onClick={repeat}>
            Yana shunday buyurtma
          </Button>
        )}
        {o.status === 'new' && (
          <Button kind="danger" onClick={cancel} busy={busy}>
            Bekor qilish
          </Button>
        )}
      </div>
      {review && (
        <ReviewSheet
          productId={review.productId!}
          productName={review.name}
          onClose={() => setReview(null)}
          onSaved={() => undefined}
        />
      )}
    </>
  );
}
