import { registerLocaleData } from '@angular/common';
import {
  HttpClient,
  provideHttpClient,
  withFetch,
  withInterceptorsFromDi
} from '@angular/common/http';
import localeEn from '@angular/common/locales/en';
import localeEs from '@angular/common/locales/es';
import {
  ApplicationConfig,
  importProvidersFrom,
  provideZonelessChangeDetection
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import {
  provideRouter,
  RouteReuseStrategy,
  TitleStrategy,
  withInMemoryScrolling,
  withViewTransitions
} from '@angular/router';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { Observable, of } from 'rxjs';
import esEs from '../assets/i18n/es-ES.json';
import { routes } from './app.routes';
import { A11yTitleStrategy } from './core/services/a11y-title-strategy';
import { OnePagerReuseStrategy } from './core/services/one-pager-reuse.strategy';
import { shouldSkipViewTransition } from './core/services/view-transition-skip';

/**
 * Loader compuesto: el idioma por defecto (es-ES) se empaqueta inline para
 * evitar la petición XHR durante el arranque (mejora FCP/LCP). Los demás
 * idiomas se cargan por HTTP como hasta ahora.
 */
export class I18nCompositeLoader implements TranslateLoader {
  private readonly httpLoader: TranslateHttpLoader;

  constructor(http: HttpClient) {
    this.httpLoader = new TranslateHttpLoader(http, './assets/i18n/', '.json');
  }

  getTranslation(lang: string): Observable<Record<string, unknown>> {
    return lang === 'es-ES'
      ? of(esEs)
      : this.httpLoader.getTranslation(lang);
  }
}

export function I18nLoaderFactory(http: HttpClient) {
  return new I18nCompositeLoader(http);
}

registerLocaleData(localeEs, 'es-ES');
registerLocaleData(localeEn, 'en-US');

/** Configuración común al navegador y al prerenderizado. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withEventReplay()),
    { provide: RouteReuseStrategy, useClass: OnePagerReuseStrategy },
    provideRouter(
      routes,
      withViewTransitions({
        onViewTransitionCreated: ({ from, to }) => {
          document.documentElement.classList.toggle(
            'vt-instant',
            shouldSkipViewTransition(from, to)
          );
        }
      }),
      withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })
    ),
    provideHttpClient(withFetch(), withInterceptorsFromDi()),
    { provide: TitleStrategy, useClass: A11yTitleStrategy },
    importProvidersFrom(
      TranslateModule.forRoot({
        defaultLanguage: 'es-ES',
        loader: {
          provide: TranslateLoader,
          useFactory: I18nLoaderFactory,
          deps: [HttpClient]
        }
      })
    )
  ]
};
