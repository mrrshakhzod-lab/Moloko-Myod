'use client';

import { brand } from '@brand/brand';
import { ShoppingBag, TicketPercent, X } from 'lucide-react';
import { useState } from 'react';
import { itemName } from '@/lib/shared/cart';
import { money } from '@/lib/shared/format';
import { isOpenAt, promoDiscount } from '@/lib/shared/pricing';
import { api } from '@/lib/client/api';
import { cartLines, cartSubtotal, useShop, type PromoTerms } from '@/lib/client/store';
import { confirmDialog, haptic } from '@/lib/client/tg';
import { Photo } from './Menu';
import { ActionBar, Button, Empty, Stepper } from './ui';

/** Savat o'zgarib, promokod sharti buzilgan bo'lsa chegirma 0 bo'ladi. */
export function useTotals() {
  const data = useShop((s) => s.data)!;
  const cart = useShop((s) => s.cart);
  const promo = useShop((s) => s.promo);
  const lines = cartLines(data, cart);
  const subtotal = cartSubtotal(lines);
  const promoOk = Boolean(promo && subtotal >= promo.minTotal);
  return { lines, subtotal, promo, promoOk, discount: promo && promoOk ? promoDiscount(promo, subtotal) : 0 };
}

function PromoField() {
  const { subtotal, promo, promoOk } = useTotals();
  const { setPromo, fail } = useShop.getState();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (promo) {
    return (
      <div className={`promo-on${promoOk ? '' : ' off'}`}>
        <TicketPercent size={20} />
        <span>
          <strong>{promo.code}</strong>
          {promoOk
            ? ` ${promo.kind === 'percent' ? `${promo.value}%` : money(promo.value)} chegirma`
            : ` ${money(promo.minTotal)}dan boshlab ishlaydi`}
        </span>
        <button type="button" className="icon-btn" onClick={() => setPromo(null)} aria-label="Promokodni olib tashlash">
          <X size={18} />
        </button>
      </div>
    );
  }
  async function apply() {
    setBusy(true);
    try {
      setPromo(await api.get<PromoTerms>(`/promo?code=${encodeURIComponent(code.trim())}&subtotal=${subtotal}`));
      haptic.ok();
      setCode('');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="promo-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) void apply();
      }}
    >
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Promokod"
        aria-label="Promokod"
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={30}
      />
      <button type="submit" disabled={!code.trim() || busy}>
        {busy ? '…' : 'Qoʻllash'}
      </button>
    </form>
  );
}

export function CartPage() {
  const { lines, subtotal, promo, promoOk, discount } = useTotals();
  const s = useShop((st) => st.data!.settings);
  const me = useShop((st) => st.data!.me);
  const { setQty, setCart, open, setTab, notify } = useShop.getState();
  if (!lines.length) {
    return (
      <Empty
        icon={<ShoppingBag size={34} />}
        title="Savat boʻsh"
        text={`Menyudan yoqqan ${brand.item}ni tanlang.`}
        action={<Button onClick={() => setTab('menu')}>Menyuni ochish</Button>}
      />
    );
  }
  const openNow = isOpenAt(s, new Date());
  const shortBy = s.minOrder - subtotal;
  const blocked = !openNow
    ? s.accepting
      ? `Yopiqmiz, ${s.openTime} da ochilamiz`
      : 'Hozircha buyurtma olmayapmiz'
    : subtotal === 0
      ? `Savatdagi ${brand.item}lar tugagan`
      : shortBy > 0
        ? `Yana ${money(shortBy)}lik qoʻshing`
        : '';
  return (
    <>
      <div className="page-head">
        <h1>Savat</h1>
        <button
          type="button"
          className="text-btn"
          onClick={async () => (await confirmDialog('Savatni tozalaysizmi?')) && setCart({})}
        >
          Tozalash
        </button>
      </div>
      <ul className="cart-list">
        {lines.map(({ key, product: p, option, price, qty }) => (
          <li key={key} className={p.available ? '' : 'sold-out'}>
            <div className="thumb">
              <Photo src={p.image} />
            </div>
            <div className="cart-info">
              <strong>{p.name}</strong>
              <span className="muted">{p.available ? [option, p.unit].filter(Boolean).join(' · ') : 'Tugagan'}</span>
              <div className="row-between">
                <span className="price">{money(price * qty)}</span>
                {p.available ? (
                  <Stepper qty={qty} onChange={(q) => setQty(key, q)} name={itemName({ name: p.name, option })} />
                ) : (
                  <button type="button" className="text-btn" onClick={() => setQty(key, 0)}>
                    Olib tashlash
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {me && <PromoField />}
      <dl className="totals">
        <div>
          <dt>{brand.Item}lar</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        {promo && promoOk && (
          <div className="good">
            <dt>Chegirma</dt>
            <dd>−{money(discount)}</dd>
          </div>
        )}
      </dl>
      <p className="muted small">Yetkazish narxi keyingi qadamda, manzilingizga qarab hisoblanadi.</p>
      <ActionBar>
        <Button
          disabled={Boolean(blocked)}
          aside={blocked ? undefined : money(subtotal - discount)}
          onClick={() =>
            me ? open({ name: 'checkout' }) : notify('Buyurtma berish uchun ilovani Telegram bot orqali oching', 'error')
          }
        >
          {blocked || 'Rasmiylashtirish'}
        </Button>
      </ActionBar>
    </>
  );
}
