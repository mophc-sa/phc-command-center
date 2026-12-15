import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decodeXml, googleNewsUrl, parseFeed, stripSource } from "./research-rss.ts";

Deno.test("reads Google News items with publisher host, drops non-http links", () => {
  const xml = `<rss><channel>
    <item><title>ترسية عقد برج تجريبي - صحيفة مثال</title><link>https://news.example/a</link>
      <pubDate>Mon, 14 Dec 2026 08:00:00 GMT</pubDate><source url="https://www.paper.example">صحيفة مثال</source></item>
    <item><title>bad</title><link>javascript:alert(1)</link></item>
  </channel></rss>`;
  const items = parseFeed(xml);
  assertEquals(items.length, 1);
  assertEquals(items[0].link, "https://news.example/a");
  assertEquals(items[0].sourceHost, "paper.example");
  assertEquals(stripSource(items[0].title, items[0].source), "ترسية عقد برج تجريبي");
  assertEquals(items[0].published?.toISOString(), "2026-12-14T08:00:00.000Z");
});

Deno.test("entities decode exactly once and tags are stripped", () => {
  assertEquals(decodeXml("A &amp;amp; B <b>x</b> <![CDATA[c]]>"), "A &amp; B x c");
});

Deno.test("news url is the Saudi edition with a day window", () => {
  assertEquals(googleNewsUrl("ترسية عقد", "ar"), "https://news.google.com/rss/search?q=%D8%AA%D8%B1%D8%B3%D9%8A%D8%A9%20%D8%B9%D9%82%D8%AF%20when%3A7d&hl=ar&gl=SA&ceid=SA:ar");
});
