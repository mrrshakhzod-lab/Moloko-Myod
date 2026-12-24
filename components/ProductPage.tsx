'use client';

import { Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { dateTime, money } from '@/lib/shared/format';
import type { Review } from '@/lib/shared/types';
import { api } from '@/lib/client/api';
import { useShop } from '@/lib/client/store';
import { haptic } from '@/lib/client/tg';
import { discountPercent, Photo } from './Menu';
import { ActionBar, Button, FavButton, Sheet, StarInput, Stars, Stepper, TextArea, useLoad } from './ui';

export function ReviewSheet({
  productId,
  productName,
  initial,
  onClose,
  onSaved,
}: {
  productId: number;
  productName: string;
  initial?: Review;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [text, setText] = useState(initial?.text ?? '');
  const [busy, setBusy] = useState(false);
  const { fail, notify, load } = useShop.getState();
  async function save() {
    setBusy(true);
    try {
      await api.post('/reviews', { productId, rating, text });
      haptic.ok();
      notify('Rahmat! Bahoyingiz saqlandi');
      onSaved();
      onClose();
      void load();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }
  return (
    <Sheet title={productName} onClose={onClose}>
      <StarInput value={rating} onChange={setRating} />
      <TextArea label="Fikringiz" placeholder="Taʼmi, yangiligi, bezagi…" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
      <Button onClick={save} busy={busy} disabled={!rating}>
        {rating ? 'Bahoni yuborish' : 'Yulduzchani tanlang'}
      </Button>
    </Sheet>
  );
}

export function ProductPage({ id }: { id: number }) {
  const p = useShop((s) => s.data?.products.find((x) => x.id === id));
  const signedIn = useShop((s) => Boolean(s.data?.me));
  const qty = useShop((s) => s.cart[id] ?? 0);
  const { setQty, open } = useShop.getState();
  const [reviewing, setReviewing] = useState(false);
  const { data, reload } = useLoad<{ reviews: Review[]; canReview: boolean }>(signedIn && p ? `/products/${id}/reviews` : null);
  if (!p) return <p className="page-note">Bu shirinlik menyudan olingan.</p>;
  const off = discountPercent(p);
  const mine = data?.reviews.find((r) => r.mine);
  return (
    <>
      <div className="hero-photo">
        <Photo src={p.image} alt={p.name} />
        <FavButton id={p.id} />
      </div>
      <div className="product-body">
        <h1>{p.name}</h1>
        <p className="product-meta">
          {p.unit && <span>{p.unit}</span>}
          {p.rating !== null && (
            <span className="rating">
              <Star size={15} /> {p.rating} · {p.reviewCount} ta baho
            </span>
          )}
        </p>
        <p className="price big">
          {money(p.price)}
          {p.oldPrice && <s>{money(p.oldPrice)}</s>}
          {off > 0 && <span className="tag inline">−{off}%</span>}
        </p>
        {p.description && <p className="description">{p.description}</p>}

        {data && (data.reviews.length > 0 || data.canReview) && (
          <section className="reviews">
            <div className="row-between">
              <h2>Baholar</h2>
              {data.canReview && (
                <Button kind="soft" small onClick={() => setReviewing(true)}>
                  {mine ? 'Bahomni oʻzgartirish' : 'Baholash'}
                </Button>
              )}
            </div>
            {data.reviews.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
          </section>
        )}
      </div>
      <ActionBar>
        {!p.available ? (
          <Button disabled>Hozircha tugagan</Button>
        ) : qty ? (
          <>
            <Stepper qty={qty} onChange={(q) => setQty(p.id, q)} name={p.name} />
            <Button onClick={() => open({ name: 'cart' })} aside={money(p.price * qty)}>
              Savatga oʻtish
            </Button>
          </>
        ) : (
          <Button onClick={() => setQty(p.id, 1)} aside={money(p.price)}>
            Savatga qoʻshish
          </Button>
        )}
      </ActionBar>
      {reviewing && (
        <ReviewSheet productId={p.id} productName={p.name} initial={mine} onClose={() => setReviewing(false)} onSaved={reload} />
      )}
    </>
  );
}

export function ReviewItem({ review: r, onDelete }: { review: Review; onDelete?: () => void }) {
  return (
    <article className="review">
      <div className="row-between">
        <strong>{r.author || 'Mijoz'}</strong>
        <Stars value={r.rating} />
      </div>
      {onDelete && <p className="muted">{r.productName}</p>}
      {r.text && <p>{r.text}</p>}
      <div className="row-between">
        <time className="muted">{dateTime(r.createdAt)}</time>
        {onDelete && (
          <button type="button" className="icon-btn" onClick={onDelete} aria-label="Sharhni oʻchirish">
            <Trash2 size={18} />
          </button>
        )}
      </div>
    </article>
  );
}
