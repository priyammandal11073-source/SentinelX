---
name: minimal-code-change
description: >-
  Use this skill to guide surgical, minimal-context code modifications. Applies
  when making UI updates, bug fixes, or localized adjustments where exploration
  must be tightly constrained to target files, collateral changes prevented, and
  existing conventions strictly preserved.
---

# Minimal Code Change Workflow

This skill outlines the standard operating procedure for completing localized tasks with the smallest possible context footprint, minimum file reads, and zero unnecessary code mutations.

---

## Operating Philosophy

1. **Surgical Precision:** Touch only the lines required to satisfy the request.
2. **Context Economy:** Every unnecessary file read consumes model context and introduces distraction. Locate the target file immediately and stop exploring.
3. **Preservation Over Perfection:** Never refactor, clean up, or modernize working code that was not requested by the user.

---

## Step-by-Step Execution Procedure

### Step 1: Identify the Target File Directly
- Identify the exact target component or file from the user's prompt or a single targeted lookup.
- **Do not** run recursive codebase scans, global text searches across the entire repo, or broad `dir` / `ls` listings.
- If the path is unknown, search only within the relevant subdirectory (e.g., `apps/web/src/components/<module>/`).

### Step 2: Read Only Immediate Dependencies
- Read the target component and note only its directly imported dependencies and relevant stylesheet rules.
- **Do not** inspect backend routes, API controllers, database schemas, or authentication logic for frontend tasks unless an interface contract mismatch explicitly requires it.
- **Strictly ignore:** `node_modules`, `.git`, `dist`, `build`, `coverage`, and generated assets.

### Step 3: Justify Any Scope Expansion
If the change cannot be completed within the target file alone:
1. Explain specifically why scope expansion is required (e.g., "Updating the prop type definition in `types.ts` is required because the component interface changed").
2. Inspect only the single blocking file.
3. Return immediately to the target component.

### Step 4: Apply Surgical Edits
- Replace only the minimal block of code needed.
- Preserve all existing styling conventions:
  - Exact design tokens (Tailwind classes, CSS variables)
  - Color palettes and theme boundaries (Dark/Light mode values)
  - Responsive breakpoints (`sm:`, `md:`, `lg:`)
  - Formatting and indentation style
- Do not reformat unchanged functions or reorder unrelated imports.

### Step 5: Run Targeted Validation
- Execute only the validation check corresponding to the changed layer:
  - Web UI changes: run web typecheck or component build.
  - API changes: run API typecheck or specific unit test file.
- Avoid running whole-repository test suites when only a localized UI element was modified.

---

## Anti-Patterns Checklist

| Anti-Pattern | Correct Behavior |
|---|---|
| Grepping the whole repo for a common keyword | Searching only within the specific feature directory |
| Reading backend schemas to fix a button color | Inspecting only the target button component and CSS |
| Refactoring helper functions while fixing a bug | Touching only the broken logic |
| Re-styling adjacent components for "consistency" | Preserving existing sibling UI exactly as-is |
| Running all repository tests for a minor CSS change | Running only the web typecheck or build |
