#!/usr/bin/env node
/**
 * Convierte `ruta/index.html` en `ruta.html`. Netlify sirve así `/ruta` sin
 * redirigir a `/ruta/`, y la URL coincide con la canónica y el sitemap.
 */
import { readdir, rename, rmdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const DIST = resolve('dist/portfolio/browser');
let moved = 0;

async function flatten(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) await flatten(join(dir, entry.name));
  }
  if (dir === DIST) return;

  const entries = await readdir(dir);
  if (entries.includes('index.html')) {
    await rename(join(dir, 'index.html'), `${dir}.html`);
    moved++;
  }
  if ((await readdir(dir)).length === 0) await rmdir(dir);
}

await flatten(DIST);
process.stdout.write(`✓ ${moved} páginas prerenderizadas aplanadas\n`);
