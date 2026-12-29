'use client';

import { brand } from '@brand/brand';
import {
  CakeSlice, ChevronRight, Images, LayoutGrid, MessageSquareText, Plus, Search, Settings2, TicketPercent, Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { itemName, priceVaries } from '@/lib/shared/cart';
import { clock, dateTime, money } from '@/lib/shared/format';
import type { Banner, Category, Order, Product, Promo, Settings, Stats } from '@/lib/shared/types';
import { api } from '@/lib/client/api';
import { useShop, type Page } from '@/lib/client/store';
import { confirmDialog } from '@/lib/client/tg';
import { Photo } from '../Menu';
import { StatusPill } from '../Orders';
import { Button, Empty, Loading, LoadError, Segmented, Toggle, useLoad } from '../ui';
import { SalesChart } from './SalesChart';

export interface Catalog {
  categories: Category[];
  products: Product[];
  banners: Banner[];
  promos: Promo[];
}

type Section = 'orders' | 'products' | 'stats' | 'more';

export function AdminTab() {
  const [section, setSection] = useState<Section>('orders');
  return (
    <main className="view">
      <h1 className="script title">Boshqaruv</h1>
      <Accepting />
      <SetupHints />
      <Segmented
        label="Boʻlim"
        value={section}
        onChange={setSection}
        options={[
          { value: 'orders', label: 'Buyurtma' },
          { value: 'products', label: 'Menyu' },
          { value: 'stats', label: 'Savdo' },
          { value: 'more', label: 'Yana' },
        ]}
      />
      {section === 'orders' && <CafeOrders />}
      {section === 'products' && <AdminProducts />}
      {section === 'stats' && <AdminStats />}
      {section === 'more' && <More />}
    </main>
  );
}

function Accepting() {
  const s = useShop((st) => st.data!.settings);
  const { fail } = useShop.getState();
  async function set(accepting: boolean) {
    try {
      const settings = await api.post<Settings>('/admin/accepting', { accepting });
      const { data } = useShop.getState();
      if (data) useShop.setState({ data: { ...data, settings } });
    } catch (e) {
      fail(e);
    }
  }
  return (
    <div className="panel">
      <Toggle
        label="Buyurtma qabul qilish"
        hint={
          !s.accepting
            ? 'Toʻxtatilgan: mijozlar faqat menyuni koʻradi'
            : s.openTime === s.closeTime
              ? 'Mijozlar kecha-kunduz buyurtma bera oladi'
              : `Mijozlar ${s.openTime}–${s.closeTime} orasida buyurtma bera oladi`
        }
        checked={s.accepting}
        onChange={set}
      />
    </div>
  );
}

/** Hali to'ldirilmagan narsalar ro'yxati. Hammasi tayyor bo'lsa ko'rinmaydi. */
function SetupHints() {
  const s = useShop((st) => st.data!.settings);
  const sampleItems = useShop((st) => st.data!.products.filter((p) => p.isSample).length);
  const samples = useShop((st) => sampleItems || st.data!.banners.filter((b) => b.isSample).length);
  const { open, load, fail, notify } = useShop.getState();
  if (s.configured && s.cardNumber && !samples) return null;
  async function clear() {
    if (!(await confirmDialog(`Barcha namuna ${sampleItems ? `${brand.item}, ` : ''}aksiya va promokod oʻchirilsinmi? Oʻzingiz qoʻshgan va oʻzgartirganlaringiz qoladi.`))) return;
    try {
      await api.del('/admin/samples');
      await load();
      notify('Namunalar oʻchirildi');
    } catch (e) {
      fail(e);
    }
  }
  return (
    <section className="setup">
      <h2>Ishga tushirishdan oldin</h2>
      {!s.configured && (
        <button type="button" onClick={() => open({ name: 'admin-settings' })}>
          <span>
            <strong>Kafe maʼlumotlarini kiriting</strong>
            Hozir telefon, manzil va xaritadagi joy namuna
          </span>
          <ChevronRight size={20} />
        </button>
      )}
      {s.configured && !s.cardNumber && (
        <button type="button" onClick={() => open({ name: 'admin-settings' })}>
          <span>
            <strong>Karta raqamini kiriting</strong>
            Kiritilmaguncha mijozlar faqat naqd toʻlay oladi
          </span>
          <ChevronRight size={20} />
        </button>
      )}
      {samples > 0 && (
        <button type="button" onClick={clear}>
          <span>
            <strong>Namuna {sampleItems ? `${brand.item}larni` : 'aksiyalarni'} oʻchiring</strong>
            {sampleItems ? `Menyuda ${samples} ta namuna bor` : 'Promokod va aksiyalar misol uchun qoʻyilgan'}
          </span>
          <ChevronRight size={20} />
        </button>
      )}
    </section>
  );
}

type Group = 'new' | 'active' | 'done' | 'cancelled';

export function CafeOrders() {
  const [group, setGroup] = useState<Group>('new');
  const open = useShop((s) => s.open);
  const { data, error, reload } = useLoad<Order[]>(`/cafe/orders?group=${group}`, 10_000);
  const [older, setOlder] = useState<{ group: Group; list: Order[]; end: boolean }>({ group: 'new', list: [], end: false });
  const more = older.group === group ? older : { group, list: [], end: false };
  const all = [...(data ?? []), ...more.list];
  const paged = group === 'done' || group === 'cancelled';
  async function loadMore() {
    const next = await api.get<Order[]>(`/cafe/orders?group=${group}&before=${all[all.length - 1].id}`);
    setOlder({ group, list: [...more.list, ...next], end: next.length < 30 });
  }
  const titles: Record<Group, string> = { new: 'Yangi', active: 'Jarayonda', done: 'Yakunlangan', cancelled: 'Bekor' };
  return (
    <>
      <div className="chips flat">
        {(Object.keys(titles) as Group[]).map((g) => (
          <button key={g} type="button" aria-current={g === group} onClick={() => setGroup(g)}>
            {titles[g]}
          </button>
        ))}
      </div>
      {!data ? (
        error ? <LoadError text={error} retry={reload} /> : <Loading />
      ) : all.length === 0 ? (
        <Empty
          icon={<LayoutGrid size={34} />}
          title={group === 'new' ? 'Yangi buyurtma yoʻq' : 'Bu yerda hozircha boʻsh'}
          text={group === 'new' ? 'Yangi buyurtma tushishi bilan bot sizga xabar yuboradi.' : 'Buyurtmalar holati oʻzgarganda shu yerga tushadi.'}
        />
      ) : (
        <ul className="order-list">
          {all.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => open({ name: 'admin-order', id: o.id })}>
                <span className="row-between">
                  <strong>
                    №{o.id} · {o.customerName}
                  </strong>
                  <StatusPill order={o} />
                </span>
                <span className="order-names">{o.items.map((i) => `${itemName(i)} × ${i.qty}`).join(', ')}</span>
                <span className="row-between">
                  <span className="muted">
                    {group === 'new' || group === 'active' ? clock(o.createdAt) : dateTime(o.createdAt)},{' '}
                    {o.type === 'delivery' ? 'yetkazish' : 'olib ketish'},{' '}
                    {o.paymentMethod === 'cash' ? 'naqd' : { unpaid: 'karta: chek yoʻq', receipt: 'karta: chekni tekshiring', paid: 'karta: toʻlangan', rejected: 'karta: chek rad etilgan' }[o.paymentStatus]}
                  </span>
                  <strong>{money(o.total)}</strong>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {paged && data && data.length === 30 && !more.end && (
        <Button kind="soft" onClick={loadMore}>
          Yana koʻrsatish
        </Button>
      )}
    </>
  );
}

/** Bosilishi bilan o'zgaradi, server rad etsa joyiga qaytadi. */
export function AvailableToggle({ product: p, onChange }: { product: Product; onChange?: (available: boolean) => void }) {
  const [shown, setShown] = useState<boolean | null>(null);
  const available = shown ?? p.available;
  async function set(next: boolean) {
    const { load, fail } = useShop.getState();
    setShown(next);
    try {
      await api.patch(`/cafe/products/${p.id}/available`, { available: next });
      onChange?.(next);
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setShown(null);
    }
  }
  return (
    <label className="toggle bare">
      <input
        type="checkbox"
        role="switch"
        checked={available}
        disabled={shown !== null}
        aria-label={`${p.name}: sotuvda bor`}
        onChange={(e) => set(e.target.checked)}
      />
      <i aria-hidden="true" />
      <small>{available ? 'Bor' : 'Tugagan'}</small>
    </label>
  );
}

function AdminProducts() {
  const { open } = useShop.getState();
  const version = useShop((s) => s.data); // mahsulot saqlangach ro'yxat yangilansin
  const { data, setData, error, reload } = useLoad<Catalog>('/admin/catalog');
  const [seen, setSeen] = useState(version);
  const [q, setQ] = useState('');
  if (version !== seen) {
    setSeen(version);
    void reload();
  }
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const list = data.products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const apply = (p: Product, available: boolean) =>
    setData((d) => d && { ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, available } : x)) });
  const groups = [
    ...data.categories.map((c) => ({ key: c.id, name: c.active ? c.name : `${c.name} (yashirin)`, items: list.filter((p) => p.categoryId === c.id) })),
    { key: 0, name: 'Boʻlimsiz (mijozga koʻrinmaydi)', items: list.filter((p) => p.categoryId === null) },
  ].filter((g) => g.items.length);
  return (
    <>
      <div className="stack-row">
        <Button icon={<Plus size={20} />} onClick={() => open({ name: 'admin-product', id: null })}>
          {brand.Item} qoʻshish
        </Button>
        <Button kind="soft" onClick={() => open({ name: 'admin-categories' })}>
          Boʻlimlar
        </Button>
      </div>
      {data.products.length > 8 && (
        <div className="search">
          <Search size={19} aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomi boʻyicha qidirish" aria-label="Nomi boʻyicha qidirish" />
        </div>
      )}
      {!groups.length && (
        <Empty icon={<CakeSlice size={34} />} title={q ? 'Topilmadi' : 'Menyu boʻsh'} text={q ? 'Boshqa nom bilan qidirib koʻring.' : `Birinchi ${brand.item}ni rasmi va narxi bilan qoʻshing.`} />
      )}
      {groups.map((g) => (
        <section key={g.key} className="admin-group">
          <h2>{g.name}</h2>
          <ul className="admin-products">
            {g.items.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => open({ name: 'admin-product', id: p.id })}>
                  <span className="thumb">
                    <Photo src={p.image} />
                  </span>
                  <span>
                    <strong>{p.name}</strong>
                    <span className="muted">
                      {money(p.price)}
                      {priceVaries(p) && 'dan'}
                      {p.options.length > 0 && ` · ${p.options.length} xil`}
                      {p.isSample && ' · namuna'}
                    </span>
                  </span>
                </button>
                <AvailableToggle product={p} onChange={(v) => apply(p, v)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function AdminStats() {
  const { data: s, error, reload } = useLoad<Stats>('/admin/stats', 60_000);
  if (!s) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const diff = s.yesterday.revenue ? Math.round((s.today.revenue / s.yesterday.revenue - 1) * 100) : null;
  return (
    <>
      <div className="tiles">
        <div className="tile wide">
          <span>Bugungi savdo</span>
          <b>{money(s.today.revenue)}</b>
          <small>
            {s.today.orders} ta buyurtma
            {diff !== null && `, kechagidan ${diff >= 0 ? `${diff}% koʻp` : `${-diff}% kam`}`}
          </small>
        </div>
        <div className="tile">
          <span>30 kunlik savdo</span>
          <b>{money(s.month.revenue)}</b>
          <small>{s.month.orders} ta buyurtma</small>
        </div>
        <div className="tile">
          <span>Oʻrtacha buyurtma</span>
          <b>{money(s.month.average)}</b>
          <small>{s.customers} ta mijoz jami</small>
        </div>
      </div>
      <SalesChart days={s.days} />
      {s.top.length > 0 && (
        <section className="panel top-list">
          <h2>Koʻp sotilgan, 30 kun</h2>
          <ol>
            {s.top.map((t) => (
              <li key={t.name}>
                <span>{t.name}</span>
                <span className="meter" aria-hidden="true">
                  <i style={{ width: `${(t.qty / s.top[0].qty) * 100}%` }} />
                </span>
                <b>{t.qty} ta</b>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="muted small">Bekor qilingan buyurtmalar hisobga olinmagan.</p>
    </>
  );
}

function More() {
  const open = useShop((s) => s.open);
  const items: { page: Page; icon: ReactNode; title: string; text: string }[] = [
    { page: { name: 'admin-settings' }, icon: <Settings2 size={22} />, title: 'Kafe maʼlumotlari', text: 'Telefon, manzil, ish vaqti, yetkazish narxi, karta' },
    { page: { name: 'admin-categories' }, icon: <LayoutGrid size={22} />, title: 'Boʻlimlar', text: brand.example.categories },
    { page: { name: 'admin-banners' }, icon: <Images size={22} />, title: 'Aksiyalar', text: 'Bosh sahifadagi eʼlonlar' },
    { page: { name: 'admin-promos' }, icon: <TicketPercent size={22} />, title: 'Promokodlar', text: 'Chegirma kodlari' },
    { page: { name: 'admin-reviews' }, icon: <MessageSquareText size={22} />, title: 'Baho va sharhlar', text: 'Mijozlar fikri' },
    { page: { name: 'admin-team' }, icon: <Users size={22} />, title: 'Xodimlar', text: 'Adminlar, kafe xodimlari, kuryerlar va kirish kodlari' },
  ];
  return (
    <ul className="more-list">
      {items.map((i) => (
        <li key={i.title}>
          <button type="button" onClick={() => open(i.page)}>
            {i.icon}
            <span>
              <strong>{i.title}</strong>
              <span className="muted">{i.text}</span>
            </span>
            <ChevronRight size={20} />
          </button>
        </li>
      ))}
    </ul>
  );
}
