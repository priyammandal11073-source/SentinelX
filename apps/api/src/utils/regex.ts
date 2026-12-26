/**
 * Safely escapes arbitrary user input for use in MongoDB $regex queries or RegExp constructors.
 * Prevents ReDoS and regex injection by escaping all regex metacharacters and capping length.
 */
export const DEFAULT_MAX_REGEX_INPUT_LENGTH = 256;
export const MAX_RULE_REGEX_PATTERN_LENGTH = 256;
export const MAX_RULE_REGEX_TEST_INPUT_LENGTH = 16384;

export function escapeRegex(input: string, maxLength = DEFAULT_MAX_REGEX_INPUT_LENGTH): string {
  if (typeof input !== 'string') return '';
  const bounded = input.length > maxLength ? input.slice(0, maxLength) : input;
  return bounded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createSafeRegExp(
  input: string,
  flags = 'i',
  maxLength = DEFAULT_MAX_REGEX_INPUT_LENGTH
): RegExp {
  return new RegExp(escapeRegex(input, maxLength), flags);
}

/**
 * Checks whether a user-supplied regular expression pattern is safe against
 * catastrophic backtracking (ReDoS). Rejects overly long patterns, backreferences,
 * nested quantifiers on groups (e.g. `(a+)+`, `(a|aa)+`, `([a-z]+)*`), and
 * quantified lookarounds.
 */
export function isSafeRegexPattern(
  pattern: string,
  maxLength = MAX_RULE_REGEX_PATTERN_LENGTH
): boolean {
  if (typeof pattern !== 'string' || pattern.length === 0 || pattern.length > maxLength) {
    return false;
  }

  // Reject backreferences (\1..\9) which can trigger exponential backtracking
  if (/(^|[^\\])(\\\\)*\\[1-9]/.test(pattern)) {
    return false;
  }

  // Track group stack to detect nested quantifiers or quantified alternations/lookarounds
  const groupStack: Array<{ hasQuantifier: boolean; hasAlternation: boolean; isLookaround: boolean }> = [];
  let inCharClass = false;
  let escaped = false;

  const isQuantifierAt = (idx: number): number => {
    const ch = pattern[idx];
    if (ch === '+' || ch === '*') {
      return pattern[idx + 1] === '?' ? 2 : 1;
    }
    if (ch === '{') {
      const m = pattern.slice(idx).match(/^\{\d+(,\d*)?\}\??/);
      if (m) return m[0].length;
    }
    return 0;
  };

  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inCharClass) {
      if (ch === ']') {
        inCharClass = false;
      }
      continue;
    }
    if (ch === '[') {
      inCharClass = true;
      continue;
    }
    if (ch === '(') {
      const lookaround = pattern[i + 1] === '?' && (pattern[i + 2] === '=' || pattern[i + 2] === '!' || (pattern[i + 2] === '<' && (pattern[i + 3] === '=' || pattern[i + 3] === '!')));
      groupStack.push({ hasQuantifier: false, hasAlternation: false, isLookaround: lookaround });
      continue;
    }
    if (ch === '|') {
      if (groupStack.length > 0) {
        groupStack[groupStack.length - 1].hasAlternation = true;
      }
      continue;
    }
    if (ch === ')') {
      const popped = groupStack.pop();
      if (!popped) return false;
      const qLen = isQuantifierAt(i + 1);
      if (qLen > 0) {
        // Reject quantified groups that contain quantifiers, alternations, or lookarounds
        if (popped.hasQuantifier || popped.hasAlternation || popped.isLookaround) {
          return false;
        }
        // Propagate quantifier presence to enclosing parent group
        if (groupStack.length > 0) {
          groupStack[groupStack.length - 1].hasQuantifier = true;
        }
        i += qLen;
      } else if (popped.hasQuantifier && groupStack.length > 0) {
        groupStack[groupStack.length - 1].hasQuantifier = true;
      }
      continue;
    }

    const qLen = isQuantifierAt(i);
    if (qLen > 0) {
      if (groupStack.length > 0) {
        groupStack[groupStack.length - 1].hasQuantifier = true;
      }
      // Reject immediately adjacent duplicate/stacked quantifiers like `a++` or `a**`
      const nextAfter = i + qLen;
      if (nextAfter < pattern.length && isQuantifierAt(nextAfter) > 0) {
        return false;
      }
      i += qLen - 1;
    }
  }

  if (inCharClass || groupStack.length !== 0) {
    return false;
  }

  // Reject consecutive unbounded wildcards (e.g., `.*.*`, `.+.+`)
  if (/(\.\*|\.\+)(\.\*|\.\+)/.test(pattern)) {
    return false;
  }

  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

/**
 * Compiles a validated, ReDoS-safe regular expression for rule dry-run evaluation.
 * Returns null if the pattern is unsafe or invalid.
 */
export function compileSafeRuleRegex(
  pattern: string,
  flags = 'i',
  maxLength = MAX_RULE_REGEX_PATTERN_LENGTH
): RegExp | null {
  if (!isSafeRegexPattern(pattern, maxLength)) {
    return null;
  }
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}
