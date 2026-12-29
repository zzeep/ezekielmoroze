// Reads everything in /content and checks it, so that a typo stops the
// deployment with a plain message instead of publishing a broken page.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import bibSource from '../../content/publications.bib?raw';
import cvSource from '../../content/cv.yaml?raw';
import * as bio from '../../content/bio.md';
import { clean, initials, parseAuthors, parseBibtex } from './bibtex.js';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Turn "papers/x.pdf" into a link on this site; leave web addresses alone. */
export function link(to: string, from: string): string {
  if (/^(https?:|mailto:)/.test(to)) return to;
  const file = to.replace(/^\/?(files\/)?/, '');
  if (!fs.existsSync(path.join(process.cwd(), 'files', file))) {
    throw new Error(`${from} points to "${file}", but there is no files/${file}. Upload it, or fix the name (capital letters count).`);
  }
  return `${base}/${encodeURI(file)}`;
}

export const page = (to = '') => `${base}/${to}`;
export const hasFile = (file: string) => fs.existsSync(path.join(process.cwd(), 'files', file));

export interface Profile {
  name: string;
  role: string;
  summary: string;
  photo?: string;
  photo_alt?: string;
  email?: string;
  links?: Record<string, string>;
}

export const profile = (bio as any).frontmatter as Profile;
export const Bio = (bio as any).Content;
for (const field of ['name', 'role', 'summary'] as const) {
  if (!profile[field]) throw new Error(`content/bio.md needs a "${field}" line at the top.`);
}
export const profileLinks = Object.entries(profile.links ?? {}).filter(([, url]) => url);

/** The role as it reads after a comma: "First-year" becomes "first-year", "PhD" stays. */
export const roleInline = /^[A-Z][a-z]/.test(profile.role) && !profile.role.startsWith('PhD') ? profile.role[0].toLowerCase() + profile.role.slice(1) : profile.role;

const mySurname = profile.name.split(' ').pop()!;

export interface Publication {
  key: string;
  title: string;
  authors: { text: string; me: boolean; equal: boolean }[];
  anyEqual: boolean;
  year: number;
  venue: string;
  detail: string;
  status?: string;
  summary?: string;
  url?: string;
  actions: { label: string; href: string }[];
  bibtex: string;
}

// These are for this site only, so "Copy BibTeX" leaves them out.
const SITE_ONLY = ['summary', 'equal', 'pdf', 'code', 'data', 'poster', 'status', 'preprint', 'abstract', 'file'];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (m = '') => {
  const n = parseInt(m, 10);
  return n >= 1 && n <= 12 ? n : MONTHS.indexOf(m.toLowerCase().slice(0, 3)) + 1;
};

const curly = (text: string) => text.replace(/(\w)'/g, '$1’');

const seen = new Set<string>();
export const publications: Publication[] = parseBibtex(bibSource)
  .map((entry) => {
    const f = entry.fields;
    const where = `publications.bib, entry "${entry.key}" (line ${entry.line})`;
    if (seen.has(entry.key)) throw new Error(`${where}: another entry already uses that key. Give one of them a new key.`);
    seen.add(entry.key);
    for (const need of ['title', 'author', 'year']) {
      if (!f[need]) throw new Error(`${where} has no ${need}. Add a line like: ${need} = {...},`);
    }
    const year = parseInt(clean(f.year), 10);
    if (!year) throw new Error(`${where}: "${f.year}" is not a year.`);

    const equal = (f.equal ?? '').split(/,| and /).map((s) => clean(s)).filter(Boolean);
    const authors = parseAuthors(f.author).map((a) => ({
      text: [a.family, initials(a.given)].filter(Boolean).join(' '),
      me: a.family === mySurname,
      equal: equal.includes(a.family),
    }));

    const doi = f.doi && clean(f.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
    const url = doi ? `https://doi.org/${doi}` : clean(f.url || f.preprint || '') || undefined;
    const volume = f.volume && clean(f.volume) + (f.number ? `(${clean(f.number)})` : '');
    const actions = [
      ['Preprint', f.preprint], ['PDF', f.pdf], ['Code', f.code], ['Data', f.data], ['Poster', f.poster],
    ]
      .filter(([, to]) => to)
      .map(([label, to]) => ({ label: label!, href: link(clean(to!), where) }));
    if (doi || f.url) actions.unshift({ label: doi ? 'DOI' : 'Link', href: url! });

    const lines = Object.entries(f)
      .filter(([k]) => !SITE_ONLY.includes(k))
      .map(([k, v]) => `  ${k} = {${v.replace(/\s+/g, ' ')}},`);

    return {
      key: entry.key,
      title: curly(clean(f.title)),
      authors,
      anyEqual: authors.some((a) => a.equal),
      year,
      month: monthOf(f.month),
      venue: curly(clean(f.journal ?? f.booktitle ?? f.publisher ?? f.school ?? f.howpublished ?? '')),
      detail: [volume, f.pages && clean(f.pages)].filter(Boolean).join(', '),
      status: (f.status || f.note) && clean(f.status || f.note),
      summary: f.summary && curly(clean(f.summary)),
      url,
      actions,
      bibtex: `@${entry.type}{${entry.key},\n${lines.join('\n')}\n}`,
    };
  })
  .sort((a, b) => b.year - a.year || b.month - a.month);

export interface CvEntry {
  when?: string | number;
  what: string;
  where?: string;
  notes?: string | string[];
}
export interface CvSection {
  heading: string;
  entries?: CvEntry[];
  publications?: boolean;
}

// Straight quotes typed in cv.yaml become typographic ones.
const quotes = (text: string) => curly(text).replace(/"([^"]*)"/g, '“$1”');
export const cv = parseYaml(cvSource, (_key, value) => (typeof value === 'string' ? quotes(value) : value)) as CvSection[];
if (!Array.isArray(cv)) throw new Error('content/cv.yaml should be a list of sections, each starting with "- heading:".');
for (const section of cv) {
  if (!section.heading) throw new Error('content/cv.yaml: every section needs a "heading".');
  for (const e of section.entries ?? []) {
    if (!e?.what) throw new Error(`content/cv.yaml, "${section.heading}": every entry needs a "what".`);
  }
}

export interface Research {
  title: string;
  order?: number;
  image?: string;
  image_alt?: string;
  caption?: string;
  paper?: string;
  Content: any;
}
export const research: Research[] = Object.entries(
  import.meta.glob('../../content/research/*.md', { eager: true }) as Record<string, any>,
)
  .filter(([file]) => !path.basename(file).startsWith('_'))
  .map(([file, m]) => {
    if (!m.frontmatter.title) throw new Error(`content/research/${path.basename(file)} needs a "title" line at the top.`);
    if (m.frontmatter.image && !m.frontmatter.image_alt) {
      throw new Error(`content/research/${path.basename(file)} has an image but no "image_alt". Describe the figure in a sentence for people who can't see it.`);
    }
    const paper = m.frontmatter.paper;
    if (paper && !publications.some((p) => p.key === paper)) {
      throw new Error(`content/research/${path.basename(file)} links to paper "${paper}", which is not a key in publications.bib.`);
    }
    return { ...m.frontmatter, Content: m.Content };
  })
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
