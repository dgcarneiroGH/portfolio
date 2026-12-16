import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { SanityService } from '../../../core/services/sanity.service';
import { HighlightTextComponent } from '../../../shared/components/highlight-text/highlight-text.component';
import { ReviewCardComponent } from './review-card/review-card.component';
import { ReviewsFormComponent } from './reviews-form/reviews-form.component';

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [TranslateModule, HighlightTextComponent, ReviewCardComponent, ReviewsFormComponent],
  templateUrl: './reviews.component.html',
  styleUrl: './reviews.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReviewsComponent {
  private sanity = inject(SanityService);

  reviews = this.sanity.reviews;

  view = signal<'list' | 'form'>('list');

  constructor() {
    void this.sanity.loadReviews();
  }

  openForm(): void {
    this.view.set('form');
  }

  backToList(): void {
    this.view.set('list');
  }
}
