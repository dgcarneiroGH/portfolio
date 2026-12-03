import { ParagraphsPipe } from './paragraphs.pipe';

describe('ParagraphsPipe', () => {
  const pipe = new ParagraphsPipe();

  it('should return an empty array for empty, null or undefined', () => {
    expect(pipe.transform('')).toEqual([]);
    expect(pipe.transform(null)).toEqual([]);
    expect(pipe.transform(undefined)).toEqual([]);
  });

  it('should return a single paragraph when there is no blank line', () => {
    expect(pipe.transform('Hola mundo')).toEqual(['Hola mundo']);
  });

  it('should split paragraphs on blank lines', () => {
    expect(pipe.transform('Uno\n\nDos\n\nTres')).toEqual(['Uno', 'Dos', 'Tres']);
  });

  it('should keep single line breaks inside a paragraph', () => {
    expect(pipe.transform('Línea A\nLínea B\n\nOtro')).toEqual(['Línea A\nLínea B', 'Otro']);
  });

  it('should treat 3+ consecutive newlines as one paragraph break', () => {
    expect(pipe.transform('Uno\n\n\n\nDos')).toEqual(['Uno', 'Dos']);
  });

  it('should normalise CRLF and CR line endings', () => {
    expect(pipe.transform('Uno\r\n\r\nDos\rtres')).toEqual(['Uno', 'Dos\ntres']);
  });

  it('should trim leading/trailing whitespace and drop empty paragraphs', () => {
    expect(pipe.transform('\n  Uno  \n\n   \n\nDos\n')).toEqual(['Uno', 'Dos']);
  });
});
