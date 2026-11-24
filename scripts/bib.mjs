// a small reader for the publications.bib of the CV repository. it knows the fields and the LaTeX that
// file uses, not all of BibTeX: brace and quote values, protective braces, a few accent and text
// macros, and the biblatex `author+an = {N=me}` annotation that marks Jannik's position in the authors

// parseBib returns one { type, key, fields } per @entry, with the field names in lower case
export function parseBib(text) {
  // a line comment starts with %, a \% inside a value is kept
  const source = text
    .split('\n')
    .map((line) => line.replace(/(^|[^\\])%.*$/, '$1'))
    .join('\n');
  const entries = [];
  const start = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
  let match;
  while ((match = start.exec(source))) {
    const [, type, key] = match;
    if (/^(comment|preamble|string)$/i.test(type)) continue;
    const fields = {};
    let i = start.lastIndex;
    for (;;) {
      while (i < source.length && /[\s,]/.test(source[i])) i += 1;
      if (i >= source.length || source[i] === '}') break;
      const name = source.slice(i).match(/^([\w+:-]+)\s*=\s*/);
      if (!name) throw new Error(`bib: cannot read a field of ${key} near "${source.slice(i, i + 30)}"`);
      i += name[0].length;
      let value;
      if (source[i] === '{' || source[i] === '"') {
        const close = source[i] === '{' ? '}' : '"';
        let depth = 0;
        let j = i;
        for (; j < source.length; j += 1) {
          const c = source[j];
          if (c === '\\') {
            j += 1;
            continue;
          }
          if (c === '{') depth += 1;
          else if (c === '}') depth -= 1;
          if (close === '}' ? depth === 0 : c === '"' && j > i && depth === 0) break;
        }
        value = source.slice(i + 1, j);
        i = j + 1;
      } else {
        const bare = source.slice(i).match(/^[^,}\s]+/)?.[0] ?? '';
        value = bare;
        i += bare.length;
      }
      fields[name[1].toLowerCase()] = value.replace(/\s+/g, ' ').trim();
    }
    start.lastIndex = i;
    entries.push({ type: type.toLowerCase(), key, fields });
  }
  return entries;
}

const accents = { '"': '̈', "'": '́', '`': '̀', '^': '̂', '~': '̃', c: '̧' };

// latexToText turns the LaTeX of a field into plain Unicode text
export function latexToText(value) {
  return value
    .replace(/\\(["'`^~])\{?([A-Za-z])\}?/g, (_, mark, letter) => (letter + accents[mark]).normalize('NFC'))
    .replace(/\\c\{([A-Za-z])\}/g, (_, letter) => (letter + accents.c).normalize('NFC'))
    .replace(/\\ss\{?\}?/g, 'ß')
    .replace(/\\(?:textbf|textit|emph|textsc|mbox|url)\{([^{}]*)\}/g, '$1')
    .replace(/\\([&%$#_{}])/g, '$1')
    .replace(/\\ /g, ' ')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/~/g, ' ')
    .replace(/[{}]/g, '')
    // \s would also fold the no-break space of a ~ into a plain space
    .replace(/[ \t\r\n]+/g, ' ')
    .trim();
}

// "Graebner, Jannik" is "Jannik Graebner", and a name without a comma stays as it is
export function formatName(name) {
  const [last, first] = name.split(',').map((part) => part.trim());
  return first ? `${first} ${last}` : last;
}

// the 1-based positions that `author+an` marks as `me`, e.g. "1=me" or "2=me;4=corresponding"
function mePositions(annotation = '') {
  return new Set(
    annotation
      .split(';')
      .map((part) => part.trim().match(/^(\d+)\s*=\s*(.+)$/))
      .filter((m) => m && m[2].split(',').map((s) => s.trim()).includes('me'))
      .map((m) => Number(m[1])),
  );
}

const kinds = ['journal', 'review', 'conference'];

// toPublication turns one entry into the object the pages read
export function toPublication({ type, key, fields }) {
  const keywords = (fields.keywords ?? '').split(',').map((k) => k.trim());
  const kind = kinds.find((k) => keywords.includes(k));
  if (!kind) throw new Error(`bib: ${key} has none of the keywords ${kinds.join(', ')}`);
  const me = mePositions(fields['author+an']);
  const authors = (fields.author ?? '')
    .split(/\s+and\s+/)
    .filter(Boolean)
    .map((name, i) => ({ name: formatName(latexToText(name)), me: me.has(i + 1) }));
  const year = Number(fields.year);
  const month = fields.month ? Number(fields.month) : null;
  const text = (field) => (fields[field] ? latexToText(fields[field]) : null);

  let venue;
  if (type === 'article') {
    venue = [text('journal'), fields.volume && `vol. ${fields.volume}`, fields.eid && `art. ${fields.eid}`, fields.pages && `pp. ${text('pages')}`]
      .filter(Boolean)
      .join(', ');
  } else if (type === 'inproceedings') {
    venue = [text('booktitle'), text('venue')].filter(Boolean).join(', ');
  } else {
    venue = text('note') ?? text('howpublished') ?? '';
  }

  const links = [];
  if (fields.doi) links.push({ label: 'DOI', url: `https://doi.org/${fields.doi}` });
  if (fields.eprint && (fields.eprinttype ?? fields.archiveprefix ?? '').toLowerCase() === 'arxiv') {
    links.push({ label: 'arXiv', url: `https://arxiv.org/abs/${fields.eprint}` });
  }
  if (fields.url) links.push({ label: 'link', url: fields.url });

  return {
    key,
    kind,
    selected: keywords.includes('selected'),
    title: text('title'),
    authors,
    venue,
    // the paper number of a conference paper; an unpublished entry already used its note as the venue
    note: type === 'unpublished' ? null : text('note'),
    year,
    month,
    date: `${year}-${String(month ?? 1).padStart(2, '0')}-01`,
    status: kind === 'review' ? 'submitted' : text('pubstate'),
    award: text('addendum'),
    links,
  };
}

// readPublications parses the file and orders it as the publications page shows it: journal
// articles, then submitted manuscripts, then conference papers, each newest first
export function readPublications(text) {
  return parseBib(text)
    .map(toPublication)
    .map((pub, i) => ({ pub, i }))
    .sort((a, b) => kinds.indexOf(a.pub.kind) - kinds.indexOf(b.pub.kind) || b.pub.date.localeCompare(a.pub.date) || a.i - b.i)
    .map(({ pub }) => pub);
}
