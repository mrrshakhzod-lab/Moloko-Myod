/** Tilakni gaplarga bo'ladi: har shamga bittadan, ko'pi bilan oltita. */
export function pieces(text, max = 6) {
  // «yetib oldingmi?» degan kabi gap ichidagi iqtibosda bo'linmaydi
  let parts = text.replace(/([.!?…]+\)?)\s+/gu, '$1\n').replace(/([.!?…]+[»”"]\)?)\s+(?=\P{Ll})/gu, '$1\n').split('\n').map((s) => s.trim()).filter(Boolean);
  while (parts.length > max) {
    let at = 0;
    for (let i = 1; i < parts.length - 1; i++) if (parts[i].length + parts[i + 1].length < parts[at].length + parts[at + 1].length) at = i;
    parts.splice(at, 2, `${parts[at]} ${parts[at + 1]}`);
  }
  return parts;
}
