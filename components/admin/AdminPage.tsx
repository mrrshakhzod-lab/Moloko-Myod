'use client';

import { brand } from '@brand/brand';
import { ArrowDown, ArrowUp, Copy, KeyRound, MapPin, MessageCircle, Pencil, Phone, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { dateTime, dayMonth, km, money, prettyCard, prettyPhone } from '@/lib/shared/format';
import { actionLabel, deliveryFee, nextStatus } from '@/lib/shared/pricing';
import type { Banner, Category, Order, OrderStatus, Product, Promo, Review, Role, Settings, Team as TeamData } from '@/lib/shared/types';
import { api, message } from '@/lib/client/api';
import { photoUrl } from '@/lib/client/photo';
import { useShop, type Page } from '@/lib/client/store';
import { confirmDialog, haptic, openExternal, tg } from '@/lib/client/tg';
import { MapPicker, MapPreview } from '../MapView';
import { OrderSummary, Timeline } from '../Orders';
import { ReviewItem } from '../ProductPage';
import {
  ActionBar, Button, Empty, Field, ImageField, Loading, LoadError, NumberField, Segmented, Sheet, TextArea, Toggle, useLoad,
} from '../ui';
import type { Catalog } from './AdminTab';
import { LeaveButton } from './LeaveButton';

export function AdminPage({ page }: { page: Page }) {
  switch (page.name) {
    case 'admin-login':
      return <AdminLogin />;
    case 'admin-order':
      return <AdminOrder id={page.id} />;
    case 'admin-product':
      return <ProductForm id={page.id} />;
    case 'admin-categories':
      return <Categories />;
    case 'admin-banners':
      return <Banners />;
    case 'admin-promos':
      return <Promos />;
    case 'admin-reviews':
      return <Reviews />;
    case 'admin-settings':
      return <SettingsForm />;
    case 'admin-team':
      return <Team />;
    default:
      return null;
  }
}

/** Amalni bajaradi: band holati, xato xabari va muvaffaqiyat xabari bitta joyda. */
function useAction() {
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, done?: string): Promise<boolean> {
    const { fail, notify } = useShop.getState();
    setBusy(true);
    try {
      await fn();
      haptic.ok();
      if (done) notify(done);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}

const refreshShop = () => useShop.getState().load();

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {children}
    </div>
  );
}

/* ---------- Buyurtma ---------- */

function Receipt({ id }: { id: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made: string | undefined;
    let gone = false;
    api.blob(`/cafe/orders/${id}/receipt`).then(
      (b) => {
        if (gone) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      },
      () => setFailed(true),
    );
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  if (failed) return <p className="muted">Chek rasmini ochib boʻlmadi.</p>;
  return url ? <img className="receipt" src={url} alt="Toʻlov cheki" /> : <div className="skeleton" />;
}

function AdminOrder({ id }: { id: number }) {
  const { data: o, setData, error, reload } = useLoad<Order>(`/cafe/orders/${id}`, 15_000);
  const { busy, run } = useAction();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  if (!o) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const next = nextStatus(o.status, o.type);
  const move = (to: OrderStatus, why = '') =>
    run(async () => setData(await api.post<Order>(`/cafe/orders/${id}/status`, { from: o.status, to, reason: why }))).then(
      (ok) => {
        if (!ok) void reload();
        return ok;
      },
    );
  const pay = (to: 'paid' | 'rejected') =>
    run(async () => setData(await api.post<Order>(`/cafe/orders/${id}/payment/${to}`)), to === 'paid' ? 'Toʻlov tasdiqlandi' : 'Mijozga xabar berildi');
  return (
    <>
      <Head title={`Buyurtma №${o.id}`}>
        <span className="muted">{dateTime(o.createdAt)}</span>
      </Head>
      <Timeline order={o} />
      <section className="panel person">
        <p>
          <strong>{o.customerName}</strong>
          <span className="muted">{prettyPhone(o.phone)}</span>
        </p>
        <a className="icon-btn" href={`tel:${o.phone}`} aria-label="Qoʻngʻiroq qilish">
          <Phone size={20} />
        </a>
        {o.username && (
          <button
            type="button"
            className="icon-btn"
            aria-label="Telegramda yozish"
            onClick={() => (tg() ? tg()!.openTelegramLink(`https://t.me/${o.username}`) : openExternal(`https://t.me/${o.username}`))}
          >
            <MessageCircle size={20} />
          </button>
        )}
      </section>
      {o.type === 'delivery' ? (
        <section className="panel person">
          <p>
            <strong>{o.address}</strong>
            <span className="muted">{[o.details, `≈ ${km(o.distanceKm ?? 0)}`].filter(Boolean).join(', ')}</span>
            {o.courierName && <span>Kuryer: {o.courierName}</span>}
          </p>
          <button
            type="button"
            className="icon-btn"
            aria-label="Xaritada ochish"
            onClick={() => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`)}
          >
            <MapPin size={20} />
          </button>
        </section>
      ) : (
        <section className="panel">
          <strong>Oʻzi olib ketadi</strong>
        </section>
      )}
      {o.comment && (
        <section className="panel">
          <span className="muted">Izoh</span>
          <p>{o.comment}</p>
        </section>
      )}
      <section className="panel">
        <strong>{o.paymentMethod === 'cash' ? 'Naqd pul' : 'Kartaga oʻtkazma'}</strong>
        <p className="muted">
          {o.paymentMethod === 'cash'
            ? o.changeFrom
              ? `${money(o.changeFrom)}dan qaytim: ${money(o.changeFrom - o.total)}`
              : 'Qaytim soʻralmagan'
            : { unpaid: 'Mijoz hali chek yubormagan', receipt: 'Chekni tekshiring', paid: 'Toʻlov tasdiqlangan', rejected: 'Chek rad etilgan, yangisi kutilmoqda' }[o.paymentStatus]}
        </p>
        {o.hasReceipt && <Receipt key={o.paymentStatus} id={o.id} />}
        {o.paymentMethod === 'card' && o.status !== 'cancelled' && o.paymentStatus !== 'paid' && (
          <div className="stack-row">
            <Button small busy={busy} onClick={() => pay('paid')}>
              Pul tushdi
            </Button>
            {o.paymentStatus === 'receipt' && (
              <Button small kind="danger" busy={busy} onClick={() => pay('rejected')}>
                Chek notoʻgʻri
              </Button>
            )}
          </div>
        )}
      </section>
      <OrderSummary order={o} />
      {next && (
        <ActionBar>
          <Button kind="danger" onClick={() => setRejecting(true)} disabled={busy}>
            {o.status === 'new' ? 'Rad etish' : 'Bekor qilish'}
          </Button>
          <Button busy={busy} onClick={() => move(next)}>
            {actionLabel(next, o.type)}
          </Button>
        </ActionBar>
      )}
      {rejecting && (
        <Sheet title="Buyurtmani bekor qilish" onClose={() => setRejecting(false)}>
          <Field
            label="Sababi (mijozga koʻrinadi)"
            placeholder={`Masalan: ${brand.example.soldOut}`}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button kind="danger" busy={busy} onClick={async () => (await move('cancelled', reason)) && setRejecting(false)}>
            Buyurtmani bekor qilish
          </Button>
        </Sheet>
      )}
    </>
  );
}

/* ---------- Mahsulot ---------- */

function ProductForm({ id }: { id: number | null }) {
  const { data, error, reload } = useLoad<Catalog>('/admin/catalog');
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const product = id === null ? null : data.products.find((p) => p.id === id);
  if (product === undefined) return <p className="page-note">Bu {brand.item} oʻchirilgan.</p>;
  if (!data.categories.length) return <NoCategories />;
  return <ProductEditor product={product} categories={data.categories} />;
}

type OptionDraft = { name: string; price: number | null };

/** Bir mahsulotning turlari: muzqaymoq taʼmi, pitsa oʻlchami. Mijoz bittasini tanlaydi. */
function OptionsField({ options, firstPrice, onChange }: { options: OptionDraft[]; firstPrice: number | null; onChange: (o: OptionDraft[]) => void }) {
  // Maydonlar o'z matnini ichida saqlaydi: qator o'chsa, qolganlari o'z o'rnida qolishi uchun har biriga raqam.
  const [ids, setIds] = useState(() => options.map((_, i) => i));
  const edit = (i: number, patch: Partial<OptionDraft>) => onChange(options.map((o, n) => (n === i ? { ...o, ...patch } : o)));
  return (
    <div className="field option-rows">
      <span className="field-label">Turlari (boʻlsa)</span>
      <p className="field-hint">Taʼmi yoki oʻlchami, masalan: {brand.example.option}. Mijoz bittasini tanlaydi.</p>
      {options.map((o, i) => (
        <div key={ids[i]} className="option-row">
          <Field label={`${i + 1}-tur`} placeholder="Nomi" value={o.name} maxLength={30} onChange={(e) => edit(i, { name: e.target.value })} />
          <NumberField label="Narxi" value={o.price} onChange={(price) => edit(i, { price })} />
          <button
            type="button"
            className="icon-btn"
            aria-label={`${o.name || `${i + 1}-tur`}: olib tashlash`}
            onClick={() => {
              setIds(ids.filter((_, n) => n !== i));
              onChange(options.filter((_, n) => n !== i));
            }}
          >
            <X size={18} />
          </button>
        </div>
      ))}
      {options.length < 12 && (
        <Button
          kind="soft"
          small
          icon={<Plus size={16} />}
          onClick={() => {
            setIds([...ids, Math.max(-1, ...ids) + 1]);
            onChange([...options, { name: '', price: options.at(-1)?.price ?? firstPrice }]);
          }}
        >
          Tur qoʻshish
        </Button>
      )}
    </div>
  );
}

function NoCategories() {
  const { replace } = useShop.getState();
  return (
    <Empty
      icon={<Plus size={34} />}
      title="Avval boʻlim yarating"
      text={`Masalan: ${brand.example.category}. ${brand.Item}lar boʻlimlar ichida turadi.`}
      action={<Button onClick={() => replace([{ name: 'admin-categories' }])}>Boʻlim yaratish</Button>}
    />
  );
}

function ProductEditor({ product, categories }: { product: Product | null; categories: Category[] }) {
  const back = useShop((s) => s.back);
  const { busy, run } = useAction();
  const [f, setF] = useState({
    categoryId: product?.categoryId ?? categories[0].id,
    name: product?.name ?? '',
    description: product?.description ?? '',
    price: (product?.price ?? null) as number | null,
    oldPrice: product?.oldPrice ?? null,
    unit: product?.unit ?? '',
    image: product?.image ?? null,
    available: product?.available ?? true,
    popular: product?.popular ?? false,
    options: (product?.options ?? []) as { name: string; price: number | null }[],
  });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  async function save() {
    const options = f.options.map((o) => ({ ...o, price: o.price ?? 0 }));
    const data = { ...f, options, price: options.length ? options[0].price : (f.price ?? 0), oldPrice: options.length ? null : f.oldPrice };
    const ok = await run(async () => {
      await (product ? api.put(`/admin/products/${product.id}`, data) : api.post('/admin/products', data));
      await refreshShop();
    }, 'Saqlandi');
    if (ok) back();
  }
  async function remove() {
    if (!(await confirmDialog(`«${product!.name}» oʻchirilsinmi?`))) return;
    const ok = await run(async () => {
      await api.del(`/admin/products/${product!.id}`);
      await refreshShop();
    }, 'Oʻchirildi');
    if (ok) back();
  }
  return (
    <>
      <Head title={product ? `${brand.Item}ni tahrirlash` : `Yangi ${brand.item}`} />
      <section className="block">
        <ImageField label="Rasm" value={f.image} onChange={(image) => set({ image })} />
        <Field label="Nomi" placeholder={brand.example.product} value={f.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
        <div className="field">
          <label htmlFor="category">Boʻlim</label>
          <select id="category" value={f.categoryId} onChange={(e) => set({ categoryId: Number(e.target.value) })}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="two">
          {!f.options.length && (
            <NumberField label="Narxi" value={f.price} placeholder={brand.example.price} onChange={(price) => set({ price })} />
          )}
          <Field label="Ogʻirligi yoki soni" placeholder={brand.example.unit} value={f.unit} maxLength={20} onChange={(e) => set({ unit: e.target.value })} />
        </div>
        <OptionsField
          options={f.options}
          onChange={(options) => set({ options, ...(!options.length && f.options.length && { price: f.options[0].price }) })}
          firstPrice={f.price}
        />
        {!f.options.length && <NumberField
          label="Eski narxi (chegirma boʻlsa)"
          value={f.oldPrice}
          placeholder="Boʻsh qoldiring"
          hint={
            f.oldPrice && f.price && f.oldPrice > f.price
              ? `Mijozga −${Math.round((1 - f.price / f.oldPrice) * 100)}% belgisi koʻrinadi`
              : 'Yangi narxdan katta boʻlishi kerak'
          }
          onChange={(oldPrice) => set({ oldPrice })}
        />}
        <TextArea label="Tavsifi" placeholder="Tarkibi, taʼmi, kimlarga yoqadi" value={f.description} maxLength={600} onChange={(e) => set({ description: e.target.value })} />
        <Toggle label="Sotuvda bor" checked={f.available} onChange={(available) => set({ available })} />
        <Toggle label="«Ommabop» boʻlimida koʻrsatish" checked={f.popular} onChange={(popular) => set({ popular })} />
        {product && (
          <Button kind="danger" icon={<Trash2 size={18} />} onClick={remove} disabled={busy}>
            {brand.Item}ni oʻchirish
          </Button>
        )}
      </section>
      <ActionBar>
        <Button onClick={save} busy={busy} disabled={!f.name.trim() || (f.options.length ? f.options.some((o) => !o.name.trim() || !o.price) : !f.price)}>
          Saqlash
        </Button>
      </ActionBar>
    </>
  );
}

/* ---------- Bo'limlar ---------- */

function Categories() {
  const { data, setData, error, reload } = useLoad<Catalog>('/admin/catalog');
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<{ id: number | null; name: string; active: boolean } | null>(null);
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const list = data.categories;
  const after = async () => {
    await reload();
    await refreshShop();
  };
  async function move(i: number, by: number) {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setData({ ...data!, categories: next });
    await run(async () => {
      await api.post('/admin/categories/order', { ids: next.map((c) => c.id) });
      await refreshShop();
    });
  }
  async function save() {
    const body = { name: edit!.name, active: edit!.active };
    const ok = await run(async () => {
      await (edit!.id ? api.put(`/admin/categories/${edit!.id}`, body) : api.post('/admin/categories', body));
      await after();
    }, 'Saqlandi');
    if (ok) setEdit(null);
  }
  async function remove() {
    if (!(await confirmDialog(`«${edit!.name}» boʻlimi oʻchirilsinmi?`))) return;
    const ok = await run(async () => {
      await api.del(`/admin/categories/${edit!.id}`);
      await after();
    }, 'Oʻchirildi');
    if (ok) setEdit(null);
  }
  return (
    <>
      <Head title="Boʻlimlar" />
      <ul className="rows">
        {list.map((c, i) => (
          <li key={c.id}>
            <span>
              <strong>{c.name}</strong>
              <span className="muted">
                {data.products.filter((p) => p.categoryId === c.id).length} ta {brand.item}{!c.active && ', yashirin'}
              </span>
            </span>
            <button type="button" className="icon-btn" disabled={i === 0 || busy} onClick={() => move(i, -1)} aria-label={`${c.name}: yuqoriga`}>
              <ArrowUp size={18} />
            </button>
            <button type="button" className="icon-btn" disabled={i === list.length - 1 || busy} onClick={() => move(i, 1)} aria-label={`${c.name}: pastga`}>
              <ArrowDown size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={() => setEdit({ id: c.id, name: c.name, active: c.active })} aria-label={`${c.name}: tahrirlash`}>
              <Pencil size={18} />
            </button>
          </li>
        ))}
      </ul>
      <ActionBar>
        <Button icon={<Plus size={20} />} onClick={() => setEdit({ id: null, name: '', active: true })}>
          Boʻlim qoʻshish
        </Button>
      </ActionBar>
      {edit && (
        <Sheet title={edit.id ? 'Boʻlimni tahrirlash' : 'Yangi boʻlim'} onClose={() => setEdit(null)}>
          <Field label="Nomi" placeholder={brand.example.category} value={edit.name} maxLength={40} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <Toggle label="Mijozlarga koʻrinsin" checked={edit.active} onChange={(active) => setEdit({ ...edit, active })} />
          <Button onClick={save} busy={busy} disabled={!edit.name.trim()}>
            Saqlash
          </Button>
          {edit.id && (
            <Button kind="danger" onClick={remove} disabled={busy}>
              Boʻlimni oʻchirish
            </Button>
          )}
        </Sheet>
      )}
    </>
  );
}

/* ---------- Aksiyalar ---------- */

type BannerDraft = Omit<Banner, 'id' | 'isSample'> & { id: number | null };

function Banners() {
  const { data, error, reload } = useLoad<Catalog>('/admin/catalog');
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<BannerDraft | null>(null);
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const after = async () => {
    await reload();
    await refreshShop();
  };
  async function save() {
    const { id, ...body } = edit!;
    const ok = await run(async () => {
      await (id ? api.put(`/admin/banners/${id}`, body) : api.post('/admin/banners', body));
      await after();
    }, 'Saqlandi');
    if (ok) setEdit(null);
  }
  async function remove() {
    if (!(await confirmDialog('Aksiya oʻchirilsinmi?'))) return;
    const ok = await run(async () => {
      await api.del(`/admin/banners/${edit!.id}`);
      await after();
    }, 'Oʻchirildi');
    if (ok) setEdit(null);
  }
  return (
    <>
      <Head title="Aksiyalar" />
      <p className="muted">Bosh sahifaning tepasida koʻrinadigan eʼlonlar.</p>
      <ul className="rows">
        {data.banners.map((b) => (
          <li key={b.id}>
            {b.image && (
              <span className="thumb">
                <img src={photoUrl(b.image)} alt="" />
              </span>
            )}
            <span>
              <strong>{b.title}</strong>
              <span className="muted">{b.active ? b.text : 'Yashirin'}</span>
            </span>
            <button type="button" className="icon-btn" onClick={() => setEdit(b)} aria-label={`${b.title}: tahrirlash`}>
              <Pencil size={18} />
            </button>
          </li>
        ))}
      </ul>
      <ActionBar>
        <Button icon={<Plus size={20} />} onClick={() => setEdit({ id: null, title: '', text: '', image: null, promoCode: null, active: true })}>
          Aksiya qoʻshish
        </Button>
      </ActionBar>
      {edit && (
        <Sheet title={edit.id ? 'Aksiyani tahrirlash' : 'Yangi aksiya'} onClose={() => setEdit(null)}>
          <Field label="Sarlavha" placeholder="Dam olish kunlari −15%" value={edit.title} maxLength={60} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          <Field label="Izoh" placeholder={brand.example.banner} value={edit.text} maxLength={120} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
          <div className="field">
            <label htmlFor="banner-promo">Promokod tugmasi</label>
            <select id="banner-promo" value={edit.promoCode ?? ''} onChange={(e) => setEdit({ ...edit, promoCode: e.target.value || null })}>
              <option value="">Yoʻq</option>
              {data.promos.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.code}
                </option>
              ))}
            </select>
          </div>
          <ImageField label="Rasm" value={edit.image} onChange={(image) => setEdit((x) => x && { ...x, image })} />
          <Toggle label="Mijozlarga koʻrinsin" checked={edit.active} onChange={(active) => setEdit({ ...edit, active })} />
          <Button onClick={save} busy={busy} disabled={!edit.title.trim()}>
            Saqlash
          </Button>
          {edit.id && (
            <Button kind="danger" onClick={remove} disabled={busy}>
              Aksiyani oʻchirish
            </Button>
          )}
        </Sheet>
      )}
    </>
  );
}

/* ---------- Promokodlar ---------- */

interface PromoDraft {
  id: number | null;
  code: string;
  kind: 'percent' | 'fixed';
  value: number | null;
  minTotal: number | null;
  maxUses: number | null;
  oncePerUser: boolean;
  until: string; // YYYY-MM-DD, shu kun oxirigacha
  active: boolean;
}

const tashkentDay = (iso: string) => new Date(new Date(iso).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

function Promos() {
  const { data, error, reload } = useLoad<Catalog>('/admin/catalog');
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<PromoDraft | null>(null);
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const describe = (p: Promo) =>
    [
      p.kind === 'percent' ? `−${p.value}%` : `−${money(p.value)}`,
      p.minTotal ? `${money(p.minTotal)}dan` : '',
      `${p.usedCount}${p.maxUses ? `/${p.maxUses}` : ''} marta ishlatilgan`,
      p.expiresAt ? `${dayMonth(tashkentDay(p.expiresAt))} gacha` : '',
      p.active ? '' : 'oʻchiq',
    ]
      .filter(Boolean)
      .join(', ');
  async function save() {
    const { id, until, ...rest } = edit!;
    const body = {
      ...rest,
      value: rest.value ?? 0,
      minTotal: rest.minTotal ?? 0,
      maxUses: rest.maxUses || null,
      expiresAt: until ? new Date(`${until}T23:59:59+05:00`).toISOString() : null,
    };
    const ok = await run(async () => {
      await (id ? api.put(`/admin/promos/${id}`, body) : api.post('/admin/promos', body));
      await reload();
    }, 'Saqlandi');
    if (ok) setEdit(null);
  }
  async function remove() {
    if (!(await confirmDialog(`«${edit!.code}» promokodi oʻchirilsinmi?`))) return;
    const ok = await run(async () => {
      await api.del(`/admin/promos/${edit!.id}`);
      await reload();
    }, 'Oʻchirildi');
    if (ok) setEdit(null);
  }
  return (
    <>
      <Head title="Promokodlar" />
      {!data.promos.length && <Empty icon={<Plus size={34} />} title="Promokod yoʻq" text="Mijozlarga chegirma berish uchun birinchi kodni yarating." />}
      <ul className="rows">
        {data.promos.map((p) => (
          <li key={p.id}>
            <span>
              <strong>{p.code}</strong>
              <span className="muted">{describe(p)}</span>
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`${p.code}: tahrirlash`}
              onClick={() => setEdit({ ...p, minTotal: p.minTotal || null, until: p.expiresAt ? tashkentDay(p.expiresAt) : '' })}
            >
              <Pencil size={18} />
            </button>
          </li>
        ))}
      </ul>
      <ActionBar>
        <Button
          icon={<Plus size={20} />}
          onClick={() => setEdit({ id: null, code: '', kind: 'percent', value: null, minTotal: null, maxUses: null, oncePerUser: true, until: '', active: true })}
        >
          Promokod qoʻshish
        </Button>
      </ActionBar>
      {edit && (
        <Sheet title={edit.id ? 'Promokodni tahrirlash' : 'Yangi promokod'} onClose={() => setEdit(null)}>
          <Field label="Kod" placeholder="BAYRAM20" value={edit.code} maxLength={30} autoCapitalize="characters" onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} />
          <Segmented
            label="Chegirma turi"
            value={edit.kind}
            onChange={(kind) => setEdit({ ...edit, kind })}
            options={[
              { value: 'percent', label: 'Foiz' },
              { value: 'fixed', label: 'Soʻm' },
            ]}
          />
          <NumberField label="Chegirma" suffix={edit.kind === 'percent' ? '%' : 'soʻm'} value={edit.value} onChange={(value) => setEdit((x) => x && { ...x, value })} />
          <NumberField label="Eng kam buyurtma" value={edit.minTotal} placeholder="Cheklov yoʻq" onChange={(minTotal) => setEdit((x) => x && { ...x, minTotal })} />
          <NumberField label="Necha marta ishlatish mumkin" suffix="marta" value={edit.maxUses} placeholder="Cheklov yoʻq" onChange={(maxUses) => setEdit((x) => x && { ...x, maxUses })} />
          <Field label="Oxirgi kuni" type="date" value={edit.until} hint="Boʻsh qolsa, muddatsiz" onChange={(e) => setEdit({ ...edit, until: e.target.value })} />
          <Toggle label="Har mijozga bir marta" checked={edit.oncePerUser} onChange={(oncePerUser) => setEdit({ ...edit, oncePerUser })} />
          <Toggle label="Yoqilgan" checked={edit.active} onChange={(active) => setEdit({ ...edit, active })} />
          <Button onClick={save} busy={busy} disabled={!edit.code || !edit.value}>
            Saqlash
          </Button>
          {edit.id && (
            <Button kind="danger" onClick={remove} disabled={busy}>
              Promokodni oʻchirish
            </Button>
          )}
        </Sheet>
      )}
    </>
  );
}

/* ---------- Sharhlar ---------- */

function Reviews() {
  const { data, error, reload } = useLoad<Review[]>('/admin/reviews');
  const { run } = useAction();
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  return (
    <>
      <Head title="Baho va sharhlar" />
      {!data.length && <Empty icon={<MessageCircle size={34} />} title="Hali sharh yoʻq" text="Mijozlar buyurtmani olgach baho qoldira oladi." />}
      {data.map((r) => (
        <ReviewItem
          key={r.id}
          review={r}
          onDelete={async () => {
            if (!(await confirmDialog('Sharh oʻchirilsinmi?'))) return;
            await run(async () => {
              await api.del(`/admin/reviews/${r.id}`);
              await reload();
              await refreshShop();
            }, 'Oʻchirildi');
          }}
        />
      ))}
    </>
  );
}

/* ---------- Xodimlar va kodlar ---------- */

export function AdminLogin() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function enter() {
    setBusy(true);
    setError('');
    try {
      await api.post('/login', { code });
      await refreshShop();
      haptic.ok();
      useShop.getState().setTab('admin');
      useShop.getState().notify('Xush kelibsiz!');
    } catch (e) {
      haptic.error();
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <form
      className="login"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && !busy) void enter();
      }}
    >
      <div className="empty-icon">
        <KeyRound size={34} />
      </div>
      <h1>Xodimlar uchun kirish</h1>
      <p className="muted">Kodni bir marta kiritasiz, keyin ish oynangiz shu Telegram akkauntda ochiq turadi.</p>
      <Field
        label="Kirish kodi"
        value={code}
        error={error}
        autoFocus
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={100}
        onChange={(e) => {
          setCode(e.target.value);
          setError('');
        }}
      />
      <Button onClick={enter} busy={busy} disabled={!code.trim()}>
        Kirish
      </Button>
    </form>
  );
}

const TEAM: { role: Role; title: string; text: string; one: string; command: string; others: string }[] = [
  {
    role: 'admin', title: 'Adminlar', one: 'Admin', command: '/admin', others: 'Boshqa adminlarni chiqarish',
    text: 'Hammasini koʻradi va oʻzgartiradi: savdo, narxlar, sozlamalar, kodlar.',
  },
  {
    role: 'staff', title: 'Kafe xodimlari', one: 'Xodim', command: '/xodim', others: 'Hozirgi xodimlarni chiqarish',
    text: `Buyurtmalarni qabul qiladi va ${brand.item} tugaganini belgilaydi. Savdo va sozlamalarni koʻrmaydi.`,
  },
  {
    role: 'courier', title: 'Kuryerlar', one: 'Kuryer', command: '/kuryer', others: 'Hozirgi kuryerlarni chiqarish',
    text: 'Faqat yetkaziladigan buyurtmalarni koʻradi va yetkazganini belgilaydi.',
  },
];

/** Tayyor kod taklif qilinadi: o'ylab topilgan kodlar odatda oson topiladi. O va 0, I va 1 kabi o'xshashlar yo'q. */
function suggestCode(role: Role): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const random = [...crypto.getRandomValues(new Uint32Array(8))].map((n) => letters[n % letters.length]).join('');
  return `${{ admin: 'ADMIN', staff: 'XODIM', courier: 'KURYER' }[role]}-${random.slice(0, 4)}-${random.slice(4)}`;
}

function Team() {
  const { data, error, reload } = useLoad<TeamData>('/admin/team');
  const me = useShop((s) => s.data!.me!.id);
  const bot = useShop((s) => s.data!.botUsername);
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<{ role: Role; code: string; removeOthers: boolean; saved: boolean } | null>(null);
  if (!data) return error ? <LoadError text={error} retry={reload} /> : <Loading />;
  const team = TEAM.find((t) => t.role === edit?.role);
  const invite = edit && team ? `1. @${bot} botini oching va Start ni bosing\n2. ${team.command} deb yozing\n3. Kodni kiriting: ${edit.code.trim()}` : '';

  async function saveCode() {
    if (!edit) return;
    const { role, code, removeOthers } = edit;
    const ok = await run(async () => {
      await api.put('/admin/code', { role, code, removeOthers });
      await reload();
    });
    if (ok) setEdit({ ...edit, saved: true });
  }
  async function remove(p: TeamData['people'][number]) {
    const warn = `${p.firstName || 'Bu odam'} chiqarib yuborilsinmi? U kodni bilsa, qayta kira oladi, shuning uchun keyin kodni ham oʻzgartiring.`;
    if (!(await confirmDialog(warn))) return;
    await run(async () => {
      await api.del(`/admin/team/${p.id}`);
      await reload();
    });
  }
  return (
    <>
      <Head title="Xodimlar" />
      {TEAM.map((t) => {
        const people = data.people.filter((p) => p.role === t.role);
        const hasCode = data.codes.includes(t.role);
        return (
          <section key={t.role} className="team" aria-label={t.title}>
            <h2>{t.title}</h2>
            <p className="muted">{t.text}</p>
            <ul className="rows">
              {people.map((p) => (
                <li key={p.id}>
                  <span>
                    <strong>
                      {p.firstName || 'Ismsiz'}
                      {p.id === me && ' (siz)'}
                    </strong>
                    {p.username && <span className="muted">@{p.username}</span>}
                  </span>
                  {p.id !== me && (
                    <button type="button" className="icon-btn" aria-label={`${p.firstName}: chiqarib yuborish`} disabled={busy} onClick={() => remove(p)}>
                      <Trash2 size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <Button
              kind={hasCode ? 'soft' : 'primary'}
              icon={<KeyRound size={18} />}
              onClick={() => setEdit({ role: t.role, code: suggestCode(t.role), removeOthers: false, saved: false })}
            >
              {hasCode ? `${t.one} kodini oʻzgartirish` : `${t.one} kodini yaratish`}
            </Button>
          </section>
        );
      })}
      <LeaveButton />
      {edit && team && !edit.saved && (
        <Sheet title={`${team.one} kodi`} onClose={() => setEdit(null)}>
          <Field
            label="Yangi kod"
            hint="Tayyor kodni qoldiring yoki oʻzingiznikini yozing: kamida 8 ta belgi, harf va raqam aralash."
            value={edit.code}
            maxLength={64}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => setEdit({ ...edit, code: e.target.value })}
          />
          {data.people.some((p) => p.role === edit.role && p.id !== me) && (
            <Toggle
              label={team.others}
              hint={edit.role === 'admin' ? 'Botni yangi egasiga topshirganda yoqing' : 'Ular faqat yangi kod bilan qayta kiradi'}
              checked={edit.removeOthers}
              onChange={(removeOthers) => setEdit({ ...edit, removeOthers })}
            />
          )}
          <Button onClick={saveCode} busy={busy} disabled={edit.code.replace(/[\s-]/g, '').length < 8}>
            Saqlash
          </Button>
        </Sheet>
      )}
      {edit && team && edit.saved && (
        <Sheet title="Kod saqlandi" onClose={() => setEdit(null)}>
          <p className="big-code">{edit.code.trim().toUpperCase()}</p>
          <p className="muted">Hozir yozib oling: keyin kod hech qayerda koʻrsatilmaydi. Uni faqat ishongan odamingizga bering.</p>
          <p className="invite">{invite}</p>
          <Button
            icon={<Copy size={18} />}
            onClick={() =>
              navigator.clipboard.writeText(invite).then(
                () => useShop.getState().notify('Nusxa olindi, endi yuborishingiz mumkin'),
                () => useShop.getState().notify('Nusxa olib boʻlmadi, qoʻlda yozib oling', 'error'),
              )
            }
          >
            Yoʻriqnomadan nusxa olish
          </Button>
        </Sheet>
      )}
    </>
  );
}

/* ---------- Kafe ma'lumotlari ---------- */

function SettingsForm() {
  const current = useShop((s) => s.data!.settings);
  const back = useShop((s) => s.back);
  const { busy, run } = useAction();
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState({ lat: current.lat, lng: current.lng });
  const [f, setF] = useState<Settings>({
    ...current,
    // Namuna telefon mijozlarga ko'rinib qolmasin: admin albatta o'zinikini yozadi.
    phone: current.configured ? prettyPhone(current.phone) : '',
    cardNumber: prettyCard(current.cardNumber),
  });
  const set = (patch: Partial<Settings>) => setF((x) => ({ ...x, ...patch }));
  if (picking) {
    return (
      <div className="picker-layer">
        <MapPicker start={draft} autoLocate={!current.configured} onMove={setDraft}>
          <p>
            <strong>Kafe joylashuvi</strong>
            <span className="muted">Belgini kafe eshigi ustiga qoʻying. Yetkazish masofasi shu yerdan hisoblanadi.</span>
          </p>
          <Button
            onClick={() => {
              set(draft);
              setPicking(false);
            }}
          >
            Shu joyni saqlash
          </Button>
          <Button kind="soft" onClick={() => setPicking(false)}>
            Ortga
          </Button>
        </MapPicker>
      </div>
    );
  }
  async function save() {
    const { configured: _, ...body } = f;
    const ok = await run(async () => {
      await api.put('/admin/settings', body);
      await refreshShop();
    }, 'Saqlandi');
    if (ok) back();
  }
  const example = [2, 5, 10].filter((d) => d <= f.maxKm);
  return (
    <>
      <Head title="Kafe maʼlumotlari" />
      <section className="block">
        <h2>Kafe</h2>
        <Field label="Nomi" value={f.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
        <Field label="Filial" placeholder={brand.example.branch} hint="Logotip ostida va bot nomida koʻrinadi. Filial boʻlmasa, boʻsh qoldiring" value={f.branch} maxLength={20} onChange={(e) => set({ branch: e.target.value })} />
        <Field label="Qisqa tavsif" value={f.about} maxLength={120} onChange={(e) => set({ about: e.target.value })} />
        <Field label="Telefon" type="tel" placeholder="+998 90 123 45 67" value={f.phone} maxLength={20} onChange={(e) => set({ phone: e.target.value })} />
        <Field label="Manzil" value={f.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} />
        <Field label="Moʻljal" value={f.landmark} maxLength={200} onChange={(e) => set({ landmark: e.target.value })} />
        <button type="button" className="map-open" onClick={() => setPicking(true)} aria-label="Kafe joyini xaritada belgilash">
          <MapPreview point={{ lat: f.lat, lng: f.lng }} />
          <span className="row-between">
            <span>Kafening xaritadagi joyi</span>
            <b>Oʻzgartirish</b>
          </span>
        </button>
      </section>
      <section className="block">
        <h2>Ish vaqti</h2>
        <div className="two">
          <Field label="Ochilish" type="time" value={f.openTime} onChange={(e) => set({ openTime: e.target.value })} />
          <Field label="Yopilish" type="time" value={f.closeTime} onChange={(e) => set({ closeTime: e.target.value })} />
        </div>
        <NumberField label="Tayyorlash vaqti" suffix="daqiqa" value={f.prepMinutes} onChange={(v) => set({ prepMinutes: v ?? 0 })} />
      </section>
      <section className="block">
        <h2>Yetkazish</h2>
        <Toggle label="Yetkazib beramiz" checked={f.deliveryEnabled} onChange={(deliveryEnabled) => set({ deliveryEnabled })} />
        <Toggle label="Oʻzi olib ketishi mumkin" checked={f.pickupEnabled} onChange={(pickupEnabled) => set({ pickupEnabled })} />
        {f.deliveryEnabled && (
          <>
            <div className="two">
              <NumberField label="Boshlangʻich masofa" suffix="km" decimal value={f.baseKm} onChange={(v) => set({ baseKm: v ?? 0 })} />
              <NumberField label="Uning narxi" value={f.baseFee} onChange={(v) => set({ baseFee: v ?? 0 })} />
            </div>
            <div className="two">
              <NumberField label="Keyingi har km" value={f.perKmFee} onChange={(v) => set({ perKmFee: v ?? 0 })} />
              <NumberField label="Eng uzoq masofa" suffix="km" decimal value={f.maxKm} onChange={(v) => set({ maxKm: v ?? 0 })} />
            </div>
            {example.length > 0 && (
              <p className="fee-example">
                Mijozga chiqadi: {example.map((d) => `${km(d)}: ${money(deliveryFee(d, f))}`).join('; ')}
              </p>
            )}
          </>
        )}
        <NumberField label="Eng kam buyurtma" value={f.minOrder || null} placeholder="Cheklov yoʻq" onChange={(v) => set({ minOrder: v ?? 0 })} />
      </section>
      <section className="block">
        <h2>Karta orqali toʻlov</h2>
        <Field
          label="Karta raqami"
          inputMode="numeric"
          placeholder="8600 0000 0000 0000"
          value={f.cardNumber}
          hint="Boʻsh qolsa, mijozlar faqat naqd toʻlaydi"
          onChange={(e) => set({ cardNumber: prettyCard(e.target.value.replace(/\D/g, '').slice(0, 16)) })}
        />
        <Field label="Karta egasi" placeholder="Ism familiya" value={f.cardOwner} maxLength={60} onChange={(e) => set({ cardOwner: e.target.value })} />
      </section>
      <ActionBar>
        <Button onClick={save} busy={busy}>
          Saqlash
        </Button>
      </ActionBar>
    </>
  );
}
