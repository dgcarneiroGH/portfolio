import es from '../../assets/i18n/es-ES.json';
import en from '../../assets/i18n/en-US.json';

/**
 * Contrato del resaltado de palabras clave en las traducciones:
 * se marca con `**palabra**` dentro de una sola clave (ver HighlightTextComponent),
 * nunca partiendo la frase en claves TITLE + TITLE_HIGHLIGHT.
 */

interface Dict {
  [key: string]: string | Dict;
}

const flatten = (dict: Dict, prefix = ''): Record<string, string> =>
  Object.entries(dict).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') acc[path] = value;
    else Object.assign(acc, flatten(value, path));
    return acc;
  }, {});

const countMarkers = (value: string): number => (value.match(/\*\*(.+?)\*\*/g) ?? []).length;

const marked = (value: string): string[] =>
  Array.from(value.matchAll(/\*\*(.+?)\*\*/g), (match) => match[1]);

/** Párrafos de About en orden de lectura. */
const ABOUT_READING_ORDER = [
  'ABOUT.PARAGRAPH_INTRO',
  'ABOUT.PARAGRAPH_SOCIAL_IMPACT',
  'ABOUT.PARAGRAPH_HOBBY_LESSONS',
  'ABOUT.PARAGRAPH_CLIENT_PARTNER',
  'ABOUT.PARAGRAPH_OFFLINE_CLOSING'
];

/**
 * Mensaje oculto de About: leyendo SOLO las palabras resaltadas, en orden,
 * se forma esta frase. Si editas los párrafos, conserva estos fragmentos.
 */
const ABOUT_HIDDEN_MESSAGE: Record<string, string[]> = {
  'es-ES': [
    'Diego',
    'busca',
    'algo más que el beneficio económico',
    'una buena causa',
    'La confianza no se pide, se construye',
    'mi compromiso contigo'
  ],
  'en-US': [
    'Diego',
    'wants',
    'something beyond financial profit',
    'a good cause',
    "Trust isn't asked for; it is built",
    'my commitment to you'
  ]
};

describe('i18n highlight consistency', () => {
  const locales = { 'es-ES': flatten(es as Dict), 'en-US': flatten(en as Dict) };

  for (const [lang, dict] of Object.entries(locales)) {
    it(`${lang}: should not split titles into *_HIGHLIGHT keys`, () => {
      const split = Object.keys(dict).filter((key) => /HIGHLIGHT$/.test(key));
      expect(split).withContext('usa **palabra** en la propia clave').toEqual([]);
    });

    it(`${lang}: should only contain balanced ** markers`, () => {
      const unbalanced = Object.entries(dict)
        .filter(([, value]) => (value.match(/\*\*/g) ?? []).length % 2 !== 0)
        .map(([key]) => key);
      expect(unbalanced).withContext('marcadores ** sin cerrar').toEqual([]);
    });

    it(`${lang}: About highlights should spell the hidden message in reading order`, () => {
      const fragments = ABOUT_READING_ORDER.flatMap((key) => marked(dict[key] ?? ''));
      expect(fragments).toEqual(ABOUT_HIDDEN_MESSAGE[lang]);
    });
  }

  it('should highlight the same number of fragments in es-ES and en-US', () => {
    const mismatches = Object.keys(locales['es-ES'])
      .filter((key) => key in locales['en-US'])
      .filter(
        (key) =>
          countMarkers(locales['es-ES'][key]) !== countMarkers(locales['en-US'][key])
      );
    expect(mismatches).withContext('un idioma resalta y el otro no').toEqual([]);
  });
});
