#!/usr/bin/env node
// Moves keys between .env.local and GitHub or Vercel without printing a value.
// Run from the repo root.
//
//   node env.mjs missing                     keys .env.example sets that are empty in .env.local
//   <command> | node env.mjs set KEY         write stdin to KEY in .env.local
//   node env.mjs push gh-secret KEY...       gh secret set KEY
//   node env.mjs push gh-var KEY...          gh variable set KEY
//   node env.mjs push vercel:<env> KEY...    vercel env add KEY --environment <env> --force
//   node env.mjs exec KEY... -- cmd args     run cmd with those keys in its environment
//
// For push, arguments after `--` go to gh or vercel unchanged, e.g. `-- --repo owner/name`.
// Vercel runs as `vercel` when installed, else `pnpm dlx vercel`.
// Output names keys only. Exit 1 when a key is missing or a push fails.

import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const LOCAL = ".env.local";
const EXAMPLE = ".env.example";
const LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;

function unquote(raw) {
  const v = raw.trim();
  const q = v[0];
  return (q === '"' || q === "'") && v.length > 1 && v.at(-1) === q
    ? v.slice(1, -1)
    : v;
}

function read(path) {
  const values = new Map();
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = LINE.exec(line);
    if (m && !values.has(m[1])) values.set(m[1], unquote(m[2]));
  }
  return values;
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

function missing() {
  if (!existsSync(EXAMPLE)) fail(`no ${EXAMPLE} in ${process.cwd()}`);
  const local = read(LOCAL);
  // `# optional-keys: A B` lines in .env.example name keys setup never asks for.
  const optional = new Set(
    readFileSync(EXAMPLE, "utf8")
      .split("\n")
      .flatMap(
        (l) =>
          l
            .match(/^#\s*optional-keys:(.*)$/)?.[1]
            .trim()
            .split(/\s+/) ?? [],
      ),
  );
  const empty = [...read(EXAMPLE).keys()].filter(
    (key) => !optional.has(key) && !local.get(key),
  );
  for (const key of empty) console.log(key);
  return empty.length ? 1 : 0;
}

function set(key) {
  if (!key || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))
    fail("usage: <command> | node env.mjs set KEY");
  const value = readFileSync(0, "utf8").replace(/\r?\n$/, "");
  if (!value) fail(`refused: empty value for ${key}`);
  if (/[\r\n]/.test(value)) fail(`refused: ${key} has more than one line`);
  if (value.includes("'") && value.includes('"'))
    fail(`refused: ${key} has both quote kinds`);
  const quote = value.includes("'") ? '"' : "'";
  const line = /[\s#"']/.test(value)
    ? `${key}=${quote}${value}${quote}`
    : `${key}=${value}`;
  const lines = existsSync(LOCAL)
    ? readFileSync(LOCAL, "utf8").split("\n")
    : [];
  const at = lines.findIndex((l) => LINE.exec(l)?.[1] === key);
  if (at === -1) {
    if (lines.length && lines.at(-1) === "") lines.pop();
    lines.push(line, "");
  } else {
    lines[at] = line;
  }
  writeFileSync(LOCAL, lines.join("\n"));
  chmodSync(LOCAL, 0o600);
  console.log(`set ${key}`);
  return 0;
}

function vercel() {
  return spawnSync("vercel", ["--version"]).status === 0
    ? ["vercel"]
    : ["pnpm", "dlx", "vercel"];
}

function command(target, key) {
  if (target === "gh-secret") return ["gh", "secret", "set", key];
  if (target === "gh-var") return ["gh", "variable", "set", key];
  const env = /^vercel:(production|preview|development)$/.exec(target)?.[1];
  if (env)
    return [...vercel(), "env", "add", key, "--environment", env, "--force"];
  fail(
    `unknown target ${target}. Use gh-secret, gh-var or vercel:<production|preview|development>`,
  );
}

function push(target, args) {
  const split = args.indexOf("--");
  const keys = split === -1 ? args : args.slice(0, split);
  const extra = split === -1 ? [] : args.slice(split + 1);
  if (!target || !keys.length)
    fail("usage: node env.mjs push <target> KEY... [-- extra args]");
  const local = read(LOCAL);
  let code = 0;
  for (const key of keys) {
    const value = local.get(key);
    if (!value) {
      console.log(`missing ${key} in ${LOCAL}`);
      code = 1;
      continue;
    }
    const [bin, ...argv] = command(target, key);
    const run = spawnSync(bin, [...argv, ...extra], {
      input: value,
      encoding: "utf8",
    });
    if (run.status === 0) {
      console.log(`pushed ${key} to ${target}`);
    } else {
      // gh and vercel never echo the value they read from stdin, so stderr is safe to show.
      console.log(
        `failed ${key} to ${target}: ${(run.stderr || run.error?.message || "").trim()}`,
      );
      code = 1;
    }
  }
  return code;
}

function exec(args) {
  const split = args.indexOf("--");
  const keys = args.slice(0, split);
  const [bin, ...argv] = args.slice(split + 1);
  if (split < 1 || !bin)
    fail("usage: node env.mjs exec KEY... -- command args");
  const local = read(LOCAL);
  const absent = keys.filter((key) => !local.get(key));
  if (absent.length) {
    console.log(`missing in ${LOCAL}: ${absent.join(" ")}`);
    return 1;
  }
  const env = {
    ...process.env,
    ...Object.fromEntries(keys.map((key) => [key, local.get(key)])),
  };
  return spawnSync(bin, argv, { env, stdio: "inherit" }).status ?? 1;
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "missing") process.exit(missing());
if (cmd === "set") process.exit(set(rest[0]));
if (cmd === "push") process.exit(push(rest[0], rest.slice(1)));
if (cmd === "exec") process.exit(exec(rest));
fail(
  "usage: node env.mjs missing | set KEY | push <target> KEY... | exec KEY... -- cmd",
);
