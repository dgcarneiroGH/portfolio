import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { SOCIAL_MEDIA_PROFILES } from '../../constants/sidebar.constants';
import { SocialMediaLinks } from '../../interfaces/sidebar.interface';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SidebarComponent {
  readonly links: readonly SocialMediaLinks[] = SOCIAL_MEDIA_PROFILES;
  // En móvil (vertical o apaisado) el dock nace cerrado: no se reserva hueco.
  readonly open = signal(
    isPlatformBrowser(inject(PLATFORM_ID)) &&
      !window.matchMedia('(max-width: 640px), (max-height: 500px)').matches
  );

  toggle(): void {
    this.open.set(!this.open());
  }
}