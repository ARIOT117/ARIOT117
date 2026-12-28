// Uso: NODE_PATH=<carpeta con playwright-core> node scripts/tarjetas.mjs <ruta-portafolio>  ->  assets/tarjetas/*.webp
// CHROMIUM=<ejecutable> si Playwright no encuentra el navegador por su cuenta.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright-core');

const PROYECTOS = [
  ['eclipse-rojo', 'Operación Eclipse Rojo', 'Mars mission design game. 1st place, local event, NASA Space Apps 2026.', 'Mechanics, design and UI · team DualDynamics'],
  ['spoty', 'Spoty', 'Spotify player for GNOME with lyrics and a panel widget.', 'Solo project · Rust and GTK4'],
  ['gym-zong', 'Gym Zong', 'Offline Android app for strength routines.', 'Solo project'],
  ['ardang', 'ARDANG', 'Local assistant that answers from my notes and shows the evidence.', 'Solo project'],
  ['lanza', 'Lanza', 'Website for the software studio I run in Chihuahua.', 'Own product'],
  ['lanza-proof', 'Lanza Proof', 'Website audits you can repeat and verify.', 'Internal tool'],
  ['milinux', 'Mi Linux', "Desktop app to move your files to Linux, inside Christian Estrada's platform.", 'Migration app, parts of the website and ideas · platform and Lin by Christian Estrada, used with permission'],
  ['imoney', 'iMoney', 'Personal finance for students.', 'AI receipt reading and spending insights · team project'],
  ['apigym', 'ApiGym', '1,257 animated exercises with Spanish content.', 'Animated SVGs and exercise data · team 5-5DE'],
  ['catstore', 'CATSTORE', 'Website for a cat café in Chihuahua.', 'School project'],
];
const TEMAS = {
  light: { fondo: '#ffffff', borde: '#d1d9e0', texto: '#1f2328', atenuado: '#59636e' },
  dark: { fondo: '#151b23', borde: '#3d444d', texto: '#f0f6fc', atenuado: '#9198a1' },
};
// Margen transparente: con el espacio entre imágenes en línea deja ~16 px entre tarjetas.
const MARGEN = 6;

const portafolio = process.argv[2];
if (!portafolio) throw new Error('uso: node scripts/tarjetas.mjs <ruta-portafolio>');

function base64(ruta) {
  const completa = join(portafolio, ruta);
  if (!existsSync(completa)) throw new Error(`falta el archivo ${completa}`);
  return readFileSync(completa).toString('base64');
}

const fuente = base64('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2');
const portadas = Object.fromEntries(PROYECTOS.map(([slug]) => [slug, base64(`public/projects/${slug}/miniatura-en.webp`)]));

const html = ([slug, nombre, desc, rol], t, ancha) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${fuente});font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:${ancha ? 824 : 410}px;padding:${MARGEN}px;font-family:Geist;background:transparent}
article{display:flex;flex-direction:${ancha ? 'row' : 'column'};overflow:hidden;border:1px solid ${t.borde};border-radius:12px;background:${t.fondo};color:${t.texto}}
img{display:block;object-fit:cover;${ancha ? 'width:432px;height:270px' : 'width:100%;aspect-ratio:16/10'}}
section{display:flex;flex-direction:column;${ancha ? 'flex:1;justify-content:center;padding:0 28px;height:270px' : 'padding:14px 16px;height:146px'}}
h1,p{overflow:hidden}
h1{font-size:${ancha ? '28px;line-height:34px;max-height:68px' : '19px;line-height:24px;max-height:24px;white-space:nowrap'};font-weight:600;letter-spacing:-.01em}
.d{margin-top:${ancha ? 12 : 6}px;font-size:${ancha ? '18px;line-height:27px;max-height:81px' : '15px;line-height:21px;max-height:63px'}}
.r{margin-top:${ancha ? '16px' : 'auto'};font-size:${ancha ? '15px;line-height:21px;max-height:63px' : '13px;line-height:18px;max-height:36px'};color:${t.atenuado}}
.d,.r{flex:none;text-wrap:pretty}
</style><article><img src="data:image/webp;base64,${portadas[slug]}" alt=""><section><h1>${nombre}</h1><p class="d">${desc}</p><p class="r">${rol}</p></section></article>`;

const salida = join(import.meta.dirname, '../assets/tarjetas');
mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const pagina = await navegador.newPage({ viewport: { width: 824, height: 100 }, deviceScaleFactor: 2 });
  const piezas = [...PROYECTOS.map((p) => [p, false]), ...PROYECTOS.filter(([slug]) => ['eclipse-rojo', 'milinux'].includes(slug)).map((p) => [p, true])];
  for (const [proyecto, ancha] of piezas) {
    for (const [tema, colores] of Object.entries(TEMAS)) {
      const nombre = `${proyecto[0]}${ancha ? '-ancha' : ''}-${tema}.webp`;
      await pagina.setContent(html(proyecto, colores, ancha));
      await pagina.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
      const desbordados = await pagina.$$eval('section, section > *', (els) =>
        els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      if (desbordados.length) throw new Error(`${nombre}: texto desbordado: ${desbordados.join(' | ')}`);
      const png = await pagina.locator('body').screenshot({ omitBackground: true });
      const webp = await pagina.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const lienzo = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
        lienzo.getContext('2d').drawImage(img, 0, 0);
        return lienzo.toDataURL('image/webp', 0.88).split(',')[1];
      }, png.toString('base64'));
      writeFileSync(join(salida, nombre), Buffer.from(webp, 'base64'));
      console.log(nombre, `${Math.round(Buffer.from(webp, 'base64').length / 1024)} KB`);
    }
  }
} finally {
  await navegador.close();
}
