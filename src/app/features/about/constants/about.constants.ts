export interface AboutBlock {
  /** Base del nombre de fichero en assets/images/photos (sin sufijo de tamaño). */
  readonly imgBase: string;
  readonly paragraphKey: string;
  readonly captionKey: string;
  readonly altKey: string;
  /** Lado en el que flota la foto (zig-zag del artículo). */
  readonly side: 'left' | 'right';
}

export const ABOUT_BLOCKS: readonly AboutBlock[] = [
  {
    imgBase: 'me_professional',
    paragraphKey: 'ABOUT.PARAGRAPH_INTRO',
    captionKey: 'ABOUT.CAPTION_PROFESSIONAL',
    altKey: 'ABOUT.PHOTO_ALT_PROFESSIONAL',
    side: 'left'
  },
  {
    imgBase: 'me_reflection',
    paragraphKey: 'ABOUT.PARAGRAPH_SOCIAL_IMPACT',
    captionKey: 'ABOUT.CAPTION_REFLECTION',
    altKey: 'ABOUT.PHOTO_ALT_REFLECTION',
    side: 'right'
  },
  {
    imgBase: 'me_music',
    paragraphKey: 'ABOUT.PARAGRAPH_HOBBY_LESSONS',
    captionKey: 'ABOUT.CAPTION_RHYTHM',
    altKey: 'ABOUT.PHOTO_ALT_MUSIC',
    side: 'left'
  },
  {
    imgBase: 'me_laugh',
    paragraphKey: 'ABOUT.PARAGRAPH_CLIENT_PARTNER',
    captionKey: 'ABOUT.CAPTION_TRUST',
    altKey: 'ABOUT.PHOTO_ALT_COLLABORATION',
    side: 'right'
  }
];

export const ABOUT_CLOSING_KEY = 'ABOUT.PARAGRAPH_OFFLINE_CLOSING';
