export interface TgContact {
  phone_number: string;
}
interface LocationData {
  latitude: number;
  longitude: number;
}
interface WebApp {
  initData: string;
  initDataUnsafe: { user?: { id: number; first_name: string; allows_write_to_pm?: boolean } };
  colorScheme: 'light' | 'dark';
  platform: string;
  isVersionAtLeast(v: string): boolean;
  ready(): void;
  expand(): void;
  close(): void;
  disableVerticalSwipes(): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  setHeaderColor(c: string): void;
  setBackgroundColor(c: string): void;
  setBottomBarColor(c: string): void;
  onEvent(e: string, cb: () => void): void;
  showConfirm(text: string, cb: (ok: boolean) => void): void;
  openLink(url: string): void;
  openTelegramLink(url: string): void;
  requestWriteAccess(cb?: (ok: boolean) => void): void;
  requestContact(cb: (ok: boolean, res?: { responseUnsafe?: { contact?: TgContact } }) => void): void;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: {
    impactOccurred(s: 'light' | 'medium'): void;
    notificationOccurred(s: 'success' | 'error'): void;
    selectionChanged(): void;
  };
  LocationManager?: {
    isInited: boolean;
    isLocationAvailable: boolean;
    isAccessRequested: boolean;
    isAccessGranted: boolean;
    init(cb: () => void): void;
    getLocation(cb: (d: LocationData | null) => void): void;
    openSettings(): void;
  };
}

/** Telegram ichida ochilgan bo'lsagina qaytadi. Oddiy brauzerda undefined. */
export function tg(): WebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  const app = (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp;
  return app?.initData ? app : undefined;
}

export const initData = () => tg()?.initData ?? '';

export const haptic = {
  tap: () => tg()?.HapticFeedback.impactOccurred('light'),
  select: () => tg()?.HapticFeedback.selectionChanged(),
  ok: () => tg()?.HapticFeedback.notificationOccurred('success'),
  error: () => tg()?.HapticFeedback.notificationOccurred('error'),
};

const SURFACE = { light: '#EEF0F9', dark: '#0E161F' };

export function startTelegram(): void {
  const app = tg();
  const paint = () => {
    const scheme = app?.colorScheme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = scheme;
    if (!app?.isVersionAtLeast('6.1')) return;
    app.setHeaderColor(SURFACE[scheme]);
    app.setBackgroundColor(SURFACE[scheme]);
    if (app.isVersionAtLeast('7.10')) app.setBottomBarColor(SURFACE[scheme]);
  };
  paint();
  if (!app) return;
  app.ready();
  app.expand();
  // Xarita va ro'yxatni surganda ilova tasodifan yopilib ketmasin.
  if (app.isVersionAtLeast('7.7')) app.disableVerticalSwipes();
  app.onEvent('themeChanged', paint);
}

export function confirmDialog(text: string): Promise<boolean> {
  const app = tg();
  if (app?.isVersionAtLeast('6.2')) return new Promise((r) => app.showConfirm(text, r));
  return Promise.resolve(window.confirm(text));
}

export function askPhone(): Promise<string | null> {
  const app = tg();
  if (!app?.isVersionAtLeast('6.9')) return Promise.resolve(null);
  return new Promise((resolve) =>
    app.requestContact((ok, res) => resolve(ok ? (res?.responseUnsafe?.contact?.phone_number ?? null) : null)),
  );
}

/** Bot mijozga buyurtma holati haqida yoza olishi uchun ruxsat. */
export function askWriteAccess(): void {
  const app = tg();
  if (app?.isVersionAtLeast('6.9') && !app.initDataUnsafe.user?.allows_write_to_pm) app.requestWriteAccess();
}

export type LocationResult = { lat: number; lng: number } | 'denied' | 'failed';

export async function locate(): Promise<LocationResult> {
  const lm = tg()?.isVersionAtLeast('8.0') ? tg()?.LocationManager : undefined;
  if (lm) {
    if (!lm.isInited) await new Promise<void>((r) => lm.init(r));
    if (lm.isLocationAvailable) {
      if (lm.isAccessRequested && !lm.isAccessGranted) {
        lm.openSettings();
        return 'denied';
      }
      const d = await new Promise<LocationData | null>((r) => lm.getLocation(r));
      return d ? { lat: d.latitude, lng: d.longitude } : 'denied';
    }
  }
  if (!navigator.geolocation) return 'failed';
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => resolve(e.code === e.PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    ),
  );
}

export function openExternal(url: string): void {
  const app = tg();
  if (app) app.openLink(url);
  else window.open(url, '_blank', 'noopener');
}
