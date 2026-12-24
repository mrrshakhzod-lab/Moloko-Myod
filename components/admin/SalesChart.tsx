'use client';

import { useState } from 'react';
import { dayMonth, groupDigits, money } from '@/lib/shared/format';
import type { Stats } from '@/lib/shared/types';

const W = 340;
const H = 150;
const TOP = 12;
const LEFT = 40;

/** 0 dan boshlab 1 / 2 / 2.5 / 5 qadamli yumaloq shkala. */
export function niceMax(max: number): number {
  if (max <= 0) return 100_000;
  const pow = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((k) => k * pow).find((v) => v >= max)!;
}

function short(n: number): string {
  if (n >= 1_000_000) return `${String(Math.round(n / 100_000) / 10).replace('.', ',')} mln`;
  if (n >= 1000) return `${groupDigits(n / 1000)} ming`;
  return String(n);
}

export function SalesChart({ days }: { days: Stats['days'] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const top = niceMax(Math.max(...days.map((d) => d.revenue)));
  const step = (W - LEFT) / days.length;
  const bar = Math.min(16, step - 2);
  const y = (v: number) => TOP + (H - TOP) * (1 - v / top);
  const shown = picked ?? days.length - 1;
  const d = days[shown];
  return (
    <figure className="chart">
      <figcaption>
        <span>Kunlik savdo, 14 kun</span>
        <span className="chart-read" aria-live="polite">
          <b>{money(d.revenue)}</b> {shown === days.length - 1 ? 'bugun' : dayMonth(d.date)}, {d.orders} ta
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Oxirgi 14 kunlik savdo ustunlari" onMouseLeave={() => setPicked(null)}>
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line x1={LEFT} x2={W} y1={y(top * k)} y2={y(top * k)} className="grid-line" />
            <text x={LEFT - 6} y={y(top * k) + 3.5} textAnchor="end">
              {short(top * k)}
            </text>
          </g>
        ))}
        {days.map((day, i) => {
          const x = LEFT + i * step + (step - bar) / 2;
          const yy = y(day.revenue);
          const r = Math.min(4, H - yy);
          return (
            <g key={day.date} onMouseEnter={() => setPicked(i)} onClick={() => setPicked(i)}>
              <rect x={LEFT + i * step} y={0} width={step} height={H + 22} fill="transparent" />
              {day.revenue > 0 && (
                <path
                  className={`bar${i === shown ? ' on' : ''}`}
                  d={`M${x} ${H} V${yy + r} Q${x} ${yy} ${x + r} ${yy} H${x + bar - r} Q${x + bar} ${yy} ${x + bar} ${yy + r} V${H} Z`}
                />
              )}
              {(i === 0 || i === 7 || i === days.length - 1) && (
                <text x={LEFT + (i + 0.5) * step} y={H + 16} textAnchor={i === days.length - 1 ? 'end' : 'middle'} dx={i === days.length - 1 ? step / 2 : 0}>
                  {dayMonth(day.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details>
        <summary>Jadval koʻrinishida</summary>
        <table>
          <thead>
            <tr>
              <th>Kun</th>
              <th>Buyurtma</th>
              <th>Savdo</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((day) => (
              <tr key={day.date}>
                <td>{dayMonth(day.date)}</td>
                <td>{day.orders}</td>
                <td>{money(day.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
