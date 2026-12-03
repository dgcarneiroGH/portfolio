import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HighlightTextComponent } from './highlight-text.component';

describe('HighlightTextComponent', () => {
  let fixture: ComponentFixture<HighlightTextComponent>;
  let host: HTMLElement;

  const render = (text: string | null | undefined, variant?: 'default' | 'angular' | 'n8n') => {
    fixture.componentRef.setInput('text', text);
    if (variant) fixture.componentRef.setInput('variant', variant);
    fixture.detectChanges();
  };
  const marks = () => Array.from(host.querySelectorAll<HTMLElement>('span.highlight-text__mark'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HighlightTextComponent],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    fixture = TestBed.createComponent(HighlightTextComponent);
    host = fixture.nativeElement as HTMLElement;
    document.body.appendChild(host);
  });

  afterEach(() => {
    fixture.destroy();
    host.remove();
  });

  it('should render plain text without any mark when there is no marker', () => {
    render('Casos de éxito');
    expect(marks().length).toBe(0);
    expect(host.textContent).toBe('Casos de éxito');
  });

  it('should wrap **marked** text in a span without the asterisks', () => {
    render('Casos de **éxito**');
    expect(marks().map((m) => m.textContent)).toEqual(['éxito']);
    expect(host.textContent).toBe('Casos de éxito');
  });

  it('should support markers at the start and several markers', () => {
    render('**Qué hago,** en **tres** frases.');
    expect(marks().map((m) => m.textContent)).toEqual(['Qué hago,', 'tres']);
    expect(host.textContent).toBe('Qué hago, en tres frases.');
  });

  it('should keep line breaks of the text (for pre-line parents)', () => {
    render('Línea A\nLínea **B**');
    expect(host.textContent).toBe('Línea A\nLínea B');
  });

  it('should render nothing for null, undefined or empty text', () => {
    for (const value of [null, undefined, '']) {
      render(value);
      expect(host.textContent).toBe('');
      expect(marks().length).toBe(0);
    }
  });

  it('should render inline so it inherits the parent typography', () => {
    render('**x**');
    expect(getComputedStyle(host).display).toBe('inline');
  });

  describe('variants', () => {
    it('should paint marks in the palette cyan by default', () => {
      render('a **b**');
      expect(getComputedStyle(marks()[0]).color).toBe('rgb(6, 182, 210)');
      expect(host.classList.contains('highlight-text--angular')).toBe(false);
      expect(host.classList.contains('highlight-text--n8n')).toBe(false);
    });

    for (const variant of ['angular', 'n8n'] as const) {
      it(`should apply the ${variant} brand gradient through a host class`, () => {
        render('a **b**', variant);
        expect(host.classList.contains(`highlight-text--${variant}`)).toBe(true);
        const style = getComputedStyle(marks()[0]);
        expect(style.backgroundImage).toContain('linear-gradient');
        expect(style.color).toBe('rgba(0, 0, 0, 0)');
      });
    }
  });
});
