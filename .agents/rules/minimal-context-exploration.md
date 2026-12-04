# Minimal Context Exploration & Targeted Investigation

Strictly enforce minimal context discovery and surgical code modifications across all tasks. Prioritize completing tasks with the smallest reasonable context window, the fewest file reads, and zero collateral code alterations.

---

## 1. Targeted Inspection Scope

- **Direct Target Only:** For UI changes, inspect only the immediate target component, its directly imported subcomponents, and necessary style files.
- **No Full Scans:** Never run full repository directory listings, broad recursive searches, or exhaustive tree walks by default.
- **No Unrelated Files:** Do not read architectural overviews, unrelated pages, or irrelevant documentation "just to understand the entire project."
- **Layer Separation:** For frontend-only tasks, do not read or inspect backend routers, controllers, database models, auth handlers, CI/CD pipelines, or deployment configs unless an explicit data-contract requirement mandates it.

---

## 2. Directory & Path Exclusions

Never explore, read, grep, or search within:
- `node_modules/`, `.git/`, `.cache/`
- `dist/`, `build/`, `out/`, `coverage/`
- Generated artifacts, minified bundles, lockfiles, or log directories

Always prefer targeted path lookups (e.g. inspecting a specific file or folder) over broad wildcards.

---

## 3. Scope Expansion Protocol

1. **Default Stance:** Stay constrained to the minimal set of files directly touching the user request.
2. **Justified Expansion:** Expand investigation to secondary files *only* when a concrete dependency, type error, or missing interface contract blocks progress.
3. **Explicit Rationale:** State the exact reason before inspecting files beyond the immediate target component.

---

## 4. Preservation & Surgical Edits

- **Zero Unrequested Refactoring:** Do not rewrite, rename, re-architect, or refactor surrounding working code.
- **Preserve Existing Patterns:** Adhere strictly to existing UI design tokens, color variables, spacing scale, component conventions, and responsive breakpoints.
- **Minimal Diffs:** Keep edits isolated, small, and drop-in compatible.

---

## 5. Targeted Validation

- Run only validation commands directly relevant to the modified code (e.g., target workspace typecheck or specific test file).
- Avoid running whole-repository test matrices or unrelated package builds when verifying localized modifications.
