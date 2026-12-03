#!/usr/bin/env node
// Warns about cost rows whose "last checked" date is too old.
//
//   node check-costs.mjs [docs/costs.md] [--days 90] [--today YYYY-MM-DD]
//
// Reads every Markdown table with a column whose header contains "last checked".
// Exit 0: all rows fresh. Exit 1: stale rows, listed. Exit 2: no dated rows found.

import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(name);
  if (at === -1) return fallback;
  const value = args[at + 1];
  args.splice(at, 2);
  return value;
};
const maxDays = Number(option("--days", "90"));
const today = new Date(
  `${option("--today", new Date().toISOString().slice(0, 10))}T00:00:00Z`,
);
const file = args[0] ?? "docs/costs.md";
if (!Number.isFinite(maxDays) || Number.isNaN(today.getTime())) {
  console.error(
    "usage: node check-costs.mjs [file] [--days N] [--today YYYY-MM-DD]",
  );
  process.exit(2);
}

const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
const isDivider = (line) => /^\|?\s*:?-{3,}/.test(line.trim());

const rows = [];
let dateColumn = -1;
let section = "";
for (const line of readFileSync(file, "utf8").split("\n")) {
  if (line.startsWith("#")) section = line.replace(/^#+\s*/, "");
  if (!line.trim().startsWith("|")) {
    dateColumn = -1;
    continue;
  }
  if (isDivider(line)) continue;
  const row = cells(line);
  const header = row.findIndex((c) => /last checked/i.test(c));
  if (header !== -1) {
    dateColumn = header;
    continue;
  }
  if (dateColumn === -1) continue;
  const date = /\d{4}-\d{2}-\d{2}/.exec(row[dateColumn] ?? "")?.[0];
  rows.push({ name: row[0].replace(/\*\*/g, ""), section, date });
}

const dated = rows.filter((r) => r.date);
if (!dated.length) {
  console.error(`${file}: no table rows with a "last checked" date`);
  process.exit(2);
}

const stale = [];
for (const r of rows) {
  const age = r.date
    ? Math.floor((today - new Date(`${r.date}T00:00:00Z`)) / 86_400_000)
    : Infinity;
  if (!(age <= maxDays)) stale.push({ ...r, age });
}

for (const r of stale) {
  const when = r.date
    ? `last checked ${r.date}, ${r.age} days ago`
    : "no last-checked date";
  console.log(`STALE ${r.section ? `${r.section} / ` : ""}${r.name}: ${when}`);
}
console.log(
  `${dated.length} dated rows, ${stale.length} older than ${maxDays} days or undated`,
);
process.exit(stale.length ? 1 : 0);
