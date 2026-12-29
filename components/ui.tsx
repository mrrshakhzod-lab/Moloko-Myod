'use client';

import { Heart, ImagePlus, LoaderCircle, Minus, Plus, Star, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { groupDigits } from '@/lib/shared/format';
import { api } from '@/lib/client/api';
import { shrinkImage } from '@/lib/client/image';
import { photoUrl } from '@/lib/client/photo';
import { useShop } from '@/lib/client/store';
import { haptic } from '@/lib/client/tg';

export function Button({
  children,
  onClick,
  kind = 'primary',
  busy = false,
  disabled = false,
  aside,
  icon,
  small = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: 'primary' | 'soft' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  aside?: ReactNode;
  icon?: ReactNode;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      className={`btn btn-${kind}${small ? ' btn-small' : ''}`}
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy}
    >
      {busy ? <LoaderCircle className="spin" size={20} aria-label="Kuting" /> : icon}
      <span>{children}</span>
      {aside !== undefined && <span className="btn-aside">{aside}</span>}
    </button>
  );
}

/** Pastga yopishgan asosiy tugma. */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="action-bar">{children}</div>;
}

export function Stepper({ qty, onChange, name }: { qty: number; onChange: (q: number) => void; name: string }) {
  return (
    <div className="stepper" role="group" aria-label={`${name}: soni`}>
      <button type="button" onClick={() => onChange(qty - 1)} aria-label="Kamaytirish">
        <Minus size={18} />
      </button>
      <output>{qty}</output>
      <button type="button" onClick={() => onChange(qty + 1)} aria-label="Koʻpaytirish" disabled={qty >= 99}>
        <Plus size={18} />
      </button>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  ...props
}: { label: string; hint?: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={Boolean(error)} autoComplete="off" {...props} />
      {(error || hint) && <p className={error ? 'field-error' : 'field-hint'}>{error || hint}</p>}
    </div>
  );
}

export function TextArea({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} {...props} />
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

/** Summa yozilayotganda minglar ajratib ko'rsatiladi. null = bo'sh. */
export function NumberField({
  label,
  value,
  onChange,
  suffix = 'soʻm',
  decimal = false,
  hint,
  placeholder,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  suffix?: string;
  decimal?: boolean;
  hint?: ReactNode;
  placeholder?: string;
}) {
  const id = useId();
  const show = (v: number | null) => (v === null ? '' : decimal ? String(v).replace('.', ',') : groupDigits(v));
  const [text, setText] = useState(show(value));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="with-suffix">
        <input
          id={id}
          inputMode={decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            const raw = e.target.value;
            if (decimal) {
              const clean = raw.replace('.', ',').replace(/[^\d,]/g, '').replace(/(,.*),/g, '$1').slice(0, 6);
              setText(clean);
              onChange(clean === '' ? null : Number(clean.replace(',', '.')) || 0);
            } else {
              const digits = raw.replace(/\D/g, '').slice(0, 9);
              setText(digits ? groupDigits(Number(digits)) : '');
              onChange(digits ? Number(digits) : null);
            }
          }}
        />
        <span aria-hidden="true">{suffix}</span>
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => {
          haptic.select();
          onChange(e.target.checked);
        }}
      />
      <i aria-hidden="true" />
    </label>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => {
            haptic.select();
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`5 dan ${value}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'on' : ''} />
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Baho">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          aria-label={`${n} yulduz`}
          onClick={() => {
            haptic.select();
            onChange(n);
          }}
        >
          <Star size={34} className={n <= value ? 'on' : ''} />
        </button>
      ))}
    </div>
  );
}

export function FavButton({ id }: { id: number }) {
  const on = useShop((s) => s.data?.me?.favorites.includes(id) ?? false);
  const toggle = useShop((s) => s.toggleFavorite);
  return (
    <button
      type="button"
      className="fav"
      aria-pressed={on}
      aria-label={on ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qoʻshish'}
      onClick={(e) => {
        e.stopPropagation();
        toggle(id);
      }}
    >
      <Heart size={20} />
    </button>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
    // Faqat ochilish va yopilishda ishlashi kerak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function ImageField({
  label,
  value,
  onChange,
  wide = false,
}: {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  wide?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const fail = useShop((s) => s.fail);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const { url } = await api.post<{ url: string }>('/admin/images', await shrinkImage(file));
      onChange(url);
      haptic.ok();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className={`image-field${wide ? ' wide' : ''}`}>
        <label className="image-drop">
          {value && <img src={photoUrl(value)} alt="" />}
          <span className={value ? 'over' : ''}>
            {busy ? <LoaderCircle className="spin" size={22} /> : <ImagePlus size={22} />}
            {busy ? 'Yuklanmoqda…' : value ? 'Almashtirish' : 'Rasm tanlash'}
          </span>
          <input
            type="file"
            accept="image/*"
            aria-label={label}
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {value && (
          <Button kind="soft" small onClick={() => onChange(null)}>
            Rasmni olib tashlash
          </Button>
        )}
      </div>
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="loading" aria-busy="true" aria-label="Yuklanmoqda">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

/** Ma'lumotni yuklaydi, qayta yuklash va xato holatini beradi. */
export function useLoad<T>(path: string | null, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(path);
  latest.current = path;
  const reload = async () => {
    if (!path) return;
    try {
      const next = await api.get<T>(path);
      if (latest.current === path) {
        setData(next);
        setError('');
      }
    } catch (e) {
      if (latest.current === path) setError(e instanceof Error ? e.message : 'Xatolik');
    }
  };
  useEffect(() => {
    setData(null);
    setError('');
    void reload();
    if (!pollMs) return;
    const t = setInterval(() => document.visibilityState === 'visible' && void reload(), pollMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, pollMs]);
  return { data, setData, error, reload };
}

export function LoadError({ text, retry }: { text: string; retry: () => void }) {
  return (
    <div className="load-error" role="alert">
      <p>{text}</p>
      <Button kind="soft" small onClick={retry}>
        Qayta urinish
      </Button>
    </div>
  );
}
