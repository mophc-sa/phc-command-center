/**
 * A small RSS 2.0 / Atom reader for target research (no dependency): title, link, date and source per item.
 * Ported from Mo HQ src/lib/radar/rss.ts (2026-12-15); keep the two in step when one is fixed.
 * Feed XML is hostile input: scanning uses indexOf (no backtracking regex over the whole body), the body and every
 * block are capped, entities are decoded in one pass (never twice), and only http(s) links survive.
 */
export interface FeedItem { title: string; link: string; published: Date | null; source: string | null; sourceHost: string | null }

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
/** Longest feed body parsed, longest single item/entry block, longest text decoded, longest stored title and link. */
const MAX_BODY = 2 * 1024 * 1024;
const MAX_BLOCK = 20_000;
const MAX_TEXT = 20_000;
export const MAX_TITLE = 500;
export const MAX_LINK = 2000;

const codePoint = (n: number, m: string) => (Number.isFinite(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m);

/** CDATA unwrapped, tags stripped, entities decoded exactly once, whitespace collapsed. Input is capped. */
export function decodeXml(s: string): string {
  return s.slice(0, MAX_TEXT)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]{0,1000}>/g, " ")
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (m, h: string | undefined, n: string | undefined, name: string | undefined) =>
      h ? codePoint(parseInt(h, 16), m) : n ? codePoint(Number(n), m) : (ENTITIES[name!.toLowerCase()] ?? m))
    .replace(/\s+/g, " ")
    .trim();
}

/** Lower case, no «www.»: the key of an independent publisher. */
export function normHost(h: string): string { return h.toLowerCase().replace(/^www\./, ""); }
export function hostOf(url: string): string | null {
  try { return normHost(new URL(url).hostname) || null; } catch { return null; }
}

/** The url attribute of <source url="…"> (the publisher Google News names), as a host. */
function sourceHostOf(block: string): string | null {
  const i = block.indexOf("<source");
  if (i < 0) return null;
  const gt = block.indexOf(">", i);
  if (gt < 0) return null;
  const u = block.slice(i, Math.min(gt, i + 2000)).match(/\surl=["']([^"']+)["']/i)?.[1];
  return u ? hostOf(decodeXml(u)) : null;
}

/** The inner text of the first <name>…</name> in a block (case-sensitive, as XML is), or null. */
function tag(block: string, name: string): string | null {
  const open = `<${name}`;
  let from = 0;
  for (;;) {
    const i = block.indexOf(open, from);
    if (i < 0) return null;
    const next = block[i + open.length];
    from = i + open.length;
    if (next !== ">" && next !== " " && next !== "\t" && next !== "\n" && next !== "\r") continue;
    const gt = block.indexOf(">", from);
    if (gt < 0) return null;
    if (block[gt - 1] === "/") { continue; }
    const end = block.indexOf(`</${name}>`, gt + 1);
    return end < 0 ? null : block.slice(gt + 1, end);
  }
}

/** The href of an Atom <link>, preferring rel="alternate". */
function atomHref(block: string): string {
  let first = "";
  let from = 0;
  for (let n = 0; n < 20; n++) {
    const i = block.indexOf("<link", from);
    if (i < 0) break;
    const gt = block.indexOf(">", i);
    if (gt < 0) break;
    from = gt + 1;
    const t = block.slice(i, Math.min(gt + 1, i + 2000));
    const href = t.match(/\shref=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    if (/\srel=["']alternate["']/i.test(t)) return href;
    first ||= href;
  }
  return first;
}

const dateOf = (s: string | null): Date | null => {
  if (!s) return null;
  const d = new Date(decodeXml(s));
  return Number.isNaN(d.getTime()) ? null : d;
};
const httpLink = (s: string): string => (/^https?:\/\//i.test(s) && s.length <= MAX_LINK ? s : "");

function blocks(xml: string, name: string, max: number): string[] {
  const out: string[] = [];
  const open = `<${name}`;
  const close = `</${name}>`;
  let from = 0;
  while (out.length < max * 4) {
    const i = xml.indexOf(open, from);
    if (i < 0) break;
    const next = xml[i + open.length];
    from = i + open.length;
    if (next !== ">" && next !== " " && next !== "\t" && next !== "\n" && next !== "\r") continue;
    const gt = xml.indexOf(">", from);
    if (gt < 0) break;
    const end = xml.indexOf(close, gt + 1);
    if (end < 0) break;
    out.push(xml.slice(gt + 1, Math.min(end, gt + 1 + MAX_BLOCK)));
    from = end + close.length;
  }
  return out;
}

export function parseFeed(xml: string, max = 50): FeedItem[] {
  const body = xml.slice(0, MAX_BODY);
  const out: FeedItem[] = [];
  for (const b of blocks(body, "item", max)) {
    const title = decodeXml(tag(b, "title") ?? "").slice(0, MAX_TITLE);
    const link = httpLink(decodeXml(tag(b, "link") ?? "") || decodeXml(tag(b, "guid") ?? ""));
    if (title && link) out.push({ title, link, published: dateOf(tag(b, "pubDate") ?? tag(b, "dc:date")), source: decodeXml(tag(b, "source") ?? "").slice(0, 200) || null, sourceHost: sourceHostOf(b) });
    if (out.length >= max) return out;
  }
  for (const b of blocks(body, "entry", max)) {
    const title = decodeXml(tag(b, "title") ?? "").slice(0, MAX_TITLE);
    const link = httpLink(decodeXml(atomHref(b)));
    if (title && link) out.push({ title, link, published: dateOf(tag(b, "published") ?? tag(b, "updated")), source: null, sourceHost: null });
    if (out.length >= max) break;
  }
  return out;
}

/** Google News RSS for one query, Saudi edition, last `days` days (research design 2026-12-15). */
export function googleNewsUrl(query: string, lang: "ar" | "en", days = 7): string {
  const q = encodeURIComponent(`${query} when:${days}d`);
  return lang === "ar"
    ? `https://news.google.com/rss/search?q=${q}&hl=ar&gl=SA&ceid=SA:ar`
    : `https://news.google.com/rss/search?q=${q}&hl=en&gl=SA&ceid=SA:en`;
}

/** Google News titles end with " - <publisher>"; drop it so coverage from different publishers clusters. */
export function stripSource(title: string, source: string | null): string {
  if (!source) return title;
  const suffix = ` - ${source}`;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length).trim() : title;
}
