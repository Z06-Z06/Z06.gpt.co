const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const MAX_URLS_PER_MESSAGE = 2;
const FETCH_TIMEOUT_MS = 8000;
const MAX_BYTES = 250_000;
const MAX_TEXT_CHARS = 6000;

export function extractUrls(text: string): string[] {
  if (!text) return [];
  const matches = text.match(URL_RE) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const url = raw.replace(/[)\].,;:!?]+$/, "");
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const u = new URL(url);
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      const host = u.hostname.toLowerCase();
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host.endsWith(".local") ||
        host.endsWith(".internal")
      ) {
        continue;
      }
      out.push(url);
    } catch {
      // skip malformed
    }
    if (out.length >= MAX_URLS_PER_MESSAGE) break;
  }
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function htmlToText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).trim() : "";
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");
  const cleaned = decodeEntities(text).replace(/\s+/g, " ").trim();
  return { title, text: cleaned };
}

export type FetchedPage = {
  url: string;
  title: string;
  text: string;
  contentType: string;
} | { url: string; error: string };

export async function fetchUrlText(url: string): Promise<FetchedPage> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; Z06Bot/1.0; +https://z06.co/)",
        Accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) {
      return { url, error: `HTTP ${res.status}` };
    }
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      return finalize(url, contentType, text.slice(0, MAX_BYTES));
    }
    let received = 0;
    const chunks: Uint8Array[] = [];
    while (received < MAX_BYTES) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
    }
    try {
      await reader.cancel();
    } catch {
      // ignore
    }
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const buf = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      buf.set(c.subarray(0, Math.min(c.byteLength, MAX_BYTES - offset)), offset);
      offset += Math.min(c.byteLength, MAX_BYTES - offset);
      if (offset >= MAX_BYTES) break;
    }
    const raw = decoder.decode(buf);
    return finalize(url, contentType, raw);
  } catch (err) {
    return {
      url,
      error: err instanceof Error ? err.message : "fetch failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

function finalize(
  url: string,
  contentType: string,
  raw: string,
): FetchedPage {
  if (contentType.includes("html")) {
    const { title, text } = htmlToText(raw);
    return {
      url,
      contentType,
      title,
      text: text.slice(0, MAX_TEXT_CHARS),
    };
  }
  if (
    contentType.includes("json") ||
    contentType.includes("text") ||
    contentType.startsWith("application/xml") ||
    contentType.includes("javascript")
  ) {
    return {
      url,
      contentType,
      title: "",
      text: raw.slice(0, MAX_TEXT_CHARS),
    };
  }
  return { url, error: `unsupported content-type: ${contentType || "unknown"}` };
}

export async function fetchUrlsForContext(text: string): Promise<string | null> {
  const urls = extractUrls(text);
  if (urls.length === 0) return null;
  const results = await Promise.all(urls.map((u) => fetchUrlText(u)));
  const sections: string[] = [];
  for (const r of results) {
    if ("error" in r) {
      sections.push(`[Could not fetch ${r.url}: ${r.error}]`);
    } else {
      const titleLine = r.title ? `Title: ${r.title}\n` : "";
      sections.push(
        `--- Fetched: ${r.url} ---\n${titleLine}${r.text}\n--- end of ${r.url} ---`,
      );
    }
  }
  return [
    "The user's message contains links. Below is the live content fetched from those URLs. Use this to answer accurately. If the content is incomplete, say so.",
    "",
    sections.join("\n\n"),
  ].join("\n");
}
