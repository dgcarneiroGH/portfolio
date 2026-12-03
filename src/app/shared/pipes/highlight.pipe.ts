import { Pipe, PipeTransform } from '@angular/core';

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/** `**texto**` en una misma línea; `.` no cruza saltos de línea. */
const MARKER_RE = /\*\*(.+?)\*\*/g;

/**
 * Convierte un texto con marcadores `**palabra**` en segmentos
 * `{ text, highlighted }` para pintarlos con `@for` (sin `innerHTML`).
 * - Un marcador sin cerrar o vacío (`****`) se deja como texto literal.
 * - Un marcador no cruza saltos de línea.
 * - No emite segmentos vacíos.
 */
@Pipe({ name: 'highlight', standalone: true, pure: true })
export class HighlightPipe implements PipeTransform {
  transform(value: string | null | undefined): HighlightSegment[] {
    if (!value) return [];
    const segments: HighlightSegment[] = [];
    let last = 0;
    for (const match of value.matchAll(MARKER_RE)) {
      if (match.index > last) {
        segments.push({ text: value.slice(last, match.index), highlighted: false });
      }
      segments.push({ text: match[1], highlighted: true });
      last = match.index + match[0].length;
    }
    if (last < value.length) {
      segments.push({ text: value.slice(last), highlighted: false });
    }
    return segments;
  }
}
