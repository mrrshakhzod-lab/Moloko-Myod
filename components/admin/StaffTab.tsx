'use client';

import { brand } from '@brand/brand';
import { useState } from 'react';
import { money } from '@/lib/shared/format';
import { useShop } from '@/lib/client/store';
import { Photo } from '../Menu';
import { Segmented } from '../ui';
import { AvailableToggle, CafeOrders } from './AdminTab';
import { LeaveButton } from './LeaveButton';

/** Kassir va oshpaz uchun: buyurtmalar va nima tugagani. Savdo, narx va sozlamalar yo'q. */
export function StaffTab() {
  const [section, setSection] = useState<'orders' | 'stock'>('orders');
  return (
    <main className="view">
      <h1 className="script title">Xodim</h1>
      <Segmented
        label="Boʻlim"
        value={section}
        onChange={setSection}
        options={[
          { value: 'orders', label: 'Buyurtmalar' },
          { value: 'stock', label: `${brand.Item}lar` },
        ]}
      />
      {section === 'orders' ? <CafeOrders /> : <Stock />}
      <LeaveButton />
    </main>
  );
}

function Stock() {
  const { categories, products } = useShop((s) => s.data!);
  return (
    <>
      <p className="muted">{brand.Item} tugasa, oʻchirib qoʻying: mijozlar uni buyurtma qila olmaydi.</p>
      {categories.map((c) => {
        const items = products.filter((p) => p.categoryId === c.id);
        return (
          items.length > 0 && (
            <section key={c.id} className="admin-group">
              <h2>{c.name}</h2>
              <ul className="rows">
                {items.map((p) => (
                  <li key={p.id}>
                    <span className="thumb">
                      <Photo src={p.image} />
                    </span>
                    <span>
                      <strong>{p.name}</strong>
                      <span className="muted">{money(p.price)}</span>
                    </span>
                    <AvailableToggle product={p} />
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </>
  );
}
