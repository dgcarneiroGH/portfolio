import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

export const SITE_URL = 'https://nomacoda.com';
const DEFAULT_IMAGE = `${SITE_URL}/assets/images/og-image.jpg`;
const JSON_LD_ID = 'page-json-ld';

export interface PageSeo {
  title: string;
  description: string;
  /** Ruta canónica (p. ej. `/angular`); `null` si la página no debe indexarse. */
  path: string | null;
  image?: string;
  type?: 'website' | 'article';
  /** Datos estructurados propios de la página. */
  jsonLd?: Record<string, unknown>;
}

/** Escribe en el `<head>` los metadatos de la página activa. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly _meta = inject(Meta);
  private readonly _document = inject(DOCUMENT);

  apply(page: PageSeo): void {
    this._document.title = page.title;
    this._tag('name', 'description', page.description);
    this._tag('property', 'og:title', page.title);
    this._tag('property', 'og:description', page.description);
    this._tag('property', 'og:type', page.type ?? 'website');
    this._tag('property', 'og:image', page.image || DEFAULT_IMAGE);
    this._tag('name', 'twitter:card', 'summary_large_image');
    this._setUrl(page.path === null ? null : SITE_URL + page.path);
    this._setJsonLd(page.jsonLd);
  }

  private _tag(attribute: 'name' | 'property', key: string, content: string): void {
    this._meta.updateTag({ [attribute]: key, content }, `${attribute}="${key}"`);
  }

  private _setUrl(url: string | null): void {
    let canonical = this._document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (url === null) {
      canonical?.remove();
      this._meta.removeTag('property="og:url"');
      this._tag('name', 'robots', 'noindex');
      return;
    }

    if (!canonical) {
      canonical = this._document.createElement('link');
      canonical.rel = 'canonical';
      this._document.head.appendChild(canonical);
    }
    canonical.href = url;
    this._tag('property', 'og:url', url);
    this._meta.removeTag('name="robots"');
  }

  private _setJsonLd(data: Record<string, unknown> | undefined): void {
    this._document.getElementById(JSON_LD_ID)?.remove();
    if (!data) return;

    const script = this._document.createElement('script');
    script.id = JSON_LD_ID;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data);
    this._document.head.appendChild(script);
  }
}
