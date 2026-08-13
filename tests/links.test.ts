import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { checkFile, classify, extractLinks, isIgnored, resolveTarget, stripFragment } from "../src/links.ts";

test("classify tells external, anchor, absolute and relative apart", () => {
  assert.equal(classify("https://nodejs.org/api/"), "external");
  assert.equal(classify("//cdn.nodejs.org/app.js"), "external");
  assert.equal(classify("#install"), "anchor");
  assert.equal(classify("/etc/hosts"), "absolute");
  assert.equal(classify("./guide.md"), "relative");
  assert.equal(classify("../notes/guide.md"), "relative");
});

test("extractLinks reads inline links, images and reference definitions", () => {
  const text = [
    "See [setup](./setup.md) and ![diagram](img/flow.png).",
    "",
    "[spec]: ./spec.md",
  ].join("\n");
  const links = extractLinks(text);
  assert.deepEqual(links.map((link) => link.target), ["./setup.md", "img/flow.png", "./spec.md"]);
  assert.equal(links[0].line, 1);
  assert.equal(links[0].column, 5);
  assert.equal(links[2].line, 3);
});

test("extractLinks skips fenced code blocks", () => {
  const text = ["```md", "[hidden](./hidden.md)", "```", "[shown](./shown.md)"].join("\n");
  const links = extractLinks(text);
  assert.deepEqual(links.map((link) => link.target), ["./shown.md"]);
});

test("stripFragment drops query strings and anchors", () => {
  assert.equal(stripFragment("./guide.md#install"), "./guide.md");
  assert.equal(stripFragment("./guide.md?plain=1"), "./guide.md");
  assert.equal(stripFragment("./guide.md"), "./guide.md");
});

test("isIgnored matches bare prefixes and folder patterns", () => {
  assert.equal(isIgnored("https://nodejs.org/api/", ["http"]), true);
  assert.equal(isIgnored("docs/old.md", ["docs"]), true);
  assert.equal(isIgnored("docs/old.md", ["assets/"]), false);
  assert.equal(isIgnored("./guide.md", []), false);
});

test("resolveTarget anchors relative paths at the source file", () => {
  const resolved = resolveTarget("/repo/docs/index.md", "../img/flow%20chart.png");
  assert.equal(resolved, path.resolve("/repo/img/flow chart.png"));
});

test("checkFile reports missing targets and skips external links", () => {
  const root = mkdtempSync(path.join(tmpdir(), "mdlinks-"));
  mkdirSync(path.join(root, "docs"));
  writeFileSync(path.join(root, "docs", "present.md"), "# here\n");
  writeFileSync(
    path.join(root, "docs", "index.md"),
    ["[a](./present.md)", "[b](./missing.md)", "[c](https://nodejs.org/)"].join("\n"),
  );
  const links = checkFile(path.join(root, "docs", "index.md"), []);
  assert.equal(links.length, 2);
  assert.equal(links[0].ok, true);
  assert.equal(links[1].ok, false);
  assert.equal(links[1].resolved, path.join(root, "docs", "missing.md"));
});
