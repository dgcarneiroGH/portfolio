import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { SeoService } from './seo.service';

/**
 * Título y metadatos de cada ruta. Las claves salen de `titleKey`:
 * `ROUTE.ANGULAR` → `SEO.ANGULAR.TITLE` / `SEO.ANGULAR.DESCRIPTION`.
 */
@Injectable({ providedIn: 'root' })
export class A11yTitleStrategy extends TitleStrategy {
  private readonly translate = inject(TranslateService);
  private readonly seo = inject(SeoService);
  private snapshot?: RouterStateSnapshot;

  constructor() {
    super();
    this.translate.onLangChange.subscribe(() => {
      if (this.snapshot) this.updateTitle(this.snapshot);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.snapshot = snapshot;
    const route: ActivatedRouteSnapshot | null | undefined = snapshot.root.firstChild;
    const titleKey = route?.data?.['titleKey'] as string | undefined;
    const page = titleKey?.replace('ROUTE.', '') ?? 'PORTFOLIO';

    this.seo.apply({
      title: this.text(`SEO.${page}.TITLE`) ?? this.text('SEO.PORTFOLIO.TITLE') ?? 'Nomacoda',
      description:
        this.text(`SEO.${page}.DESCRIPTION`) ?? this.text('SEO.PORTFOLIO.DESCRIPTION') ?? '',
      path: this.canonicalPath(page, route, snapshot.url)
    });
  }

  /** Las secciones del one-pager comparten contenido: su canónica es la portada. */
  private canonicalPath(
    page: string,
    route: ActivatedRouteSnapshot | null | undefined,
    url: string | undefined
  ): string | null {
    if (page === 'NOT_FOUND') return null;
    if (route?.data?.['onePager']) return '/';
    return url?.split(/[?#]/)[0] || '/';
  }

  /** Traducción de la clave, o `null` si no existe. */
  private text(key: string): string | null {
    const value = this.translate.instant(key) as string;
    return value && value !== key ? value : null;
  }
}
