import type { CheckedLink } from "./links.ts";

export interface Summary {
  total: number;
  broken: number;
  files: number;
}

export function summarize(links: CheckedLink[]): Summary {
  const files = new Set(links.map((link) => link.source));
  return {
    total: links.length,
    broken: links.filter((link) => !link.ok).length,
    files: files.size,
  };
}

export function formatText(links: CheckedLink[]): string {
  const lines = links.map((link) => {
    const where = `${link.source}:${link.line}:${link.column}`;
    return link.ok
      ? `${where} ok ${link.target}`
      : `${where} missing ${link.target} -> ${link.resolved}`;
  });
  const summary = summarize(links);
  lines.push(`checked ${summary.total} links in ${summary.files} files, ${summary.broken} missing`);
  return lines.join("\n");
}

export function formatJsonl(links: CheckedLink[]): string {
  return links
    .map((link) =>
      JSON.stringify({
        source: link.source,
        line: link.line,
        column: link.column,
        target: link.target,
        resolved: link.resolved,
        ok: link.ok,
      }),
    )
    .join("\n");
}
