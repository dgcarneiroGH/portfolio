#!/usr/bin/env node
/** Genera sitemap.xml en la build: rutas fijas + artículos publicados en Sanity. */
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const SITE = 'https://nomacoda.com';
const DIST = resolve('dist/portfolio/browser');
const STATIC_ROUTES = ['/', '/angular', '/n8n', '/tutoring', '/about-me', '/blog'];
const QUERY =
  '*[_type == "post" && defined(slug.current) && publishedAt <= now()]' +
  '{"slug": slug.current, publishedAt}';
const API = `https://a5eryyb2.apicdn.sanity.io/v2025-05-11/data/query/production?query=${encodeURIComponent(QUERY)}`;

async function fetchPosts() {
  try {
    const response = await fetch(API, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()).result;
  } catch (error) {
    process.stderr.write(`! sitemap sin artículos del blog: ${error.message}\n`);
    return [];
  }
}

const posts = await fetchPosts();
const entries = [
  ...STATIC_ROUTES.map((route) => `  <url><loc>${SITE}${route}</loc></url>`),
  ...posts.map(
    ({ slug, publishedAt }) =>
      `  <url><loc>${SITE}/blog/${encodeURIComponent(slug)}</loc><lastmod>${publishedAt.slice(0, 10)}</lastmod></url>`
  )
];

await writeFile(
  resolve(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
);
process.stdout.write(`✓ sitemap.xml: ${entries.length} URLs (${posts.length} artículos)\n`);
