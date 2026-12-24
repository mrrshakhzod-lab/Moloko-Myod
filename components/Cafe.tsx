'use client';

import { Bike, Clock, MapPin, Phone, Store } from 'lucide-react';
import { km, money, prettyPhone } from '@/lib/shared/format';
import { useShop } from '@/lib/client/store';
import { openExternal } from '@/lib/client/tg';
import { Logo } from './Logo';
import { MapPreview } from './MapView';
import { Button } from './ui';

export function Cafe() {
  const s = useShop((st) => st.data!.settings);
  return (
    <main className="view">
      <header className="sign">
        <h1>
          <Logo />
        </h1>
      </header>
      {s.about && <p className="cafe-about">{s.about}</p>}
      <ul className="cafe-facts">
        <li>
          <MapPin size={20} />
          <p>
            <strong>{s.address}</strong>
            {s.landmark && <span className="muted">{s.landmark}</span>}
          </p>
        </li>
        <li>
          <Clock size={20} />
          <p>
            <strong>{s.openTime === s.closeTime ? 'Kecha-kunduz' : `Har kuni ${s.openTime}–${s.closeTime}`}</strong>
          </p>
        </li>
        <li>
          <Phone size={20} />
          <p>
            <strong>
              <a href={`tel:${s.phone}`}>{prettyPhone(s.phone)}</a>
            </strong>
          </p>
        </li>
        {s.deliveryEnabled && (
          <li>
            <Bike size={20} />
            <p>
              <strong>
                Birinchi {km(s.baseKm)}: {money(s.baseFee)}
              </strong>
              <span className="muted">
                {s.perKmFee > 0 && `Keyingi har km +${money(s.perKmFee)}, `}
                {km(s.maxKm)} gacha yetkazamiz
              </span>
            </p>
          </li>
        )}
        {s.pickupEnabled && (
          <li>
            <Store size={20} />
            <p>
              <strong>Oʻzingiz olib ketishingiz mumkin</strong>
              <span className="muted">Bepul{s.prepMinutes > 0 && `, ≈ ${s.prepMinutes} daqiqada tayyor`}</span>
            </p>
          </li>
        )}
      </ul>
      <MapPreview point={{ lat: s.lat, lng: s.lng }} />
      <Button
        kind="soft"
        icon={<MapPin size={18} />}
        onClick={() => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`)}
      >
        Yoʻl koʻrsatish
      </Button>
    </main>
  );
}
