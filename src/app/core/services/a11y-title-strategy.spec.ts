import { TestBed } from '@angular/core/testing';
import { RouterStateSnapshot } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { A11yTitleStrategy } from './a11y-title-strategy';

const TRANSLATIONS: Record<string, string> = {
  'SEO.PORTFOLIO.TITLE': 'Título base',
  'SEO.PORTFOLIO.DESCRIPTION': 'Descripción base',
  'SEO.ANGULAR.TITLE': 'Migración a Angular',
  'SEO.ANGULAR.DESCRIPTION': 'Descripción Angular'
};

function snapshotWith(data: Record<string, unknown>, url = '/'): RouterStateSnapshot {
  return { url, root: { firstChild: { data } } } as unknown as RouterStateSnapshot;
}

function meta(selector: string): string | null | undefined {
  return document.head.querySelector(selector)?.getAttribute('content');
}

function canonical(): string | null | undefined {
  return document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');
}

describe('A11yTitleStrategy', () => {
  let strategy: A11yTitleStrategy;
  let onLangChange: Subject<unknown>;

  beforeEach(() => {
    onLangChange = new Subject();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: TranslateService,
          useValue: { instant: (key: string) => TRANSLATIONS[key] ?? key, onLangChange }
        }
      ]
    });
    strategy = TestBed.inject(A11yTitleStrategy);
  });

  afterEach(() => {
    document.head.querySelector('link[rel="canonical"]')?.remove();
    document.head.querySelector('meta[name="robots"]')?.remove();
    TestBed.resetTestingModule();
  });

  it('aplica título, descripción y canónica de la ruta', () => {
    strategy.updateTitle(snapshotWith({ titleKey: 'ROUTE.ANGULAR' }, '/angular?ref=x'));

    expect(document.title).toBe('Migración a Angular');
    expect(meta('meta[name="description"]')).toBe('Descripción Angular');
    expect(meta('meta[property="og:title"]')).toBe('Migración a Angular');
    expect(canonical()).toBe('https://nomacoda.com/angular');
  });

  it('sin traducciones propias usa las de la portada', () => {
    strategy.updateTitle(snapshotWith({ titleKey: 'ROUTE.INEXISTENTE' }));

    expect(document.title).toBe('Título base');
    expect(meta('meta[name="description"]')).toBe('Descripción base');
  });

  it('las secciones del one-pager apuntan a la portada', () => {
    strategy.updateTitle(
      snapshotWith({ titleKey: 'ROUTE.REVIEWS', onePager: true }, '/reviews')
    );

    expect(canonical()).toBe('https://nomacoda.com/');
  });

  it('la 404 se marca noindex y sin canónica, y se limpia al salir', () => {
    strategy.updateTitle(snapshotWith({ titleKey: 'ROUTE.NOT_FOUND' }, '/nada'));

    expect(meta('meta[name="robots"]')).toBe('noindex');
    expect(canonical()).toBeUndefined();

    strategy.updateTitle(snapshotWith({ titleKey: 'ROUTE.ANGULAR' }, '/angular'));

    expect(meta('meta[name="robots"]')).toBeUndefined();
  });

  it('al cambiar de idioma vuelve a aplicar los metadatos', () => {
    strategy.updateTitle(snapshotWith({ titleKey: 'ROUTE.ANGULAR' }, '/angular'));
    document.title = '';

    onLangChange.next({});

    expect(document.title).toBe('Migración a Angular');
  });
});
