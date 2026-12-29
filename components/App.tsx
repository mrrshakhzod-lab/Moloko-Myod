'use client';

import { ArrowLeft, Bike, ChefHat, Heart, Home, LayoutDashboard, ReceiptText, ShoppingBag, Store } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { money } from '@/lib/shared/format';
import type { Me, Role } from '@/lib/shared/types';
import { cartLines, cartSubtotal, useShop, type Page, type Tab } from '@/lib/client/store';
import { startTelegram, tg } from '@/lib/client/tg';
import { Cafe } from './Cafe';
import { CartPage } from './Cart';
import { CheckoutPage } from './Checkout';
import { Logo, Mark } from '@brand/Logo';
import { Favorites, Menu } from './Menu';
import { OrderPage, OrdersTab } from './Orders';
import { ProductPage } from './ProductPage';
import { Button } from './ui';

const AdminTab = dynamic(() => import('./admin/AdminTab').then((m) => m.AdminTab), { ssr: false });
const StaffTab = dynamic(() => import('./admin/StaffTab').then((m) => m.StaffTab), { ssr: false });
const CourierTab = dynamic(() => import('./admin/CourierTab').then((m) => m.CourierTab), { ssr: false });
const AdminPage = dynamic(() => import('./admin/AdminPage').then((m) => m.AdminPage), { ssr: false });

/** Bot tugmalari ?order=1001, ?admin=1001 yoki ?admin=home bilan ochadi. */
function readDeepLink(me: Me | null) {
  const q = new URLSearchParams(location.search);
  const { open, setTab } = useShop.getState();
  const order = Number(q.get('order'));
  if (order) {
    setTab('orders');
    open({ name: 'order', id: order });
  } else if (q.has('admin') && me && !me.role) {
    open({ name: 'admin-login' });
  } else if (me?.role && (q.has('admin') || me.role !== 'admin')) {
    // Xodim va kuryerga ilova doim ish oynasidan ochiladi.
    setTab('admin');
    const id = Number(q.get('admin'));
    if (id && me.role !== 'courier') open({ name: 'admin-order', id });
  }
  if (q.size) history.replaceState(null, '', location.pathname + location.hash);
}

function PageBody({ page, picking, setPicking }: { page: Page; picking: boolean; setPicking: (v: boolean) => void }) {
  switch (page.name) {
    case 'product':
      return <ProductPage id={page.id} />;
    case 'cart':
      return <CartPage />;
    case 'checkout':
      return <CheckoutPage picking={picking} setPicking={setPicking} />;
    case 'order':
      return <OrderPage id={page.id} justPlaced={page.justPlaced} />;
    default:
      return <AdminPage page={page} />;
  }
}

function PageLayer({ page, top }: { page: Page; top: boolean }) {
  const back = useShop((s) => s.back);
  const [picking, setPicking] = useState(false);
  const goBack = useRef(back);
  goBack.current = picking ? () => setPicking(false) : back;
  const native = Boolean(tg()?.isVersionAtLeast('6.1'));

  useEffect(() => {
    const button = tg()?.BackButton;
    if (!native || !button || !top) return;
    const onBack = () => goBack.current();
    button.show();
    button.onClick(onBack);
    return () => {
      button.offClick(onBack);
      button.hide();
    };
  }, [top, native]);

  return (
    <div className={`page page-${page.name}`} hidden={!top} role="region">
      {!native && !picking && (
        <button type="button" className="back" onClick={() => goBack.current()}>
          <ArrowLeft size={20} /> Orqaga
        </button>
      )}
      <PageBody page={page} picking={picking} setPicking={setPicking} />
    </div>
  );
}

const DESKS: Record<Role, { label: string; icon: typeof Home; Desk: ComponentType }> = {
  admin: { label: 'Boshqaruv', icon: LayoutDashboard, Desk: AdminTab },
  staff: { label: 'Xodim', icon: ChefHat, Desk: StaffTab },
  courier: { label: 'Kuryer', icon: Bike, Desk: CourierTab },
};

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'menu', label: 'Menyu', icon: Home },
  { id: 'favorites', label: 'Sevimlilar', icon: Heart },
  { id: 'orders', label: 'Buyurtmalar', icon: ReceiptText },
  { id: 'cafe', label: 'Kafe', icon: Store },
];

export function App() {
  const { data, loadError, tab, stack, cart, toast } = useShop();
  const { load, setTab, open } = useShop.getState();
  const linked = useRef(false);

  useEffect(() => {
    startTelegram();
    void load();
    // Ilova fonda uzoq turib qaytsa, narx va holatlar yangilansin.
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  useEffect(() => {
    if (data && !linked.current) {
      linked.current = true;
      readDeepLink(data.me);
    }
  }, [data]);

  useLayoutEffect(() => {
    // Yangi brauzerlarda scrollTo Promise qaytaradi, uni React'ga qaytarib bo'lmaydi.
    window.scrollTo(0, 0);
  }, [tab]);
  useEffect(() => {
    document.body.style.overflow = stack.length ? 'hidden' : '';
  }, [stack.length]);

  if (!data) {
    return (
      <div className="splash">
        {loadError ? (
          <div role="alert">
            <Mark />
            <p>{loadError}</p>
            <Button onClick={() => load()}>Qayta urinish</Button>
          </div>
        ) : (
          <Logo />
        )}
      </div>
    );
  }

  const lines = cartLines(data, cart);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const activeOrders = data.me?.activeOrders ?? 0;
  const desk = data.me?.role ? DESKS[data.me.role] : null;
  const tabs = desk ? [...TABS, { id: 'admin' as const, label: desk.label, icon: desk.icon }] : TABS;
  return (
    <>
      <div inert={stack.length > 0}>
        {tab === 'menu' && <Menu />}
        {tab === 'favorites' && <Favorites />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'cafe' && <Cafe />}
        {tab === 'admin' && desk && <desk.Desk />}
        <div className="dock">
          {count > 0 && (tab === 'menu' || tab === 'favorites') && (
            <button type="button" className="cart-bar" onClick={() => open({ name: 'cart' })}>
              <span className="cart-count">
                <ShoppingBag size={20} />
                <b>{count}</b>
              </span>
              <span>Savat</span>
              <span className="btn-aside">{money(cartSubtotal(lines))}</span>
            </button>
          )}
          <nav className="tabs" aria-label="Asosiy menyu">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                <span className="tab-icon">
                  <Icon size={22} strokeWidth={tab === id ? 2.3 : 1.8} />
                  {id === 'orders' && activeOrders > 0 && <b aria-label={`${activeOrders} ta faol`}>{activeOrders}</b>}
                </span>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>
      {stack.map((page, i) => (
        <PageLayer key={`${i}-${page.name}-${'id' in page ? page.id : ''}`} page={page} top={i === stack.length - 1} />
      ))}
      <div className="toast-holder" aria-live="polite">
        {toast && (
          <p key={toast.key} className={`toast ${toast.tone}`}>
            {toast.text}
          </p>
        )}
      </div>
    </>
  );
}
