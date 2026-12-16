import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateLoader, TranslateModule, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SanityService } from '../../../core/services/sanity.service';
import { Review } from '../interfaces/review.interface';
import { ReviewsService } from '../services/reviews.service';
import { ReviewCardComponent } from './review-card/review-card.component';
import { ReviewsFormComponent } from './reviews-form/reviews-form.component';
import { ReviewsComponent } from './reviews.component';

const mockLoader = {
  getTranslation: () =>
    of({
      'REVIEWS.SECTION_TITLE': '**Reseñas**',
      'REVIEWS.LEAVE_REVIEW': 'Dejar reseña',
      'REVIEWS.RATING_ARIA': '{{count}} de 5 estrellas'
    })
};

// Reseñas de prueba servidas por el SanityService mockeado. Con el
// listado vacío, el componente no renderiza nada (la sección se oculta).
const MOCK_REVIEWS = [
  { fullName: 'Ana G.', message: 'Excelente trabajo', rating: 5 },
  { fullName: 'Luis P.', message: 'Muy profesional', rating: 4 }
];

describe('ReviewsComponent', () => {
  let component: ReviewsComponent;
  let fixture: ComponentFixture<ReviewsComponent>;
  let reviewsServiceSpy: jasmine.SpyObj<ReviewsService>;
  let reviews: WritableSignal<Review[]>;
  let loadReviews: jasmine.Spy;
  beforeEach(async () => {
    reviews = signal<Review[]>([]);
    loadReviews = jasmine.createSpy('loadReviews').and.resolveTo();
    reviewsServiceSpy = jasmine.createSpyObj('ReviewsService', ['sendReview']);
    reviewsServiceSpy.sendReview.and.returnValue(of({ success: true }));

    await TestBed.configureTestingModule({
      imports: [
        ReviewsComponent,
        TranslateModule.forRoot({ loader: { provide: TranslateLoader, useValue: mockLoader } })
      ],
      providers: [
        { provide: ReviewsService, useValue: reviewsServiceSpy },
        { provide: SanityService, useValue: { reviews, loadReviews } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('pide las reseñas a Sanity al crearse', () => {
    expect(loadReviews).toHaveBeenCalledTimes(1);
  });

  it('oculta la sección por completo cuando no hay reseñas', () => {
    // Sin reseñas no se renderiza nada: ni header con CTA ni empty state.
    reviews.set([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('section.reviews')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.leave-review-btn')).toBeFalsy();
    expect(fixture.debugElement.queryAll(By.directive(ReviewCardComponent)).length).toBe(0);
  });

  it('la section raíz no lleva id: el ancla lo pone el envoltorio del one-pager', () => {
    // Con el listado vacío no hay sección: hay que darle reseñas.
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    const rootSection = fixture.nativeElement.querySelector('section.reviews');
    expect(rootSection).toBeTruthy();
    expect(rootSection.id).toBe('');
  });

  it('muestra el título visible y etiqueta la sección con él', () => {
    TestBed.inject(TranslateService).use('es-ES');
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    const title = fixture.nativeElement.querySelector('#reviews-title') as HTMLElement;
    expect(title.textContent?.trim()).toBe('Reseñas');
    expect(title.classList).not.toContain('sr-only');
    expect(
      fixture.nativeElement.querySelector('section.reviews').getAttribute('aria-labelledby')
    ).toBe('reviews-title');
  });

  it('should render a review card per provided review', () => {
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    const cards = fixture.debugElement.queryAll(By.directive(ReviewCardComponent));
    expect(cards.length).toBe(component.reviews().length);
    expect(cards.length).toBeGreaterThan(0);
  });

  it('should show the form when the header pill is clicked', () => {
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    const pill = fixture.nativeElement.querySelector('.leave-review-btn') as HTMLButtonElement;
    pill.click();
    fixture.detectChanges();

    const formEl = fixture.debugElement.query(By.directive(ReviewsFormComponent));
    expect(formEl).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.reviews-grid')).toBeFalsy();
  });

  it('should return to the list view when the form emits finished', () => {
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    component.openForm();
    fixture.detectChanges();

    const formComponent = fixture.debugElement.query(
      By.directive(ReviewsFormComponent)
    ).componentInstance as ReviewsFormComponent;
    formComponent.finished.emit();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(ReviewsFormComponent))).toBeFalsy();
    expect(fixture.debugElement.queryAll(By.directive(ReviewCardComponent)).length).toBe(
      component.reviews().length
    );
  });

  it('should hide the header pill while the form is open', () => {
    reviews.set(MOCK_REVIEWS);
    fixture.detectChanges();

    component.openForm();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.leave-review-btn')).toBeFalsy();
  });
});
