import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { HighlightTextComponent } from '../../../shared/components/highlight-text/highlight-text.component';
import { ParagraphsPipe } from '../../../shared/pipes/paragraphs.pipe';
import { ABOUT_BLOCKS, ABOUT_CLOSING_KEY } from '../constants/about.constants';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [TranslateModule, ParagraphsPipe, HighlightTextComponent],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AboutComponent {
  protected readonly blocks = ABOUT_BLOCKS;
  protected readonly closingKey = ABOUT_CLOSING_KEY;
}
