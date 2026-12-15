import { expect, test } from "bun:test";
import { VIEW_MAX_COLS, VIEW_MAX_ROWS, clipSheet, viewKind } from "./file-viewer";

test("kind by extension or MIME type", () => {
  expect(viewKind("BOQ.XLSX", null)).toBe("sheet");
  expect(viewKind("x", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")).toBe("sheet");
  expect(viewKind("a.csv", "text/csv")).toBe("sheet");
  expect(viewKind("rfq.pdf", null)).toBe("pdf");
  expect(viewKind("p.png", "image/png")).toBe("image");
  expect(viewKind("logo.svg", "image/svg+xml")).toBe("other");
  expect(viewKind("a.docx", null)).toBe("other");
});

test("a large sheet is clipped and says by how much", () => {
  const rows = Array.from({ length: VIEW_MAX_ROWS + 3 }, () => Array.from({ length: VIEW_MAX_COLS + 2 }, (_, i) => i));
  const c = clipSheet(rows);
  expect(c.rows.length).toBe(VIEW_MAX_ROWS);
  expect(c.rows[0].length).toBe(VIEW_MAX_COLS);
  expect([c.cutRows, c.cutCols]).toEqual([3, 2]);
});

test("ragged rows are padded and empty cells are empty text", () => {
  expect(clipSheet([["a", null], ["b"]]).rows).toEqual([["a", ""], ["b", ""]]);
});
