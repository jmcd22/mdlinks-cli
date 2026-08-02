import { existsSync, statSync } from "node:fs";
import process from "node:process";

import { checkFile, collectMarkdown } from "./links.ts";
import type { CheckedLink } from "./links.ts";
import { formatJsonl, formatText, summarize } from "./report.ts";

const USAGE = [
  "usage: mdlinks <path...> [options]",
  "",
  "  --ignore <pattern>     skip targets starting with pattern (repeatable)",
  "  --format <text|jsonl>  output style, default text",
  "  --only-broken          print missing links only",
  "  --help                 show this message",
].join("\n");

export interface Options {
  paths: string[];
  ignore: string[];
  format: "text" | "jsonl";
  onlyBroken: boolean;
}

export function parseArgs(argv: string[]): Options {
  const options: Options = { paths: [], ignore: [], format: "text", onlyBroken: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--ignore") {
      const value = argv[index + 1];
      if (value === undefined) throw new Error("--ignore needs a pattern");
      options.ignore.push(value);
      index += 1;
    } else if (arg === "--format") {
      const value = argv[index + 1];
      if (value !== "text" && value !== "jsonl") throw new Error("--format takes text or jsonl");
      options.format = value;
      index += 1;
    } else if (arg === "--only-broken") {
      options.onlyBroken = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      options.paths.push(arg);
    }
  }
  if (options.paths.length === 0) options.paths.push(".");
  return options;
}

export function gatherFiles(paths: string[]): string[] {
  const files: string[] = [];
  for (const entry of paths) {
    if (!existsSync(entry)) throw new Error(`no such path: ${entry}`);
    if (statSync(entry).isDirectory()) {
      files.push(...collectMarkdown(entry));
    } else {
      files.push(entry);
    }
  }
  return [...new Set(files)].sort();
}

export function run(options: Options): { output: string; broken: number } {
  const links: CheckedLink[] = [];
  for (const file of gatherFiles(options.paths)) {
    links.push(...checkFile(file, options.ignore));
  }
  const visible = options.onlyBroken ? links.filter((link) => !link.ok) : links;
  const output = options.format === "jsonl" ? formatJsonl(visible) : formatText(visible);
  return { output, broken: summarize(links).broken };
}

export function main(argv: string[]): number {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    console.error(USAGE);
    return 2;
  }
  let result: { output: string; broken: number };
  try {
    result = run(options);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  if (result.output.length > 0) console.log(result.output);
  return result.broken > 0 ? 1 : 0;
}

const invokedDirectly = (process.argv[1] ?? "").endsWith("cli.ts");
if (invokedDirectly) {
  process.exit(main(process.argv.slice(2)));
}
