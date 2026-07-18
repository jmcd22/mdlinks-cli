import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export type LinkKind = "external" | "anchor" | "absolute" | "relative";

export interface RawLink {
  target: string;
  line: number;
  column: number;
}

export interface CheckedLink extends RawLink {
  kind: LinkKind;
  source: string;
  resolved: string;
  ok: boolean;
}

const INLINE_LINK = /!?\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g;
const REFERENCE_LINK = /^\s{0,3}\[[^\]]+\]:\s*(\S+)/;

export function extractLinks(text: string): RawLink[] {
  const links: RawLink[] = [];
  const lines = text.split("\n");
  let fence: string | null = null;
  lines.forEach((line, index) => {
    const fenceMark = line.match(/^\s*(```+|~~~+)/);
    if (fenceMark !== null) {
      if (fence === null) {
        fence = fenceMark[1];
        return;
      }
      if (line.trim().startsWith(fence)) {
        fence = null;
        return;
      }
    }
    if (fence !== null) return;
    for (const match of line.matchAll(INLINE_LINK)) {
      links.push({ target: match[1], line: index + 1, column: (match.index ?? 0) + 1 });
    }
    const reference = line.match(REFERENCE_LINK);
    if (reference !== null) {
      links.push({ target: reference[1], line: index + 1, column: 1 });
    }
  });
  return links;
}

export function classify(target: string): LinkKind {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//")) return "external";
  if (target.startsWith("#")) return "anchor";
  if (target.startsWith("/")) return "absolute";
  return "relative";
}

export function stripFragment(target: string): string {
  const cut = target.search(/[?#]/);
  return cut === -1 ? target : target.slice(0, cut);
}

export function isIgnored(target: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    if (pattern.length === 0) return false;
    if (!pattern.includes("/")) return target.startsWith(pattern);
    return target === pattern || target.startsWith(`${pattern}/`) || target.startsWith(`${pattern}#`);
  });
}

export function resolveTarget(sourceFile: string, target: string): string {
  const clean = stripFragment(target);
  if (clean.length === 0) return path.resolve(sourceFile);
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }
  return path.resolve(path.dirname(sourceFile), decoded);
}

export function collectMarkdown(root: string): string[] {
  const found: string[] = [];
  const pending: string[] = [root];
  while (pending.length > 0) {
    const current = pending.pop() as string;
    if (statSync(current).isDirectory()) {
      for (const entry of readdirSync(current)) {
        if (entry === "node_modules" || entry === ".git") continue;
        pending.push(path.join(current, entry));
      }
      continue;
    }
    if (current.endsWith(".md") || current.endsWith(".markdown")) found.push(current);
  }
  return found.sort();
}

export function checkFile(file: string, ignore: string[]): CheckedLink[] {
  const text = readFileSync(file, "utf8");
  const checked: CheckedLink[] = [];
  for (const link of extractLinks(text)) {
    if (classify(link.target) !== "relative") continue;
    if (isIgnored(link.target, ignore)) continue;
    const resolved = resolveTarget(file, link.target);
    checked.push({ ...link, kind: "relative", source: file, resolved, ok: existsSync(resolved) });
  }
  return checked;
}
