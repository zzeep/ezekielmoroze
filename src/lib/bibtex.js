// A small BibTeX reader: enough for entries exported by journals, Zotero,
// Google Scholar and doi.org, with the common LaTeX accents turned into text.

const ACCENTS = {
  '`': '\u0300', "'": '\u0301', '^': '\u0302', '~': '\u0303', '"': '\u0308',
  '=': '\u0304', '.': '\u0307', c: '\u0327', v: '\u030C', u: '\u0306', H: '\u030B', k: '\u0328', r: '\u030A',
};
const SYMBOLS = { ss: 'ß', o: 'ø', O: 'Ø', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', l: 'ł', L: 'Ł', i: 'i', j: 'j' };

export function clean(value) {
  return value
    .replace(/\\([`'^~"=.])\s*\{?\\?([A-Za-z])\}?/g, (_, a, ch) => (ch + ACCENTS[a]).normalize('NFC'))
    .replace(/\\([cvuHkr])\s*\{\\?([A-Za-z])\}/g, (_, a, ch) => (ch + ACCENTS[a]).normalize('NFC'))
    .replace(/\\([cvuHkr])\s+([A-Za-z])/g, (_, a, ch) => (ch + ACCENTS[a]).normalize('NFC'))
    .replace(/\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i|j)(?![A-Za-z])\s*/g, (_, s) => SYMBOLS[s])
    .replace(/\\(?:emph|textit|textbf|textsc|mathrm|text)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\([&%$#_{}])/g, '$1')
    .replace(/---/g, '\u2014')
    .replace(/--/g, '\u2013')
    .replace(/(^|[^\\])~/g, '$1\u00A0')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseBibtex(source) {
  const entries = [];
  let at = 0;
  const lineOf = (i) => source.slice(0, i).split('\n').length;

  // An "@" only starts an entry when it opens a line.
  const start = /^[ \t]*@(\w+)\s*\{/gm;
  while (true) {
    start.lastIndex = at;
    const match = start.exec(source);
    if (!match) break;
    const type = match[1].toLowerCase();
    const open = start.lastIndex;

    let depth = 1;
    let i = open;
    for (; i < source.length && depth > 0; i++) {
      if (source[i] === '\\') i++;
      else if (source[i] === '{') depth++;
      else if (source[i] === '}') depth--;
    }
    if (depth > 0) {
      throw new Error(`publications.bib, line ${lineOf(match.index)}: this entry has an opening { with no closing }.`);
    }
    at = i;
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;

    const body = source.slice(open, i - 1);
    const comma = body.indexOf(',');
    const key = (comma < 0 ? body : body.slice(0, comma)).trim();
    const fields = comma < 0 ? {} : readFields(body.slice(comma + 1), key);
    entries.push({ type, key, fields, line: lineOf(match.index), raw: source.slice(match.index, i).trim() });
  }
  return entries;
}

function readFields(body, key) {
  const fields = {};
  let i = 0;
  while (i < body.length) {
    const name = /[\s,]*([\w-]+)\s*=\s*/y;
    name.lastIndex = i;
    const match = name.exec(body);
    if (!match) {
      if (/^[\s,]*$/.test(body.slice(i))) break;
      throw new Error(
        `publications.bib, entry "${key}": could not read near "${body.slice(i).trim().slice(0, 40)}". Check for a missing comma or closing brace just before it.`,
      );
    }
    i = name.lastIndex;
    let value = '';
    if (body[i] === '{') {
      let depth = 1;
      const from = ++i;
      for (; i < body.length && depth > 0; i++) {
        if (body[i] === '\\') i++;
        else if (body[i] === '{') depth++;
        else if (body[i] === '}') depth--;
      }
      value = body.slice(from, i - 1);
    } else if (body[i] === '"') {
      let depth = 0;
      const from = ++i;
      for (; i < body.length && !(body[i] === '"' && depth === 0); i++) {
        if (body[i] === '\\') i++;
        else if (body[i] === '{') depth++;
        else if (body[i] === '}') depth--;
      }
      value = body.slice(from, i++);
    } else {
      const from = i;
      while (i < body.length && body[i] !== ',' && body[i] !== '\n') i++;
      value = body.slice(from, i);
    }
    fields[match[1].toLowerCase()] = value.trim();
  }
  return fields;
}

export function parseAuthors(value) {
  return value
    .replace(/\s+/g, ' ')
    .split(/ and (?![^{]*\})/)
    .map((person) => {
      if (/^others$/i.test(person.trim())) return { family: 'et al.', given: '' };
      if (/^\{.*\}$/.test(person.trim())) return { family: clean(person), given: '' };
      const [family, given, last] = person.split(',').map(clean);
      if (last !== undefined) return { family: `${family} ${given}`, given: last };
      if (given !== undefined) return { family, given };
      const words = clean(person).split(' ');
      return { family: words.pop() ?? '', given: words.join(' ') };
    });
}

export const initials = (given) =>
  given
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.split('-').filter(Boolean).map((p) => p[0].toUpperCase()).join(''))
    .join('');
