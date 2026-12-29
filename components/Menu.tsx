'use client';

import { brand } from '@brand/brand';
import { CakeSlice, Heart, Plus, Search, Star, TicketPercent, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { priceVaries } from '@/lib/shared/cart';
import { money } from '@/lib/shared/format';
import { isOpenAt } from '@/lib/shared/pricing';
import type { Banner, Product } from '@/lib/shared/types';
import { photoUrl } from '@/lib/client/photo';
import { cartLines, useShop } from '@/lib/client/store';
import { haptic } from '@/lib/client/tg';
import { Sign } from './Sign';
import { Button, Empty, FavButton, Stepper } from './ui';

export function Photo({ src, alt = '', large }: { src: string | null; alt?: string; large?: boolean }) {
  return src ? (
    <img src={photoUrl(src, large)} alt={alt} loading="lazy" decoding="async" />
  ) : (
    <span className="no-photo" aria-hidden="true">
      <CakeSlice size={36} strokeWidth={1.4} />
    </span>
  );
}

export function discountPercent(p: Pick<Product, 'price' | 'oldPrice'>): number {
  return p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
}

export function ProductCard({ product: p }: { product: Product }) {
  const qty = useShop((s) => cartLines({ products: [p] }, s.cart).reduce((n, l) => n + l.qty, 0));
  const setQty = useShop((s) => s.setQty);
  const open = useShop((s) => s.open);
  const off = discountPercent(p);
  return (
    <article className={`card${p.available ? '' : ' sold-out'}`}>
      <div className="card-photo">
        <Photo src={p.image} />
        {off > 0 && p.available && <span className="tag">−{off}%</span>}
      </div>
      <div className="card-text">
        <h3>
          <button type="button" className="card-link" onClick={() => open({ name: 'product', id: p.id })}>
            {p.name}
          </button>
        </h3>
        <p className="card-meta">
          {p.unit && <span>{p.unit}</span>}
          {p.options.length > 0 && <span>{p.options.length} xil</span>}
          {p.rating !== null && (
            <span className="rating">
              <Star size={13} /> {p.rating}
            </span>
          )}
        </p>
        <p className="price">
          {money(p.price)}
          {priceVaries(p) && 'dan'}
          {p.oldPrice && <s>{money(p.oldPrice)}</s>}
        </p>
      </div>
      <FavButton id={p.id} />
      <div className="card-add">
        {!p.available ? (
          <span className="sold-tag">Tugagan</span>
        ) : p.options.length ? (
          <button
            type="button"
            className="add"
            onClick={() => open({ name: 'product', id: p.id })}
            aria-label={`${p.name}: turini tanlash${qty ? `, savatda ${qty} ta` : ''}`}
          >
            {qty || <Plus size={22} />}
          </button>
        ) : qty ? (
          <Stepper qty={qty} onChange={(q) => setQty(String(p.id), q)} name={p.name} />
        ) : (
          <button type="button" className="add" onClick={() => setQty(String(p.id), 1)} aria-label={`${p.name}: savatga qoʻshish`}>
            <Plus size={22} />
          </button>
        )}
      </div>
    </article>
  );
}

function BannerCard({ banner: b }: { banner: Banner }) {
  const notify = useShop((s) => s.notify);
  async function copy() {
    try {
      await navigator.clipboard.writeText(b.promoCode!);
      haptic.ok();
      notify(`${b.promoCode} nusxalandi. Savatda kiriting`);
    } catch {
      notify(`Promokod: ${b.promoCode}`);
    }
  }
  return (
    <div className="banner">
      <div>
        <h3>{b.title}</h3>
        {b.text && <p>{b.text}</p>}
        {b.promoCode && (
          <button type="button" onClick={copy}>
            <TicketPercent size={16} /> {b.promoCode}
          </button>
        )}
      </div>
      {b.image && <img src={photoUrl(b.image)} alt="" />}
    </div>
  );
}

const normalize = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’'`]/g, '');

export function Menu() {
  const data = useShop((s) => s.data)!;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<number>(0);
  const sections = useRef(new Map<number, HTMLElement>());
  const chips = useRef<HTMLDivElement>(null);
  const jumping = useRef(0);

  const groups = useMemo(() => {
    const popular = data.products.filter((p) => p.popular && p.available);
    return [
      ...(popular.length ? [{ id: 0, name: 'Ommabop', products: popular }] : []),
      ...data.categories
        .map((c) => ({ id: c.id, name: c.name, products: data.products.filter((p) => p.categoryId === c.id) }))
        .filter((g) => g.products.length),
    ];
  }, [data]);

  const q = normalize(query.trim());
  const found = q ? data.products.filter((p) => normalize(`${p.name} ${p.description}`).includes(q)) : null;

  useEffect(() => {
    if (found) return;
    const onScroll = () => {
      if (Date.now() < jumping.current) return;
      let current = groups[0]?.id ?? 0;
      for (const g of groups) {
        const el = sections.current.get(g.id);
        if (el && el.getBoundingClientRect().top < 140) current = g.id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [groups, Boolean(found)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const bar = chips.current;
    const chip = bar?.querySelector<HTMLElement>('[aria-current="true"]');
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [active]);

  const s = data.settings;
  const openNow = isOpenAt(s, new Date());

  return (
    <main className="view">
      <Sign />
      <p className={`open-state${openNow ? '' : ' closed'}`}>
        <i aria-hidden="true" />
        {openNow
          ? s.openTime === s.closeTime
            ? 'Kecha-kunduz ochiq'
            : `Ochiq, ${s.closeTime} gacha`
          : s.accepting
            ? `Yopiq, ${s.openTime} da ochilamiz`
            : 'Hozircha buyurtma qabul qilmayapmiz'}
        {openNow && s.prepMinutes > 0 && <span>Tayyorlash ≈ {s.prepMinutes} daqiqa</span>}
      </p>

      <div className="search">
        <Search size={19} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`${brand.Item} qidirish`}
          aria-label={`${brand.Item} qidirish`}
          enterKeyHint="search"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Tozalash">
            <X size={18} />
          </button>
        )}
      </div>

      {found ? (
        found.length ? (
          <div className="grid">
            {found.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <Empty icon={<Search size={34} />} title="Hech narsa topilmadi" text={`«${query.trim()}» boʻyicha ${brand.item} yoʻq. Boshqa soʻz bilan qidirib koʻring.`} />
        )
      ) : (
        <>
          {data.banners.length > 0 && (
            <div className="banners">
              {data.banners.map((b) => (
                <BannerCard key={b.id} banner={b} />
              ))}
            </div>
          )}
          {groups.length === 0 && (
            <Empty icon={<CakeSlice size={34} />} title="Menyu tayyorlanmoqda" text={`Tez orada ${brand.item}lar shu yerda paydo boʻladi.`} />
          )}
          {groups.length > 1 && (
            <nav className="chips" ref={chips} aria-label="Boʻlimlar">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-current={g.id === active}
                  onClick={() => {
                    haptic.select();
                    jumping.current = Date.now() + 700;
                    setActive(g.id);
                    const el = sections.current.get(g.id);
                    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' });
                  }}
                >
                  {g.name}
                </button>
              ))}
            </nav>
          )}
          {groups.map((g) => (
            <section
              key={g.id}
              ref={(el) => {
                if (el) sections.current.set(g.id, el);
                else sections.current.delete(g.id);
              }}
            >
              <h2 className="script">{g.name}</h2>
              <div className="grid">
                {g.products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}

export function Favorites() {
  const data = useShop((s) => s.data)!;
  const setTab = useShop((s) => s.setTab);
  const favs = data.products.filter((p) => data.me?.favorites.includes(p.id));
  return (
    <main className="view">
      <h1 className="script title">Sevimlilar</h1>
      {favs.length ? (
        <div className="grid">
          {favs.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <Empty
          icon={<Heart size={34} />}
          title="Hali sevimlilar yoʻq"
          text={`Yoqqan ${brand.item} yonidagi yurakchani bosing, u shu yerda saqlanadi.`}
          action={<Button onClick={() => setTab('menu')}>Menyuni ochish</Button>}
        />
      )}
    </main>
  );
}
