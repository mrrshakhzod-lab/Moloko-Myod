const MAX_SIDE = 1280;

/** Telefondagi 5-10 MB suratni ~150 KB JPEG ga aylantiradi: tez yuklanadi, tez ochiladi. */
export async function shrinkImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error('Bu fayl rasm emas yoki buzilgan');
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // shaffof PNG qora bo'lib qolmasin
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.84));
    if (!blob) throw new Error('Rasmni tayyorlab boʻlmadi');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
