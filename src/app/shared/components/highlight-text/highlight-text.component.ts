import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HighlightPipe } from '../../pipes/highlight.pipe';

export type HighlightVariant = 'default' | 'angular' | 'n8n';

/**
 * Pinta un texto con marcadores `**palabra**` resaltando lo marcado.
 * Es la única fuente del color de resaltado de la app: úsalo dentro del
 * h1/h2/p del componente padre, que pone tipografía y tamaño.
 *
 *   <h2 class="x-title"><app-highlight-text [text]="'X.TITLE' | translate" /></h2>
 */
@Component({
  selector: 'app-highlight-text',
  standalone: true,
  imports: [HighlightPipe],
  templateUrl: './highlight-text.component.html',
  styleUrl: './highlight-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.highlight-text--angular]': "variant() === 'angular'",
    '[class.highlight-text--n8n]': "variant() === 'n8n'"
  }
})
export class HighlightTextComponent {
  readonly text = input<string | null | undefined>('');
  readonly variant = input<HighlightVariant>('default');
}
