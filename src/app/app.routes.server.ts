import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr';
import { environment } from '../environments/environment';

/** Slugs publicados: un HTML por artículo. Si Sanity no responde, la build sigue. */
async function blogSlugs(): Promise<Record<string, string>[]> {
  const { projectId, dataset, apiVersion } = environment.sanity;
  const query = '*[_type == "post" && defined(slug.current) && publishedAt <= now()].slug.current';
  const url = `https://${projectId}.apicdn.sanity.io/v${apiVersion}/data/query/${dataset}?query=${encodeURIComponent(query)}`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { result } = (await response.json()) as { result: string[] };
    return result.map((slug) => ({ slug }));
  } catch (error) {
    console.warn(`Artículos sin prerenderizar: ${error}`);
    return [];
  }
}

export const serverRoutes: ServerRoute[] = [
  {
    path: 'blog/:slug',
    renderMode: RenderMode.Prerender,
    fallback: PrerenderFallback.Client,
    getPrerenderParams: blogSlugs
  },
  { path: '**', renderMode: RenderMode.Prerender }
];
