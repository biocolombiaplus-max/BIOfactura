// Genera el logo vectorial de Bio Plus Colombia (textos convertidos a trazos: no depende de fuentes).
import opentype from 'opentype.js'
import { readFileSync, writeFileSync } from 'node:fs'
const f = (p) => { const b = readFileSync(new URL('./fonts/' + p, import.meta.url)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const serif = f('serif.ttf')
const script = f('script.ttf')
const ancha = f('ancha.ttf')

/** Texto a trazo, ajustado exactamente a la caja (x, y base, ancho, alto de mayúscula). */
function caja(font, txt, x, base, ancho, alto, color, espacio = 0) {
  let pen = 0; const partes = []
  for (const g of font.stringToGlyphs(txt)) { partes.push(g.getPath(pen, 0, 1000)); pen += g.advanceWidth * 1000 / font.unitsPerEm + espacio }
  const bs = partes.map((p) => p.getBoundingBox()).filter((b) => b.x2 > b.x1)
  const x1 = Math.min(...bs.map((b) => b.x1)), x2 = Math.max(...bs.map((b) => b.x2))
  const cap = -font.charToGlyph('I').getPath(0, 0, 1000).getBoundingBox().y1
  const sy = alto / cap, sx = ancho ? ancho / (x2 - x1) : sy
  const fx = (n) => +(x + (n - x1) * sx).toFixed(1), fy = (n) => +(base + n * sy).toFixed(1)
  const d = partes.flatMap((p) => p.commands).map((c) =>
    c.type === 'Z' ? 'Z' : c.type + [c.x1 !== undefined ? `${fx(c.x1)} ${fy(c.y1)}` : '', c.x2 !== undefined ? `${fx(c.x2)} ${fy(c.y2)}` : '', `${fx(c.x)} ${fy(c.y)}`].filter(Boolean).join(' ')).join('')
  return `<path fill="${color}" d="${d}"/>`
}
const M = '#6A4B8C', N = '#CC6E3C'
const emblema = (mono) => {
  const c = (x) => mono ?? x
  return `
<path fill="${c('#6F4D90')}" d="M280 42C115 112 0 285 0 490C0 762 220 982 505 981C514 981 517 975 515 962C508 934 478 895 443 865C222 845 44 660 44 432C44 262 134 118 280 42Z"/>
<path fill="${c('#4F69A6')}" d="M508 0C772 4 984 222 984 490C984 690 852 872 658 952C702 902 742 832 760 763C852 692 912 570 912 432C912 208 742 26 508 0Z"/>
<path fill="${c('#CC6E3C')}" d="M426 316C388 380 361 452 361 540C361 660 412 762 482 842C518 882 548 914 556 957H565C576 928 583 898 582 858C580 760 530 652 480 545C446 472 424 408 426 316Z"/>
<path fill="${c('#E0C24C')}" d="M493 150C474 210 468 262 470 322C472 384 494 440 524 502C584 628 642 770 627 862C625 888 622 908 617 929C682 856 727 770 727 676C727 580 680 490 622 410C562 328 510 246 493 150Z"/>
<path fill="${c('#83BAE0')}" d="M819 243C842 296 856 346 856 396C856 484 820 566 767 634C762 574 738 516 702 461C768 410 814 340 819 243Z"/>
<path fill="${c('#BE88B0')}" d="M150 465C150 650 248 780 408 820C370 764 344 710 330 648C250 600 184 546 150 465Z"/>
<circle fill="${c('#78AD52')}" cx="677" cy="315" r="58"/><circle fill="${c('#C43A38')}" cx="268" cy="463" r="54.5"/>`
}
// Lienzo: 8 unidades = 1 px del logo original (422 x 186)
const letras = (p, n) => [
  caja(serif, 'B', 1016, 945, 672, 895, p),
  caja(serif, 'IO', 1735, 929, 962, 600, p, 90),
  caja(script, 'Plus', 2668, 950, 705, 285, n),
].join('\n')
const colombia = (p) => caja(ancha, 'COLOMBIA', 22, 1325, 3340, 232, p, 130)
const lema = (n) => caja(ancha, 'INSUMOS PARA LA SALUD', 512, 1486, 2350, 104, n, 95)
const svg = (w, h, body, vb = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="Bio Plus Colombia">${body}</svg>\n`
const out = (n, s) => writeFileSync(new URL('../public/marca/' + n, import.meta.url), s)
out('bio-plus-colombia.svg', svg(3384, 1500, emblema() + letras(M, N) + colombia(M) + lema(N)))
out('bio-plus-colombia-sin-lema.svg', svg(3384, 1340, emblema() + letras(M, N) + colombia(M)))
out('bio-plus-colombia-blanco.svg', svg(3384, 1500, emblema('#fff') + letras('#fff', '#fff') + colombia('#fff') + lema('#fff')))
out('emblema.svg', svg(984, 984, emblema()))
out('emblema-blanco.svg', svg(984, 984, emblema('#fff')))
