# mdlinks-cli

`mdlinks` walks Markdown files, pulls out relative links and tells you which
targets are missing. External URLs, in-page anchors and absolute paths are
skipped, so the check runs offline.

## Quick start

```sh
node --experimental-strip-types src/cli.ts docs/ --ignore http
```

```text
docs/guide.md:12:5 missing ./setup.md -> docs/setup.md
docs/index.md:4:1 ok ./intro.md
checked 2 links in 2 files, 1 missing
```

The command exits with `1` when a target is missing and `0` when the tree is
clean, so it drops straight into a pre-commit hook or a CI job.

## How it works

1. Every `.md` and `.markdown` file under the given paths is collected.
2. Inline links, images and reference definitions are pulled out line by line;
   fenced code blocks are skipped.
3. Only relative targets are resolved against the file that contains them and
   checked on disk.
4. Results are printed as text or as JSON Lines.

## Options

| flag | meaning |
| --- | --- |
| `--ignore <pattern>` | skip targets that start with `pattern`; repeatable |
| `--format text` | human readable output, the default |
| `--format jsonl` | one JSON object per link |
| `--only-broken` | hide links that resolve |
| `--help` | print usage |

## Output formats

`text` prints `file:line:column status target` and closes with a summary line.
`jsonl` prints one object per link with `source`, `line`, `column`, `target`,
`resolved` and `ok` fields, ready for `jq` or a log shipper.

## Project layout

```text
src/links.ts    extraction, classification, filesystem checks
src/report.ts   text and JSON Lines rendering
src/cli.ts      argument parsing and exit codes
tests/          node:test suites
```

## Development and tests

```sh
git clone https://github.com/jmcd22/mdlinks-cli
cd mdlinks-cli
node --experimental-strip-types --test tests/
```

There is no build step and nothing to install; Node 22 strips the types on the
fly.

## Limitations

Reference definitions are checked as written, so links that depend on heading
text are not verified. A directory symlink is followed once per path.
