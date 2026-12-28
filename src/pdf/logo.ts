const listos = new Map<string, Promise<string>>()

/** Quita los márgenes vacíos (blancos o transparentes) del logo, para que en el documento se vea a buen tamaño. */
export function logoAjustado(src: string): Promise<string> {
  let p = listos.get(src)
  if (!p) { p = recortar(src).catch(() => src); listos.set(src, p) }
  return p
}

async function recortar(src: string): Promise<string> {
  const img = new Image(); img.src = src; await img.decode()
  const w = img.naturalWidth, h = img.naturalHeight
  if (!w || !h) return src
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0)
  const px = x.getImageData(0, 0, w, h).data
  let l = w, t = h, r = -1, b = -1
  for (let i = 0, y = 0; y < h; y++) for (let k = 0; k < w; k++, i += 4) if (px[i + 3] > 24 && (px[i] < 242 || px[i + 1] < 242 || px[i + 2] < 242)) { if (k < l) l = k; if (k > r) r = k; if (y < t) t = y; if (y > b) b = y }
  const cw = r - l + 1, ch = b - t + 1
  // Sin margen apreciable, o con un contenido casi blanco, se deja como está.
  if (cw < 16 || ch < 16 || (cw > w * 0.96 && ch > h * 0.96)) return src
  const o = document.createElement('canvas'); o.width = cw; o.height = ch
  o.getContext('2d')!.drawImage(c, l, t, cw, ch, 0, 0, cw, ch)
  return o.toDataURL('image/png')
}
