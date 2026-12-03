import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  TranslateLoader,
  TranslateModule,
  TranslateService
} from '@ngx-translate/core';
import { firstValueFrom, of } from 'rxjs';
import { AboutComponent } from './about.component';

const mockLoader = {
  getTranslation: () =>
    of({
      ABOUT: {
        TITLE: 'Sobre **mí**',
        PARAGRAPH_INTRO: 'Párrafo 1',
        // Multilínea: salto simple (\n) dentro del párrafo y línea en blanco (\n\n) = nuevo párrafo
        PARAGRAPH_SOCIAL_IMPACT: 'Línea A\nLínea **B**\n\nSegundo párrafo',
        // Marcador **palabra** = palabra resaltada en azul
        PARAGRAPH_HOBBY_LESSONS: 'Escalar **paso a paso** y sin prisa',
        PARAGRAPH_CLIENT_PARTNER: 'Párrafo 4',
        PARAGRAPH_OFFLINE_CLOSING: 'Cierre con **azul**',
        PHOTO_ALT_PROFESSIONAL: 'Alt 1',
        PHOTO_ALT_REFLECTION: 'Alt 2',
        PHOTO_ALT_MUSIC: 'Alt 3',
        PHOTO_ALT_COLLABORATION: 'Alt 4'
      }
    })
};

describe('AboutComponent', () => {
  let component: AboutComponent;
  let fixture: ComponentFixture<AboutComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AboutComponent,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useValue: mockLoader }
        })
      ],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('es-ES');
    await firstValueFrom(translate.use('es-ES'));

    fixture = TestBed.createComponent(AboutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => fixture.destroy());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('title', () => {
    it('should render a visible h2 "Sobre mí" (not sr-only) labelling the section', () => {
      const h2 = el.querySelector('h2.about-title');
      expect(h2).not.toBe(null);
      expect(h2?.classList.contains('sr-only')).toBe(false);
      expect(h2?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Sobre mí');

      const section = el.querySelector('section.about');
      expect(section?.getAttribute('aria-labelledby')).toBe(h2?.id);
    });

    it('should wrap only "mí" in the highlight span', () => {
      const highlight = el.querySelector('h2.about-title app-highlight-text .highlight-text__mark');
      expect(highlight?.textContent?.trim()).toBe('mí');
    });
  });

  describe('heading hierarchy (WCAG)', () => {
    it('should have a single h2 and no per-block headings', () => {
      expect(el.querySelectorAll('h2').length).toBe(1);
      expect(el.querySelector('h3')).toBe(null);
    });

    it('should not use h1 or h4+', () => {
      expect(el.querySelector('h1')).toBe(null);
      expect(el.querySelector('h4, h5, h6')).toBe(null);
    });
  });

  describe('blog structure', () => {
    it('should not render cards, orbs or app-photo', () => {
      expect(el.querySelector('.about-card')).toBe(null);
      expect(el.querySelector('.about-orbs')).toBe(null);
      expect(el.querySelector('.about-orb')).toBe(null);
      expect(el.querySelector('app-photo')).toBe(null);
    });

    it('should render 4 blocks inside a single article', () => {
      expect(el.querySelectorAll('article.about-article').length).toBe(1);
      expect(el.querySelectorAll('.about-article .about-block').length).toBe(4);
    });

    it('should render the paragraphs in order, plus the closing', () => {
      const paragraphs = Array.from(el.querySelectorAll('.about-article p')).map(
        (p) => p.textContent?.trim()
      );
      expect(paragraphs).toEqual([
        'Párrafo 1',
        'Línea A\nLínea B',
        'Segundo párrafo',
        'Escalar paso a paso y sin prisa',
        'Párrafo 4',
        'Cierre con azul'
      ]);
    });

    it('should mark the first paragraph as lead and the last as closing', () => {
      const paragraphs = el.querySelectorAll('.about-article p');
      expect(paragraphs[0].classList.contains('about-lead')).toBe(true);
      expect(paragraphs[paragraphs.length - 1].classList.contains('about-closing')).toBe(true);
      expect(el.querySelectorAll('.about-lead').length).toBe(1);
      expect(el.querySelectorAll('.about-closing').length).toBe(1);
    });
  });

  describe('figures', () => {
    it('should render 4 figures, each placed before its paragraph(s) inside its block', () => {
      const blocks = el.querySelectorAll('.about-block');
      expect(el.querySelectorAll('figure.about-figure').length).toBe(4);
      blocks.forEach((block) => {
        const tags = Array.from(block.children).map((c) => c.tagName.toLowerCase());
        expect(tags[0]).toBe('figure');
        expect(tags.slice(1).every((t) => t === 'p')).toBe(true);
        expect(tags.length).toBeGreaterThan(1);
      });
    });

    it('should alternate figures left/right (zig-zag)', () => {
      const figures = el.querySelectorAll('figure.about-figure');
      expect(figures[0].classList.contains('about-figure--left')).toBe(true);
      expect(figures[1].classList.contains('about-figure--right')).toBe(true);
      expect(figures[2].classList.contains('about-figure--left')).toBe(true);
      expect(figures[3].classList.contains('about-figure--right')).toBe(true);
    });

    it('should render each image with 480/960 avif srcset, alt and lazy loading', () => {
      const bases = ['me_professional', 'me_reflection', 'me_music', 'me_laugh'];
      const imgs = el.querySelectorAll<HTMLImageElement>('figure.about-figure img');
      expect(imgs.length).toBe(4);
      imgs.forEach((img, i) => {
        expect(img.getAttribute('src')).toBe(`assets/images/photos/${bases[i]}-480.avif`);
        expect(img.getAttribute('srcset')).toBe(
          `assets/images/photos/${bases[i]}-480.avif 480w, assets/images/photos/${bases[i]}-960.avif 960w`
        );
        expect(img.getAttribute('alt')).toBe(`Alt ${i + 1}`);
        expect(img.getAttribute('loading')).toBe('lazy');
        expect(img.getAttribute('width')).toBe('480');
        expect(img.getAttribute('height')).toBe('288');
      });
    });

    it('should render only the image inside each figure (no figcaption)', () => {
      el.querySelectorAll('figure.about-figure').forEach((figure) => {
        const children = Array.from(figure.children).map((c) => c.tagName.toLowerCase());
        expect(children).toEqual(['img']);
      });
    });
  });

  describe('highlighted words (**marker**)', () => {
    const highlights = () =>
      Array.from(el.querySelectorAll<HTMLElement>('.about-article p app-highlight-text .highlight-text__mark'));

    it('should wrap each **marked** word in the shared highlight mark without the asterisks', () => {
      expect(highlights().map((h) => h.textContent)).toEqual(['B', 'paso a paso', 'azul']);
      expect(el.querySelector('.about-article')?.textContent).not.toContain('**');
    });

    it('should not add extra whitespace around the highlighted word', () => {
      const p = el.querySelectorAll('.about-block')[2].querySelector('p');
      expect(p?.textContent).toBe('Escalar paso a paso y sin prisa');
      expect(p?.querySelector('.highlight-text__mark')?.textContent).toBe('paso a paso');
    });

    it('should highlight inside multi-line paragraphs and in the closing paragraph', () => {
      const multi = el.querySelectorAll('.about-block')[1].querySelector('p');
      expect(multi?.textContent).toBe('Línea A\nLínea B');
      expect(multi?.querySelector('.highlight-text__mark')?.textContent).toBe('B');
      expect(el.querySelector('.about-closing .highlight-text__mark')?.textContent).toBe('azul');
    });

    it('should paint highlighted words with the palette cyan (same as the title highlight)', () => {
      const titleColor = getComputedStyle(
        el.querySelector('.about-title .highlight-text__mark') as HTMLElement
      ).color;
      expect(highlights().length).toBeGreaterThan(0);
      highlights().forEach((h) => expect(getComputedStyle(h).color).toBe(titleColor));
    });
  });

  describe('multi-line paragraphs', () => {
    it('should split a blank-line-separated string into several <p> in the same block', () => {
      const block = el.querySelectorAll('.about-block')[1];
      const ps = Array.from(block.querySelectorAll('p')).map((p) => p.textContent);
      expect(ps).toEqual(['Línea A\nLínea B', 'Segundo párrafo']);
    });

    it('should keep the lead class only on the very first paragraph', () => {
      expect(el.querySelectorAll('.about-lead').length).toBe(1);
    });

    it('should preserve single line breaks visually (white-space: pre-line)', () => {
      const p = el.querySelectorAll('.about-block')[1].querySelector('p') as HTMLElement;
      expect(getComputedStyle(p).whiteSpace).toBe('pre-line');
    });
  });
});
