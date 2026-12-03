import { HighlightPipe } from './highlight.pipe';

describe('HighlightPipe', () => {
  const pipe = new HighlightPipe();

  it('should return an empty array for empty, null or undefined', () => {
    expect(pipe.transform('')).toEqual([]);
    expect(pipe.transform(null)).toEqual([]);
    expect(pipe.transform(undefined)).toEqual([]);
  });

  it('should return a single non-highlighted segment when there is no marker', () => {
    expect(pipe.transform('Hola mundo')).toEqual([{ text: 'Hola mundo', highlighted: false }]);
  });

  it('should highlight the text between ** markers', () => {
    expect(pipe.transform('Hago webs **que funcionan** bien')).toEqual([
      { text: 'Hago webs ', highlighted: false },
      { text: 'que funcionan', highlighted: true },
      { text: ' bien', highlighted: false }
    ]);
  });

  it('should support several markers in the same text', () => {
    expect(pipe.transform('**Uno** y **dos** y tres')).toEqual([
      { text: 'Uno', highlighted: true },
      { text: ' y ', highlighted: false },
      { text: 'dos', highlighted: true },
      { text: ' y tres', highlighted: false }
    ]);
  });

  it('should support a marker at the very start and at the very end', () => {
    expect(pipe.transform('**Inicio** medio **fin**')).toEqual([
      { text: 'Inicio', highlighted: true },
      { text: ' medio ', highlighted: false },
      { text: 'fin', highlighted: true }
    ]);
  });

  it('should return a single highlighted segment when the whole text is marked', () => {
    expect(pipe.transform('**todo**')).toEqual([{ text: 'todo', highlighted: true }]);
  });

  it('should leave an unclosed ** as literal text', () => {
    expect(pipe.transform('Texto **sin cerrar')).toEqual([
      { text: 'Texto **sin cerrar', highlighted: false }
    ]);
  });

  it('should leave an empty **** as literal text', () => {
    expect(pipe.transform('a **** b')).toEqual([{ text: 'a **** b', highlighted: false }]);
  });

  it('should keep special characters inside a marker', () => {
    expect(pipe.transform('Uso **C++ & <b>** hoy')).toEqual([
      { text: 'Uso ', highlighted: false },
      { text: 'C++ & <b>', highlighted: true },
      { text: ' hoy', highlighted: false }
    ]);
  });

  it('should not let a marker cross a line break', () => {
    expect(pipe.transform('**abre\ncierra**')).toEqual([
      { text: '**abre\ncierra**', highlighted: false }
    ]);
  });

  it('should preserve single line breaks outside and between markers', () => {
    expect(pipe.transform('Línea A\nLínea **B**')).toEqual([
      { text: 'Línea A\nLínea ', highlighted: false },
      { text: 'B', highlighted: true }
    ]);
  });
});
