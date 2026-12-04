# Site content

Every word on the site comes from this folder. Edit these files, not the components.

| File                  | What it holds                                                  |
| --------------------- | -------------------------------------------------------------- |
| `profile.json`        | Name, headline, contact links, bio                             |
| `experience.json`     | Jobs and roles (About page timeline)                           |
| `education.json`      | Degrees and diplomas                                           |
| `certifications.json` | Certifications, courses and training                           |
| `projects/*.md`       | One file per project: details at the top, write-up below       |
| `skills.json`         | What the job matcher can match, with evidence for each         |
| `known-terms.json`    | Common terms you **don't** claim, so the matcher can name gaps |

## Rules the build enforces

- **Every skill needs evidence.** An empty `evidence` list stops the build.
- **Evidence must point at something real.** A `projectId`, `roleId`, `educationId` or `certId` must match an entry in the files above, and that entry can't be a draft.
- **No visible TODOs.** Put notes for yourself in the `todo` list (never shown). The text `TODO` anywhere else fails the build, unless the entry has `"draft": true`.
- **Drafts are hidden.** `"draft": true` keeps an entry off the site and out of the matcher.
- **Aliases are lower-case**, because matching ignores case. For words that are also plain English (Go, React, Swift), use `exactCase` instead.
- **A term can't be both a skill and a known term.** If you learn something from `known-terms.json`, move it into `skills.json` with evidence.

In project write-ups, `<!-- TODO: ... -->` comments are removed before the page is built. An empty section is hidden.

## Skill depth

- `work`: used it in a job
- `project`: built something with it
- `study`: learned it on a course, not used in a project yet

Run `npm test` after editing to check everything before you build.
