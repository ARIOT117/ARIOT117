// Uso: NODE_PATH=<carpeta con playwright-core> CHROMIUM=<ejecutable> node scripts/portafolio.mjs  (pide ffmpeg)
// Graba un recorrido del sitio en vivo -> assets/portafolio.avif (animado) y assets/portafolio.webp (fija).
import { execFileSync } from 'node:child_process';
import { linkSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const SITIO = 'https://ariot117.vercel.app/en';
const assets = join(import.meta.dirname, '../assets');
const tmp = mkdtempSync(join(tmpdir(), 'portafolio-'));
const cuadros = [];

const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--hide-scrollbars', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await navegador.newPage({ viewport: { width: 1280, height: 720 }, colorScheme: 'light' });
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    // el sitio reserva el hueco de la barra de scroll y saldría como franja blanca
    document.head.appendChild(document.createElement('style')).textContent = 'html,*{scrollbar-gutter:auto!important;scrollbar-width:none!important}';
    const punto = document.documentElement.appendChild(document.createElement('div'));
    punto.style.cssText = 'position:fixed;left:-40px;top:0;width:18px;height:18px;margin:-9px;border-radius:50%;background:#6f8fe8b0;border:2px solid #fff;box-shadow:0 1px 6px #0008;z-index:2147483647;pointer-events:none';
    addEventListener('mousemove', (e) => { punto.style.left = `${e.clientX}px`; punto.style.top = `${e.clientY}px`; }, true);
  }));
  await p.goto(SITIO, { waitUntil: 'networkidle' }); // primera visita: deja la caché lista

  const cdp = await p.context().newCDPSession(p);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const archivo = join(tmp, `${String(cuadros.length).padStart(5, '0')}.jpg`);
    writeFileSync(archivo, Buffer.from(data, 'base64'));
    cuadros.push({ archivo, t: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });

  const espera = (s) => p.waitForTimeout(s * 1000);
  const suave = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
  let x = 900, y = 640;
  async function clic(destino) {
    const caja = await destino.boundingBox();
    const [ax, ay, bx, by] = [x, y, caja.x + caja.width / 2, caja.y + caja.height / 2];
    const t0 = Date.now();
    for (let k = 0; k < 1;) {
      k = Math.min(1, (Date.now() - t0) / 600);
      await p.mouse.move((x = ax + (bx - ax) * suave(k)), (y = ay + (by - ay) * suave(k)));
      await espera(0.016);
    }
    await p.mouse.click(x, y);
  }
  // mueve el contenedor que de verdad tiene scroll (los casos usan uno propio)
  const bajar = (hasta, segundos) => p.evaluate(([hasta, ms]) => new Promise((listo) => {
    const propio = [...document.querySelectorAll('body *')].find((e) => e.scrollHeight > e.clientHeight + 200 && e.clientHeight > 500 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    const caja = propio ?? document.scrollingElement;
    caja.style.scrollBehavior = 'auto';
    const desde = caja.scrollTop, fin = Math.min(hasta, caja.scrollHeight - caja.clientHeight), t0 = performance.now();
    requestAnimationFrame(function paso(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      caja.scrollTop = desde + (fin - desde) * (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
      k < 1 ? requestAnimationFrame(paso) : listo();
    });
  }), [hasta, segundos * 1000]);

  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 1280, maxHeight: 720 });
  await p.reload({ waitUntil: 'commit' });
  await p.locator('#inicio canvas').first().waitFor();
  const inicio = Date.now() / 1000; // desde aquí ya se ve el muñeco
  await espera(4);
  await bajar(665, 1.4);
  for (let i = 0; i < 3; i++) { await clic(p.getByRole('button', { name: 'Next project' })); await espera(0.9); }
  await espera(0.4);
  await clic(p.getByRole('link', { name: 'View project' }));
  await espera(2);
  await bajar(620, 1.8);
  await espera(1.2);
  await bajar(0, 0.9);
  await clic(p.getByRole('button', { name: 'Back to projects' }));
  await espera(1);
  await bajar(1e6, 2.4);
  await espera(2.6);
  const fin = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');

  // el screencast solo manda un cuadro cuando algo cambia: para cada instante a 30 fps va el último recibido
  let j = 0;
  for (let n = 0; inicio + n / 30 < fin; n++) {
    while (cuadros[j + 1]?.t <= inicio + n / 30) j++;
    linkSync(cuadros[j].archivo, join(tmp, `v${String(n).padStart(5, '0')}.jpg`));
  }
  console.log(`${cuadros.length} cuadros capturados, ${(fin - inicio).toFixed(1)} s`);
} finally {
  await navegador.close();
}

const ffmpeg = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', join(tmp, 'v%05d.jpg'), ...a], { stdio: ['ignore', 'inherit', 'inherit'] });
ffmpeg('-vf', 'scale=1200:-2:flags=lanczos,format=yuv420p', '-c:v', 'libsvtav1', '-crf', '32', '-svtav1-params', 'lp=4', '-preset', '4', '-loop', '0', join(assets, 'portafolio.avif'));
ffmpeg('-ss', '3.6', '-frames:v', '1', '-vf', 'scale=1200:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '86', join(assets, 'portafolio.webp'));
rmSync(tmp, { recursive: true });
