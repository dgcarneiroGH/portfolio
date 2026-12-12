import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  InjectionToken,
  Injector,
  PLATFORM_ID,
  TransferState,
  afterNextRender,
  inject,
  makeStateKey,
  signal
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationSkipped, Router } from '@angular/router';
import { filter, fromEvent } from 'rxjs';
import { SectionsNavService } from '../../../../core/services/sections-nav.service';
import { ContactComponent } from '../../../contact/components/contact.component';
import { DifferentiationRadarComponent } from '../../../differentiation-radar/differentiation-radar.component';
import { HomeComponent } from '../../../home/components/home.component';
import { ReviewsComponent } from '../../../reviews/components/reviews.component';
import { ServicesComponent } from '../../../services/services.component';
import { SuccessCasesComponent } from '../../../success-cases/components/success-cases/success-cases.component';
import { SECTIONS, SectionId, isSectionId } from '../../constants/sections.constants';

/** Ejecuta `task` cuando el navegador esté libre; devuelve su cancelación. */
export type IdleScheduler = (task: () => void) => () => void;

export const IDLE_SCHEDULER = new InjectionToken<IdleScheduler>('IDLE_SCHEDULER', {
  providedIn: 'root',
  factory: () => (task) => {
    // Safari no implementa requestIdleCallback.
    if (typeof window.requestIdleCallback !== 'function') {
      const timer = window.setTimeout(task, 50);
      return () => window.clearTimeout(timer);
    }
    const handle = window.requestIdleCallback(task, { timeout: 1000 });
    return () => window.cancelIdleCallback(handle);
  }
});

/** Envoltorios de la plantilla (home incluida). */
const SECTION_COUNT = 6;

/** Marca que el HTML recibido ya trae todas las secciones. */
const PRERENDERED = makeStateKey<boolean>('one-pager-prerendered');

/**
 * Página única (one-pager) del portfolio: apila las 5 secciones en orden
 * (home → services → success-cases → reviews → contact) para poder recorrerlas
 * scrolleando. El scroll-spy (SectionsNavService) sincroniza la URL con la
 * sección visible y el navbar refleja la sección activa vía routerLinkActive.
 *
 * Montaje progresivo: home se pinta primero y el resto se monta de una en una
 * en tiempos libres, para no bloquear el arranque con una sola tarea larga. Los
 * envoltorios con id existen desde el principio. Si hay que hacer scroll a otra
 * sección (deep link o navegación) se montan todas antes. Al prerenderizar (y
 * al hidratar ese HTML) también van todas, para que estén en el documento.
 *
 * Scroll a sección:
 * - Deep link / primera activación → instantáneo (el usuario pidió ese punto).
 * - Navegación de usuario (navbar, CTA) → suave.
 * - Back/forward del navegador → instantáneo.
 * - Navegación originada por el spy → sin scroll (solo URL).
 */
@Component({
  selector: 'app-sections-page',
  standalone: true,
  imports: [
    HomeComponent,
    DifferentiationRadarComponent,
    ServicesComponent,
    SuccessCasesComponent,
    ReviewsComponent,
    ContactComponent
  ],
  templateUrl: './sections-page.component.html',
  styleUrl: './sections-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SectionsPageComponent {
  private readonly _nav = inject(SectionsNavService);
  private readonly _router = inject(Router);
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _injector = inject(Injector);
  private readonly _schedule = inject(IDLE_SCHEDULER);

  /** Secciones montadas, en orden de plantilla. */
  protected readonly mounted = signal(1);

  private _cancelIdle: (() => void) | null = null;
  private readonly _isServer = isPlatformServer(inject(PLATFORM_ID));
  private readonly _transferState = inject(TransferState);

  /** La activación inicial (scroll desde la URL) ya se gestionó. */
  private readonly _initialized = signal(false);

  /** popstate pendiente: la próxima navegación es back/forward del navegador. */
  private _popstatePending = false;

  /** Secciones que intersectan la banda de detección (35%–45% del viewport). */
  private readonly _visibleSections = new Map<SectionId, boolean>();

  private _observer?: IntersectionObserver;

  constructor() {
    // Deep link: todo montado desde el primer render, para que el scroll caiga
    // en su posición definitiva.
    const target = this._nav.sectionFromUrl(this._router.url);
    const prerendered = this._transferState.get(PRERENDERED, false);
    if (this._isServer || prerendered || (target && target !== 'home')) {
      this.mounted.set(SECTION_COUNT);
    }
    if (this._isServer) {
      this._transferState.set(PRERENDERED, true);
    } else {
      // Solo vale para la hidratación: después se vuelve al montaje progresivo.
      this._transferState.remove(PRERENDERED);
    }

    afterNextRender(() => {
      // Deep link / primera activación: scroll instantáneo ANTES de observar
      // la sección. Las entregas del IntersectionObserver son asíncronas
      // (pasos de rendering), así que su callback inicial llega siempre con
      // el scroll ya aplicado y la señal ya sincronizada con la URL: el deep
      // link no puede ser sobrescrito por el spy.
      const initial = this._nav.sectionFromUrl(this._router.url);
      if (initial) {
        this._nav.setActiveFromUrl(this._router.url);
        this._nav.scrollTo(initial, 'auto');
      }

      this._observer = new IntersectionObserver(
        (entries) => this._onIntersection(entries),
        { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
      );
      for (const section of SECTIONS) {
        const element = document.getElementById(section.id);
        if (element) {
          this._observer.observe(element);
        }
      }

      this._initialized.set(true);
      this._mountNextWhenIdle();
    });

    // NavigationEnd + NavigationSkipped (clic en el enlace de la sección
    // actual): deciden si hay scroll a sección.
    this._router.events
      .pipe(
        filter(
          (event): event is NavigationEnd | NavigationSkipped =>
            event instanceof NavigationEnd || event instanceof NavigationSkipped
        ),
        takeUntilDestroyed(this._destroyRef)
      )
      .subscribe((event) => this._onNavigationSettled(event));

    // Back/forward del navegador: popstate se dispara antes de que el router
    // complete la navegación, así el flag ya está listo en NavigationEnd.
    if (!this._isServer) {
      fromEvent(window, 'popstate')
        .pipe(takeUntilDestroyed(this._destroyRef))
        .subscribe(() => {
          this._popstatePending = true;
        });
    }

    this._destroyRef.onDestroy(() => {
      this._observer?.disconnect();
      this._cancelIdle?.();
    });
  }

  private _onNavigationSettled(event: NavigationEnd | NavigationSkipped): void {
    if (!this._initialized()) {
      return;
    }

    // URL asentada: urlAfterRedirects en NavigationEnd, url en NavigationSkipped.
    const settledUrl = 'urlAfterRedirects' in event ? event.urlAfterRedirects : event.url;

    if (this._nav.consumeSpyNavigation(settledUrl)) {
      return;
    }

    const section = this._nav.sectionFromUrl(this._router.url);
    if (!section) {
      return;
    }

    const behavior: ScrollBehavior = this._popstatePending ? 'auto' : 'smooth';
    this._popstatePending = false;

    this._nav.setActiveFromUrl(this._router.url);

    if (section === 'home' || this.mounted() === SECTION_COUNT) {
      this._nav.scrollTo(section, behavior);
      return;
    }

    this.mounted.set(SECTION_COUNT);
    afterNextRender(() => this._nav.scrollTo(section, behavior), {
      injector: this._injector
    });
  }

  private _mountNextWhenIdle(): void {
    if (this.mounted() >= SECTION_COUNT) {
      return;
    }

    this._cancelIdle = this._schedule(() => {
      this.mounted.update((count) => Math.min(count + 1, SECTION_COUNT));
      this._mountNextWhenIdle();
    });
  }

  private _onIntersection(entries: IntersectionObserverEntry[]): void {
    for (const entry of entries) {
      const id = entry.target.id;
      if (isSectionId(id)) {
        this._visibleSections.set(id, entry.isIntersecting);
      }
    }

    // Primera sección en orden DOM que intersecta la banda: con solape en el
    // límite mantiene la sección previa (histéresis, sin parpadeos de URL).
    for (const section of SECTIONS) {
      if (this._visibleSections.get(section.id)) {
        this._nav.updateActive(section.id);
        break;
      }
    }
  }
}
