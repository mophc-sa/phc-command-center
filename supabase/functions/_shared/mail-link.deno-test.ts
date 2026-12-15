import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fileLinks, parsePastedEmail } from "./mail-link.ts";

Deno.test("an OWA item link yields the URL-safe id first", () => {
  const r = parsePastedEmail("https://outlook.office365.com/owa/?ItemID=AAMkADk0%2Bab%2Fcd1234567890abcdef%3D&exvsurl=1");
  assertEquals(r, { kind: "message", ids: ["AAMkADk0_ab-cd1234567890abcdef=", "AAMkADk0+ab/cd1234567890abcdef="] });
});

Deno.test("a new-Outlook link names the conversation", () => {
  const r = parsePastedEmail("https://outlook.office.com/mail/inbox/id/AAQkADAwATM3ZmYAZS1lZDM1LTJhZjc%3D");
  assertEquals(r.kind, "conversation");
});

Deno.test("deeplink/read carries an item id", () => {
  const r = parsePastedEmail("https://outlook.office.com/mail/deeplink/read/AAMkAGI2THVSAAA1234567890%3D");
  assertEquals(r.kind, "message");
});

Deno.test("other hosts, http and junk are refused", () => {
  assertEquals(parsePastedEmail("https://evil.example.com/mail/id/AAMkAGI2THVSAAA1234567890").kind, "invalid");
  assertEquals(parsePastedEmail("http://outlook.office.com/mail/id/AAMkAGI2THVSAAA1234567890").kind, "invalid");
  assertEquals(parsePastedEmail("https://outlook.office.com/mail/inbox").kind, "invalid");
  assertEquals(parsePastedEmail("hello").kind, "invalid");
});

Deno.test("pasted email text is accepted and capped", () => {
  const r = parsePastedEmail("Dear PHC, please quote the signage for the attached BOQ by 30 Dec. ".repeat(500));
  assertEquals(r.kind, "text");
  if (r.kind === "text") assertEquals(r.text.length, 20_000);
});

Deno.test("file links skip trackers, socials and PHC's own site", () => {
  const body = "Files: https://wetransfer.com/downloads/abc123. Also https://nam.safelinks.protection.outlook.com/?u=x " +
    "https://www.linkedin.com/in/someone https://phc-sa.com/ https://drive.google.com/file/d/xyz/view, thanks";
  assertEquals(fileLinks(body), ["https://wetransfer.com/downloads/abc123", "https://drive.google.com/file/d/xyz/view"]);
  assertEquals(fileLinks(null), []);
});

// 2026-12-16: Mo's paste was refused — Outlook on the web now lives on outlook.cloud.microsoft.
Deno.test("outlook.cloud.microsoft links are read", () => {
  assertEquals(parsePastedEmail("https://outlook.cloud.microsoft/mail/inbox/id/AAQkADAwATM3ZmYAZS1lZDM1LTJhZjc%3D").kind, "conversation");
  assertEquals(parsePastedEmail("https://outlook.cloud.microsoft/mail/0/sentitems/id/AAMkAGI2THVSAAA1234567890%3D").kind, "message");
  assertEquals(parsePastedEmail("https://outlook.cloud.microsoft/mail/deeplink/read/AAMkAGI2THVSAAA1234567890%3D?ui=en-US").kind, "message");
});

Deno.test("a link wrapped in brackets or quotes, or with the id outside an /id/ segment, is read", () => {
  assertEquals(parsePastedEmail("<https://outlook.office.com/mail/id/AAMkAGI2THVSAAA1234567890%3D>").kind, "message");
  assertEquals(parsePastedEmail("\"https://outlook.office.com/mail/inbox/AAQkADAwATM3ZmYAZS1lZDM1LTJhZjc%3D\"").kind, "conversation");
  assertEquals(parsePastedEmail("https://outlook.cloud.microsoft.evil.example/mail/id/AAMkAGI2THVSAAA1234567890").kind, "invalid");
});
