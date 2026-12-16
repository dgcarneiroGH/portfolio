import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,

  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { Review } from '../../interfaces/review.interface';

let nextId = 0;

@Component({
  selector: 'app-review-card',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './review-card.component.html',
  styleUrl: './review-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReviewCardComponent {
  review = input.required<Review>();

  stars = [1, 2, 3, 4, 5];

  variant = computed(() => this.review().variant ?? 'teal');

  readonly messageId = `review-message-${nextId++}`;

  expanded = signal(false);
  /** true si el texto no cabe en las 4 líneas del recorte. */
  overflowing = signal(false);

  private message = viewChild.required<ElementRef<HTMLElement>>('message');
  private animation?: Animation;

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Solo en navegador: medir necesita layout. El observer cubre cambios de
    // ancho (giro, resize) y de alto del texto recortado (carga de fuentes).
    afterNextRender(() => {
      this.measure();
      if (typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.message().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    afterRenderEffect(() => {
      this.review();
      this.measure();
    });
  }

  isLit(star: number): boolean {
    return this.review().rating >= star;
  }

  measure(): void {
    // Expandida no hay recorte que medir; durante la animación, tampoco.
    if (this.expanded() || this.animation) return;
    const el = this.message().nativeElement;
    this.overflowing.set(el.scrollHeight > el.clientHeight + 1);
  }

  toggle(): void {
    const el = this.message().nativeElement;
    this.animation?.cancel();
    const from = el.getBoundingClientRect().height;
    const opening = !this.expanded();

    // La clase se aplica ya para poder medir la altura de destino.
    el.classList.toggle('is-clamped', !opening);
    const to = el.getBoundingClientRect().height;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof el.animate !== 'function' || from === to) {
      this.expanded.set(opening);
      return;
    }

    // Al cerrar, el recorte se pone al terminar: si no, el texto desaparecería
    // antes de que la tarjeta encoja.
    el.classList.remove('is-clamped');
    el.style.overflow = 'hidden';
    if (opening) this.expanded.set(true);

    const animation = el.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      { duration: 280, easing: 'ease' }
    );
    this.animation = animation;

    const settle = () => {
      el.style.overflow = '';
      if (this.animation === animation) this.animation = undefined;
    };
    animation.oncancel = settle;
    animation.onfinish = () => {
      settle();
      if (!opening) {
        el.classList.add('is-clamped');
        this.expanded.set(false);
      }
    };
  }
}
