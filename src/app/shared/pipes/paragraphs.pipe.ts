import { Pipe, PipeTransform } from '@angular/core';

/**
 * Divide un texto multilínea en párrafos.
 * - Una o más líneas en blanco (\n\n) separan párrafos.
 * - Los saltos simples (\n) se conservan dentro del párrafo; para verlos hay
 *   que renderizarlo con `white-space: pre-line`.
 * Normaliza CRLF/CR, recorta los extremos y descarta párrafos vacíos.
 */
@Pipe({ name: 'paragraphs', standalone: true, pure: true })
export class ParagraphsPipe implements PipeTransform {
  transform(value: string | null | undefined): string[] {
    if (!value) return [];
    return value
      .replace(/\r\n?/g, '\n')
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph.length > 0);
  }
}
