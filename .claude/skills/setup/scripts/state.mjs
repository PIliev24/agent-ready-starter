#!/usr/bin/env node
// Reads and updates setup-state.json. Run from the repo root.
// Step order and every field come from setup-state.schema.json.
//
//   node state.mjs next                                   first step not done or skipped
//   node state.mjs list                                   every step with its status
//   node state.mjs mark <step> <status> [--note "..."] [key=value ...]
//   node state.mjs check                                  schema and secret scan
//
// mark writes outputs as key=value pairs and refuses anything that looks like a secret.
// Exit 1 when check finds a problem or mark would write an invalid file.

import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = process.env.SETUP_STATE ?? "setup-state.json";
const SCHEMA = process.env.SETUP_SCHEMA ?? "setup-state.schema.json";

const SECRET_SHAPES = [
  /-----BEGIN [A-Z ]*KEY/,
  /\b(sk|rk)_(live|test)_[A-Za-z0-9]{8,}/,
  /\bwhsec_[A-Za-z0-9]{8,}/,
  /\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\blin_(api|oauth)_[A-Za-z0-9]{20,}/,
  /\bre_[A-Za-z0-9_]{20,}/,
  /\bsk-or-[A-Za-z0-9-]{20,}/,
  /\bphx_[A-Za-z0-9]{20,}/,
  /\bsntry[su]_[A-Za-z0-9=_-]{20,}/,
  /:\/\/[^/\s:@]+:[^@\s]+@/,
];

function fail(message, code = 2) {
  console.error(message);
  process.exit(code);
}

function load(path) {
  if (!existsSync(path)) fail(`no ${path} in ${process.cwd()}`);
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`${path} is not valid JSON: ${error.message}`, 1);
  }
}

const schema = load(SCHEMA);
const STEPS = Object.keys(schema.properties.steps.properties);
const STATUSES = schema.$defs.step.properties.status.enum;

function typeOf(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

// Covers the keywords setup-state.schema.json uses, nothing more.
function validate(node, value, path, errors) {
  if (node.$ref)
    node = node.$ref
      .replace(/^#\//, "")
      .split("/")
      .reduce((n, key) => n[key], schema);
  if ("const" in node && value !== node.const)
    errors.push(`${path}: must be ${JSON.stringify(node.const)}`);
  if (node.enum && !node.enum.includes(value))
    errors.push(`${path}: must be one of ${node.enum.join(", ")}`);
  if (node.type) {
    const types = [node.type].flat();
    const actual = typeOf(value);
    if (
      !types.includes(actual) &&
      !(actual === "integer" && types.includes("number"))
    ) {
      errors.push(`${path}: must be ${types.join(" or ")}`);
      return;
    }
  }
  if (typeof value === "string") {
    if (node.minLength && value.length < node.minLength)
      errors.push(`${path}: must not be empty`);
    if (node.pattern && !new RegExp(node.pattern).test(value))
      errors.push(`${path}: must match ${node.pattern}`);
  }
  if (Array.isArray(value) && node.minItems && value.length < node.minItems)
    errors.push(`${path}: needs at least ${node.minItems}`);
  if (Array.isArray(value) && node.items)
    value.forEach((item, i) =>
      validate(node.items, item, `${path}[${i}]`, errors),
    );
  if (typeOf(value) === "object") {
    for (const key of node.required ?? [])
      if (!(key in value)) errors.push(`${path}.${key}: required`);
    for (const [key, child] of Object.entries(value)) {
      const known = node.properties?.[key];
      if (known) validate(known, child, `${path}.${key}`, errors);
      else if (node.additionalProperties === false)
        errors.push(`${path}.${key}: unknown field`);
      else if (typeof node.additionalProperties === "object")
        validate(node.additionalProperties, child, `${path}.${key}`, errors);
    }
  }
}

function problems(state) {
  const errors = [];
  validate(schema, state, "$", errors);
  const text = JSON.stringify(state);
  for (const shape of SECRET_SHAPES)
    if (shape.test(text))
      errors.push(
        `$: holds something shaped like a secret (${shape.source}). Keys belong in .env.local.`,
      );
  return errors;
}

function statusOf(state, step) {
  return state.steps?.[step]?.status ?? "pending";
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === "check") {
  const errors = problems(load(FILE));
  for (const e of errors) console.log(e);
  console.log(
    errors.length ? `${FILE}: ${errors.length} problems` : `${FILE}: ok`,
  );
  process.exit(errors.length ? 1 : 0);
}

if (cmd === "list" || cmd === "next") {
  const state = load(FILE);
  if (cmd === "list") {
    for (const step of STEPS) console.log(`${step} ${statusOf(state, step)}`);
    process.exit(0);
  }
  const step = STEPS.find(
    (s) => !["done", "skipped"].includes(statusOf(state, s)),
  );
  console.log(step ? `${step} ${statusOf(state, step)}` : "all done");
  process.exit(0);
}

if (cmd === "mark") {
  const [step, status, ...rest] = args;
  if (!STEPS.includes(step))
    fail(`unknown step ${step}. Steps: ${STEPS.join(", ")}`);
  if (!STATUSES.includes(status))
    fail(`unknown status ${status}. Statuses: ${STATUSES.join(", ")}`);
  const state = load(FILE);
  const entry = {
    ...(state.steps?.[step] ?? {}),
    status,
    updatedAt: new Date().toISOString(),
  };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--note") {
      entry.note = rest[++i] ?? "";
      continue;
    }
    const at = rest[i].indexOf("=");
    if (at < 1) fail(`expected key=value, got ${rest[i]}`);
    entry.outputs = {
      ...(entry.outputs ?? {}),
      [rest[i].slice(0, at)]: rest[i].slice(at + 1),
    };
  }
  if (status !== "failed" && !rest.includes("--note")) delete entry.note;
  const next = { ...state, steps: { ...(state.steps ?? {}), [step]: entry } };
  const errors = problems(next);
  if (errors.length) fail(`not written:\n${errors.join("\n")}`, 1);
  writeFileSync(FILE, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`${step} ${status}`);
  process.exit(0);
}

fail(
  "usage: node state.mjs next | list | mark <step> <status> [--note text] [key=value ...] | check",
);
