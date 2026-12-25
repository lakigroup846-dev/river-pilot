# River Pilot skills in this fork

This folder is our fork's catalog of agent skills that we wrote or adapted for
River Pilot. It lives in our repository only — nothing here is sent upstream or
published anywhere else; branch `catalog/skills` (and any later `main`) is the
single home for it.

A River Pilot skill is a folder with a `SKILL.md` (YAML frontmatter `name:` and
`description:`, then the instructions); extra `references/` or `agents/` files
travel with it. River Pilot never runs anything from a skill: it is text an
agent loads with `skill_use` when a task matches its description.

## How to install a skill

Threads whose workspace is inside this repository pick these up automatically
from `.agents/skills/` (repo-local skills are treated as untrusted workspace
context). To make a skill available to every project on a machine, copy its
folder into one of the user skill roots (an earlier root shadows a later one):

1. `<config River Pilot>/skills/` — e.g. `~/.config/river-pilot/skills/`
2. `~/.agents/skills/`
3. `~/.claude/skills/`

```sh
# example: install from this checkout for all projects
mkdir -p ~/.agents/skills
cp -r .agents/skills/normal-tests ~/.agents/skills/
```

## Skills in this catalog

| Folder | What it is | Origin and license |
| --- | --- | --- |
| [`normal-tests`](normal-tests/SKILL.md) | Правила нормальных тестов и доказательной проверки: TDD (RED → GREEN → REFACTOR), маркеры доказательств, negative control, ревью тестов, признаки validation theater | Written for this fork; Apache-2.0 |
| [`fast-anything`](fast-anything/SKILL.md) | Diagnose a slow command, application or local workload with Fast Anything | Adapted from [EL4CTEO/fast-anything](https://github.com/EL4CTEO/fast-anything) (Apache-2.0 or MIT, at your option); River Pilot note added: use the CLI, not MCP |
| [`fast-optimize`](fast-optimize/SKILL.md) | Improve a measured Fast Anything workload with local trials or a focused edit | Same as above |
| [`fast-resources`](fast-resources/SKILL.md) | Measure or reduce memory, CPU, GPU and I/O use with Fast Anything | Same as above |
| [`fast-verify`](fast-verify/SKILL.md) | Check a pull request for performance regressions, review Fast Anything trials, verify a proposed fix | Same as above |

The four `fast-*` skills carry a short "River Pilot note — use the CLI, not
MCP" block after the frontmatter: River Pilot has no MCP client, so the skills
were adapted to run the same commands through `fast-anything <command>` in the
shell.

## What is not in this catalog

- `chief-of-staff-policy/` — the principal's personal commissions, kept on
  the machine (`~/.agents/skills/chief-of-staff-policy/`); not a skill to
  share.
- Orca's skills (`orca-cli`, `orca-computer-use`, `orchestration`) — kept local;
  we do not copy third-party skills without a clear license.

## Adding a skill

- One folder per skill: `.agents/skills/<name>/SKILL.md` with frontmatter
  `name: <name>` and `description: ...`.
- If the skill comes from elsewhere, record the origin here, add its license
  text to `LICENSES/` if it is not already there, and give it an annotation in
  `REUSE.toml` with its real copyright holder and license.
