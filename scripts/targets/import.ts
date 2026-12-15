// Daily 10 target import: writes one SQL transaction file; it touches no database.
//
//   bun scripts/targets/import.ts --as you@phc-sa.com <workbook.xlsx> [more.xlsx…]
//
// The workbooks are the Google Sheets downloaded as .xlsx. The output
// (scripts/targets/out/targets-2026-12.sql, gitignored: it holds names and numbers)
// runs as the person named by --as, so the lead guard treats it as a person's entry,
// the way the November import ran. It also (Mo, 2026-12-15):
//   D2 moves Abdelrahman's November targets to the Daily 10 reps by the owner rule;
//   D5 cancels the November cadence follow-ups that were never done.
// Undo: leads and companies carry extra_data.tag = 'targets-2026-12'.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as XLSX from "xlsx";
import { mergeProjects, projectsFrom } from "./parse";

const here = dirname(new URL(import.meta.url).pathname);

export function sqlLiteral(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}

export function buildSql(asEmail: string, rows: ReturnType<typeof mergeProjects>): string {
  const helpers = readFileSync(join(here, "upsert.sql"), "utf8");
  const lines = [
    "BEGIN;",
    "-- Run as the person importing: the lead guard accepts a person's entry.",
    `SELECT set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true)
   FROM public.profiles WHERE lower(email) = lower(${sqlLiteral(asEmail)});`,
    `DO $$ BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No profile for the --as email: nothing imported'; END IF;
  IF coalesce(array_length((SELECT array_agg(owner_id) FROM public.target_daily_owners WHERE active), 1), 0) = 0 THEN
    RAISE EXCEPTION 'No active Daily 10 owners: run migration 20261215100000 first';
  END IF;
END $$;`,
    helpers,
    "CREATE TEMP TABLE td_result (project text, result text) ON COMMIT DROP;",
    ...rows.map(
      (r) =>
        `INSERT INTO td_result SELECT ${sqlLiteral(r.project)}, pg_temp.td_project(${sqlLiteral(JSON.stringify(r))}::jsonb);`,
    ),
    `-- D2: Abdelrahman's November targets go to the Daily 10 reps.
UPDATE public.leads l
   SET owner_id = pg_temp.td_pick_owner(l.company_id, l.main_contractor_guess)
  FROM public.profiles p
 WHERE p.id = l.owner_id AND lower(p.email) = 'a.jarrah@phc-sa.com'
   AND l.extra_data->>'tag' = 'targets-2026-11' AND l.archived_at IS NULL;`,
    `-- D5: November's cadence follow-ups that were never done are superseded by the Daily 10.
UPDATE public.follow_ups
   SET status = 'cancelled',
       notes = coalesce(notes, '') || E'\\n[superseded by Daily 10, 2026-12]'
 WHERE notes LIKE '%[targets-2026-11]%' AND status IN ('scheduled', 'due', 'overdue');`,
    `SELECT result, count(*) FROM td_result GROUP BY result ORDER BY result;`,
    `SELECT p.full_name, count(*) AS open_targets FROM public.leads l JOIN public.profiles p ON p.id = l.owner_id
  WHERE l.owner_id IN (SELECT owner_id FROM public.target_daily_owners) AND l.archived_at IS NULL
    AND l.extra_data->>'tag' IN ('targets-2026-11', 'targets-2026-12') GROUP BY p.full_name;`,
    "COMMIT;",
  ];
  return lines.join("\n\n") + "\n";
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const asAt = args.indexOf("--as");
  const asEmail = asAt >= 0 ? args[asAt + 1] : undefined;
  const files = args.filter((a, i) => a !== "--as" && i !== asAt + 1);
  if (!asEmail || files.length === 0) {
    console.error("usage: bun scripts/targets/import.ts --as you@phc-sa.com <workbook.xlsx> [more.xlsx…]");
    process.exit(1);
  }
  const lists = files.map((f) => projectsFrom(XLSX.read(readFileSync(f)), f.split("/").pop()!));
  const rows = mergeProjects(lists);
  const outDir = join(here, "out");
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, "targets-2026-12.sql");
  writeFileSync(out, buildSql(asEmail, rows));
  const withPerson = rows.filter((r) => r.key_person).length;
  const callable = rows.filter((r) => r.mobile || r.company_phone).length;
  console.log(
    `${lists.map((l, i) => `${files[i].split("/").pop()}: ${l.length}`).join(" · ")} → ${rows.length} projects after merging` +
      ` · ${withPerson} with a named person · ${callable} with a phone\n${out}`,
  );
}
