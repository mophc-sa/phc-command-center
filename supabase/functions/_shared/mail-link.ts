// What a person pastes into New Intake to have one email read: an Outlook on
// the web link, or the email's own text (desktop Outlook has no link to copy).
// Pure — no I/O — so the parsing is tested without Graph.

export type PastedEmail =
  | { kind: "message"; ids: string[] } // an item id, in the spellings Graph may accept
  | { kind: "conversation"; ids: string[] } // new Outlook links name the thread, not the item
  | { kind: "text"; text: string }
  | { kind: "invalid" };

// outlook.cloud.microsoft is Outlook on the web's newer address (2026-12-16: links from it were refused).
const OUTLOOK_HOST = /^(outlook\.office(365)?\.com|outlook\.cloud\.microsoft)$/i;
const MIN_TEXT = 40;
export const MAX_PASTED_TEXT = 20_000;

/** Graph REST ids are URL-safe base64; OWA links carry the standard alphabet. */
function spellings(raw: string): string[] {
  const id = raw.trim();
  const rest = id.replace(/\//g, "-").replace(/\+/g, "_");
  return [...new Set([rest, id])].filter((x) => /^[A-Za-z0-9+/=_-]{20,600}$/.test(x));
}

export function parsePastedEmail(input: string): PastedEmail {
  // Pasting from some apps wraps the link in <…> or quotes.
  const s = (input ?? "").trim().replace(/^[<"']+|[>"']+$/g, "");
  if (/^https?:\/\//i.test(s) && !/\s/.test(s)) {
    let url: URL;
    try { url = new URL(s); } catch { return { kind: "invalid" }; }
    if (url.protocol !== "https:" || !OUTLOOK_HOST.test(url.hostname)) return { kind: "invalid" };
    const fromQuery = url.searchParams.get("ItemID") ?? url.searchParams.get("itemid");
    const path = url.pathname.split("/").filter(Boolean);
    const at = path.findIndex((p) => p === "id" || p === "read");
    // An item (AAMk…) or conversation (AAQk…) id may also sit in its own segment, without /id/.
    let raw = fromQuery ?? (at >= 0 ? path[at + 1] : null) ?? path.find((p) => /^AA[MQ]k/.test(p)) ?? null;
    if (!raw) return { kind: "invalid" };
    try { raw = decodeURIComponent(raw); } catch { return { kind: "invalid" }; }
    const ids = spellings(raw);
    if (ids.length === 0) return { kind: "invalid" };
    // AAQk… is a ConversationId; AAMk… (and anything else) an item id.
    return { kind: raw.startsWith("AAQk") ? "conversation" : "message", ids };
  }
  if (s.length >= MIN_TEXT) return { kind: "text", text: s.slice(0, MAX_PASTED_TEXT) };
  return { kind: "invalid" };
}

/**
 * Links in the email that may point at the client's files. Kept on the request
 * with a warning that they can expire; the system never fetches them.
 */
export function fileLinks(text: string | null, max = 10): string[] {
  const found = (text ?? "").match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const out: string[] = [];
  for (const raw of found) {
    const link = raw.replace(/[.,;:!?]+$/, "");
    let host: string;
    try { host = new URL(link).hostname.toLowerCase(); } catch { continue; }
    // Signatures, trackers and mail chrome, not files.
    if (/(^|\.)(safelinks\.protection\.outlook\.com|aka\.ms|linkedin\.com|facebook\.com|twitter\.com|x\.com|instagram\.com)$/.test(host)) continue;
    if (/(^|\.)phc-sa\.com$/.test(host)) continue;
    if (!out.includes(link)) out.push(link);
    if (out.length >= max) break;
  }
  return out;
}
