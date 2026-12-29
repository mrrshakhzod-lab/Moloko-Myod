'use client';

import type { Map as LeafletMap } from 'leaflet';
import { LoaderCircle, LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ROAD_FACTOR } from '@/lib/shared/pricing';
import { locate } from '@/lib/client/tg';
import { useShop } from '@/lib/client/store';
import { Mark } from '@brand/Logo';

export interface Point {
  lat: number;
  lng: number;
}

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function MapPin() {
  return (
    <span className="map-pin" aria-hidden="true">
      <Mark />
    </span>
  );
}

/** Kichik, surilmaydigan xarita: tanlangan joyni ko'rsatadi. */
export function MapPreview({ point }: { point: Point }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: LeafletMap | undefined;
    let gone = false;
    void import('leaflet').then((L) => {
      if (gone || !box.current) return;
      map = L.map(box.current, {
        zoomControl: false,
        dragging: false,
        touchZoom: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        attributionControl: false,
      }).setView([point.lat, point.lng], 16);
      L.tileLayer(TILES, { maxZoom: 19 }).addTo(map);
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, [point.lat, point.lng]);
  return (
    <div className="map-preview">
      <div ref={box} className="map" />
      <MapPin />
      <small>© OpenStreetMap</small>
    </div>
  );
}

/** To'liq ekranli tanlash: belgi o'rtada turadi, xarita uning ostida suriladi. */
export function MapPicker({
  start,
  zone,
  autoLocate = false,
  onMove,
  children,
}: {
  start: Point;
  zone?: Point & { km: number };
  autoLocate?: boolean;
  onMove: (p: Point) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const [moving, setMoving] = useState(false);
  const [locating, setLocating] = useState(false);
  const notify = useShop((s) => s.notify);
  const report = useRef(onMove);
  report.current = onMove;

  async function goToMe(silent = false) {
    setLocating(true);
    const r = await locate();
    setLocating(false);
    if (typeof r === 'object') map.current?.flyTo([r.lat, r.lng], 17, { duration: 0.8 });
    else if (!silent)
      notify(
        r === 'denied'
          ? 'Joylashuvga ruxsat berilmagan. Xaritani surib, joyni oʻzingiz belgilang'
          : 'Joylashuv aniqlanmadi. Xaritani surib, joyni oʻzingiz belgilang',
        'error',
      );
  }

  useEffect(() => {
    let gone = false;
    void import('leaflet').then((L) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, { zoomControl: false }).setView([start.lat, start.lng], 15);
      m.attributionControl.setPrefix(false);
      L.tileLayer(TILES, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      if (zone) {
        L.circle([zone.lat, zone.lng], {
          radius: (zone.km / ROAD_FACTOR) * 1000,
          color: '#C08A2B',
          weight: 2,
          fillColor: '#EBB94B',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(m);
      }
      m.on('movestart', () => setMoving(true));
      m.on('moveend', () => {
        setMoving(false);
        const c = m.getCenter();
        report.current({ lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) });
      });
      map.current = m;
      if (autoLocate) void goToMe(true);
    });
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="map-picker">
      <div ref={box} className="map" />
      <div className={`pin-holder${moving ? ' lifted' : ''}`}>
        <MapPin />
      </div>
      <button type="button" className="locate" onClick={() => goToMe()} disabled={locating}>
        {locating ? <LoaderCircle className="spin" size={20} /> : <LocateFixed size={20} />}
        Mening joyim
      </button>
      <div className="map-card">{children}</div>
    </div>
  );
}
