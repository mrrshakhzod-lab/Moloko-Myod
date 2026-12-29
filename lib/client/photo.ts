/**
 * Brendning `samples/*.webp` rasmlari ikki o'lchamda turadi: ro'yxatlarga yengil `kichik/` nusxasi (uni yig'ishda
 * `scripts/brand.mjs` tayyorlaydi), mahsulot sahifasiga katta asli. Rasm almashsa `v` ham almashadi, telefon eskisini ko'rsatmaydi.
 */
export function photoUrl(src: string, large = false): string {
  if (!src.startsWith('/samples/')) return src;
  const path = !large && src.endsWith('.webp') ? src.replace('/samples/', '/samples/kichik/') : src;
  return `${path}?v=${process.env.SAMPLES_VERSION}`;
}
