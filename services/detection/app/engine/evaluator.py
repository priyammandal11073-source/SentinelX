from functools import lru_cache
import re
from typing import Any, Dict, List, Optional, Pattern, Tuple, Union
from app.core.logging import logger

MAX_REGEX_LEN = 250
MAX_REGEX_INPUT_LEN = 16384
MAX_CONDITION_DEPTH = 16

REDOS_PATTERNS = [
    re.compile(r"\([^\)]*[\+\*\?][^\)]*\)[\+\*\?]"),                 # Nested quantifiers with inner chars/non-greedy e.g. (a+b?)+, (a+.)+, (a+?)+
    re.compile(r"\([^\)]*[\+\*\?][^\)]*\)\{[0-9]+,"),                # Nested like (a+b?){2,}
    re.compile(r"\([^\)]*\{[0-9]+,?[0-9]*\}[^\)]*\)[\+\*\?]"),       # Nested like (a{2,}x)+
    re.compile(r"\([^\)]*\|[^\)]*\)[\+\*\?]"),                       # Quantified alternation like (a|aa)+ or (a|b)+?
    re.compile(r"\([^\)]*\|[^\)]*\)\{[0-9]+,"),                      # Bounded-quantified alternation
    re.compile(r"(\.\*|\.\+).*(\.\*|\.\+)"),                         # Multiple unbounded wildcards (.*.*)
    re.compile(r"\\[1-9][0-9]*[\+\*\{]"),                            # Quantified backreference
    re.compile(r"(\\[wdsWDS]|\.)[\+\*]\??\1[\+\*]"),                 # Overlapping adjacent quantifiers e.g. \w+\w+, .+.+
    re.compile(r"([A-Za-z0-9_])[\+\*]\??\1[\+\*]"),                  # Overlapping adjacent char quantifiers e.g. a+a+, a+?a+
    re.compile(r"(\[[^\]]+\])[\+\*]\??\1[\+\*]"),                    # Overlapping adjacent char-class quantifiers e.g. [a-z]+[a-z]+
]

FORBIDDEN_CODE_PATTERNS = [
    ("eval(", re.compile(r"\beval\s*\(", re.IGNORECASE)),
    ("exec(", re.compile(r"\bexec\s*\(", re.IGNORECASE)),
    ("__import__", re.compile(r"__import__", re.IGNORECASE)),
    ("globals(", re.compile(r"\bglobals\s*\(", re.IGNORECASE)),
    ("locals(", re.compile(r"\blocals\s*\(", re.IGNORECASE)),
    ("os.", re.compile(r"\bos\.[a-z_]", re.IGNORECASE)),
    ("sys.", re.compile(r"\bsys\.[a-z_]", re.IGNORECASE)),
    ("subprocess", re.compile(r"\bsubprocess\b", re.IGNORECASE)),
    ("compile(", re.compile(r"\bcompile\s*\(", re.IGNORECASE)),
    ("open(", re.compile(r"\bopen\s*\(", re.IGNORECASE)),
    ("importlib", re.compile(r"\bimportlib\b", re.IGNORECASE)),
    ("__builtins__", re.compile(r"__builtins__", re.IGNORECASE)),
    ("system(", re.compile(r"\bsystem\s*\(", re.IGNORECASE)),
]

VALID_OPERATORS = {
    "eq", "equal", "==",
    "neq", "ne", "!=",
    "contains", "icontains",
    "startswith", "istartswith",
    "endswith", "iendswith",
    "in", "$in",
    "not_in", "nin", "$nin",
    "gt", ">",
    "gte", ">=",
    "lt", "<",
    "lte", "<=",
    "regex", "regex_match", "$regex",
    "exists", "$exists",
}

VALID_ROOT_DOLLAR_OPERATORS = {"$and", "$or", "$nor", "$not"}
VALID_SUB_DOLLAR_OPERATORS = {
    "$eq", "$equal",
    "$neq", "$ne",
    "$contains", "$icontains",
    "$startswith", "$istartswith",
    "$endswith", "$iendswith",
    "$in", "$not_in", "$nin",
    "$gt", "$gte", "$lt", "$lte",
    "$regex", "$regex_match",
    "$exists",
}
_BOOLEAN_KEYS = frozenset({"and", "or", "not", "$not"})


def _parse_repeating_quantifier(pattern: str, idx: int) -> Tuple[bool, int]:
    """
    Checks if pattern[idx:] starts with a repeating quantifier (+, *, {m,}, {m,n} with n > 1).
    Returns (is_repeating, next_index).
    """
    n = len(pattern)
    if idx >= n:
        return False, idx
    ch = pattern[idx]
    if ch in ("+", "*"):
        nxt = idx + 1
        if nxt < n and pattern[nxt] in ("?", "+"):
            nxt += 1
        return True, nxt
    if ch == "{":
        m = re.match(r"\{(\d+)(?:,(\d*))?\}", pattern[idx:])
        if m:
            nxt = idx + m.end()
            if nxt < n and pattern[nxt] in ("?", "+"):
                nxt += 1
            min_v = int(m.group(1))
            max_str = m.group(2)
            if max_str is None:
                return min_v > 1, nxt
            if max_str == "" or int(max_str) > 1:
                return True, nxt
            return False, nxt
    return False, idx


def _has_catastrophic_nesting(pattern: str) -> bool:
    """
    Parenthesis-aware scanner rejecting nested quantifiers (including nested groups like ((a)+)+,
    inner chars like (a+b?)+, non-greedy like (a+?)+) and quantified alternations while ignoring
    escaped characters, group prefixes (?...), and character classes [...].
    """
    stack: List[Dict[str, bool]] = []
    in_char_class = False
    i = 0
    n = len(pattern)

    while i < n:
        ch = pattern[i]
        if ch == "\\":
            i += 2
            continue

        if in_char_class:
            if ch == "]":
                in_char_class = False
            i += 1
            continue

        if ch == "[":
            in_char_class = True
            i += 1
            if i < n and pattern[i] == "^":
                i += 1
            if i < n and pattern[i] == "]":
                i += 1
            continue

        if ch == "(":
            stack.append({"has_quantifier": False, "has_alternation": False})
            i += 1
            # Skip group extension prefix (?...), e.g. (?:, (?i), (?i:, (?=, (?!, (?<=, (?<!, (?P<name>
            if i < n and pattern[i] == "?":
                i += 1
                if i < n and pattern[i] in (":", "=", "!"):
                    i += 1
                elif i < n and pattern[i] == "<" and i + 1 < n and pattern[i + 1] in ("=", "!"):
                    i += 2
                elif i < n and pattern[i] == "P" and i + 1 < n and pattern[i + 1] == "<":
                    end_name = pattern.find(">", i + 2)
                    if end_name != -1:
                        i = end_name + 1
                else:
                    while i < n and pattern[i] in "aiLmsux-":
                        i += 1
                    if i < n and pattern[i] == ":":
                        i += 1
            continue

        if ch == ")":
            frame = stack.pop() if stack else {"has_quantifier": False, "has_alternation": False}
            is_rep, nxt = _parse_repeating_quantifier(pattern, i + 1)
            if is_rep:
                if frame["has_quantifier"] or frame["has_alternation"]:
                    return True
                if stack:
                    stack[-1]["has_quantifier"] = True
                i = nxt
                continue
            else:
                if stack:
                    if frame["has_quantifier"]:
                        stack[-1]["has_quantifier"] = True
                    if frame["has_alternation"]:
                        stack[-1]["has_alternation"] = True
                # If followed by optional '?' inside a parent group, mark quantifier on parent
                if i + 1 < n and pattern[i + 1] == "?":
                    if stack:
                        stack[-1]["has_quantifier"] = True
                    i += 2
                    continue
                i += 1
                continue

        if ch == "|":
            if stack:
                stack[-1]["has_alternation"] = True
            i += 1
            continue

        if ch in ("+", "*", "?"):
            if stack:
                stack[-1]["has_quantifier"] = True
            i += 1
            continue

        if ch == "{":
            m = re.match(r"\{(\d+)(?:,(\d*))?\}", pattern[i:])
            if m:
                if stack:
                    stack[-1]["has_quantifier"] = True
                i += m.end()
                continue

        i += 1

    return False


@lru_cache(maxsize=512)
def _compile_cached_regex(pattern: str) -> Pattern[str]:
    return re.compile(pattern, re.IGNORECASE)


def _validate_regex_pattern(pattern: str) -> Optional[str]:
    if len(pattern) > MAX_REGEX_LEN:
        return f"Regex pattern exceeds length bound ({len(pattern)} > {MAX_REGEX_LEN})"
    if _has_catastrophic_nesting(pattern):
        return f"Potentially catastrophic ReDoS regex pattern: {pattern}"
    for redos in REDOS_PATTERNS:
        if redos.search(pattern):
            return f"Potentially catastrophic ReDoS regex pattern: {pattern}"
    try:
        _compile_cached_regex(pattern)
    except re.error as exc:
        return f"Invalid regex syntax: {exc}"
    return None


def get_nested_field(data: Dict[str, Any], path: str) -> Any:
    """
    Safely retrieves a nested value from a dictionary using dot notation (e.g., 'event.code' or 'user.name').
    Supports '@timestamp' and other CES fields.
    """
    if not isinstance(data, dict):
        return None

    # Handle exact key match first (e.g. '@timestamp')
    if path in data:
        return data[path]

    parts = path.split(".")
    current: Any = data
    for part in parts:
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


class SafeEvaluator:
    """
    Zero-eval, zero-exec declarative condition evaluator.
    Processes compound boolean groups ('and', 'or', 'not'), structured conditions,
    and MongoDB-style operators with strict type checking and ReDoS protection.
    """

    @staticmethod
    def evaluate_condition(
        event: Dict[str, Any],
        condition: Union[Dict[str, Any], List[Any]],
        _depth: int = 0,
    ) -> bool:
        if _depth > MAX_CONDITION_DEPTH:
            logger.warning("Condition nesting exceeded MAX_CONDITION_DEPTH (%d); failing closed", MAX_CONDITION_DEPTH)
            return False

        if not condition:
            return True

        # List of conditions -> implicit AND
        if isinstance(condition, list):
            return all(SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in condition)

        if not isinstance(condition, dict):
            return False

        # 1. Compound boolean operators: 'and', 'or', 'not', '$not'
        if "and" in condition:
            sub = condition["and"]
            if not isinstance(sub, list):
                return False
            if not all(SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in sub):
                return False

        if "or" in condition:
            sub = condition["or"]
            if not isinstance(sub, list):
                return False
            if not any(SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in sub):
                return False

        if "not" in condition:
            sub = condition["not"]
            if SafeEvaluator.evaluate_condition(event, sub, _depth + 1):
                return False

        if "$not" in condition:
            sub = condition["$not"]
            if SafeEvaluator.evaluate_condition(event, sub, _depth + 1):
                return False

        # If it only had compound boolean keys, return True
        if all(k in _BOOLEAN_KEYS for k in condition.keys()):
            return True

        # 2. Structured single condition: {"field": "...", "operator": "...", "value": ...}
        if "field" in condition and "operator" in condition:
            field_path = condition["field"]
            operator = str(condition["operator"]).lower()
            expected = condition.get("value")
            actual = get_nested_field(event, field_path)
            return SafeEvaluator._match_operator(actual, operator, expected)

        # 3. Direct key-value or MongoDB-style dictionary: {"event.code": 4625, "process.name": {"$in": [...]}}
        for field_path, expected_value in condition.items():
            if field_path in _BOOLEAN_KEYS:
                continue

            if field_path.startswith("$"):
                # Handle root mongo operators ($and, $or, $nor); fail closed on unknown or malformed
                if field_path == "$and":
                    if not isinstance(expected_value, list) or not all(
                        SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in expected_value
                    ):
                        return False
                elif field_path == "$or":
                    if not isinstance(expected_value, list) or not any(
                        SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in expected_value
                    ):
                        return False
                elif field_path == "$nor":
                    if not isinstance(expected_value, list) or any(
                        SafeEvaluator.evaluate_condition(event, c, _depth + 1) for c in expected_value
                    ):
                        return False
                else:
                    logger.warning("Unrecognized root operator '%s'; failing closed", field_path)
                    return False
                continue

            actual_value = get_nested_field(event, field_path)

            if isinstance(expected_value, dict):
                # Sub-operators like {"$gt": 5, "$in": [...], "$regex": "..."}
                if not expected_value:
                    return False
                for op, val in expected_value.items():
                    op_normalized = op.lstrip("$").lower()
                    if not SafeEvaluator._match_operator(actual_value, op_normalized, val):
                        return False
            else:
                # Direct equality check
                if not SafeEvaluator._match_operator(actual_value, "eq", expected_value):
                    return False

        return True

    @staticmethod
    def _match_operator(actual: Any, operator: str, expected: Any) -> bool:
        """
        Executes strict type-safe comparison without code evaluation.
        """
        try:
            if operator in ("eq", "equal", "=="):
                if actual is None and expected is None:
                    return True
                if actual is None or expected is None:
                    return False
                if isinstance(actual, bool) != isinstance(expected, bool):
                    return False
                if isinstance(actual, str) and isinstance(expected, str):
                    return actual.lower() == expected.lower()
                return actual == expected

            elif operator in ("neq", "ne", "!="):
                return not SafeEvaluator._match_operator(actual, "eq", expected)

            elif operator in ("contains", "icontains"):
                if actual is None or expected is None:
                    return False
                actual_str = str(actual).lower()
                expected_str = str(expected).lower()
                return expected_str in actual_str

            elif operator in ("startswith", "istartswith"):
                if actual is None or expected is None:
                    return False
                return str(actual).lower().startswith(str(expected).lower())

            elif operator in ("endswith", "iendswith"):
                if actual is None or expected is None:
                    return False
                return str(actual).lower().endswith(str(expected).lower())

            elif operator in ("in", "$in"):
                if actual is None or expected is None:
                    return False
                if not isinstance(expected, (list, set, tuple)):
                    return False
                if isinstance(actual, str):
                    actual_lower = actual.lower()
                    return any(
                        not isinstance(item, bool) and str(item).lower() == actual_lower
                        for item in expected
                    )
                return any(
                    isinstance(actual, bool) == isinstance(item, bool) and actual == item
                    for item in expected
                )

            elif operator in ("not_in", "nin", "$nin"):
                if actual is None or not isinstance(expected, (list, set, tuple)):
                    return False
                return not SafeEvaluator._match_operator(actual, "in", expected)

            elif operator in ("gt", ">"):
                if actual is None or expected is None or isinstance(actual, bool) or isinstance(expected, bool):
                    return False
                return float(actual) > float(expected)

            elif operator in ("gte", ">="):
                if actual is None or expected is None or isinstance(actual, bool) or isinstance(expected, bool):
                    return False
                return float(actual) >= float(expected)

            elif operator in ("lt", "<"):
                if actual is None or expected is None or isinstance(actual, bool) or isinstance(expected, bool):
                    return False
                return float(actual) < float(expected)

            elif operator in ("lte", "<="):
                if actual is None or expected is None or isinstance(actual, bool) or isinstance(expected, bool):
                    return False
                return float(actual) <= float(expected)

            elif operator in ("regex", "regex_match", "$regex"):
                if actual is None or expected is None:
                    return False
                pattern = str(expected)
                err = _validate_regex_pattern(pattern)
                if err:
                    logger.warning("Regex rejected: %s", err)
                    return False
                regex = _compile_cached_regex(pattern)
                actual_str = str(actual)
                if len(actual_str) > MAX_REGEX_INPUT_LEN:
                    logger.debug(
                        "Truncating regex input from %d to %d characters",
                        len(actual_str),
                        MAX_REGEX_INPUT_LEN,
                    )
                    actual_str = actual_str[:MAX_REGEX_INPUT_LEN]
                return bool(regex.search(actual_str))

            elif operator in ("exists", "$exists"):
                expected_bool = bool(expected)
                is_present = actual is not None
                return is_present == expected_bool

            else:
                logger.warning("Unrecognized rule operator '%s'", operator)
                return False

        except Exception as e:
            logger.debug("SafeEvaluator operator '%s' error: %s", operator, str(e))
            return False

    @staticmethod
    def validate_syntax(conditions: Any) -> Tuple[bool, Optional[str]]:
        """
        Validates condition structure without executing anything.
        Guarantees no code injection, bounded nesting depth, bounded regex complexity,
        and supported operators (including $-prefixed operators).
        """
        if conditions is None:
            return True, None

        if not isinstance(conditions, (dict, list)):
            return False, "Conditions must be a dictionary or list."

        def _check_forbidden(text: str, context: str) -> Optional[str]:
            stripped = text.strip().lower()
            if context == "rule key" and stripped in ("eval", "exec"):
                return f"Forbidden keyword detected in {context}: {stripped}"
            for label, pat in FORBIDDEN_CODE_PATTERNS:
                if pat.search(text):
                    return f"Forbidden keyword detected in {context}: {label}"
            return None

        def _check_node(node: Any, depth: int, is_sub_operator_dict: bool = False) -> Optional[str]:
            if depth > MAX_CONDITION_DEPTH:
                return f"Condition nesting exceeds maximum depth ({MAX_CONDITION_DEPTH})"

            if isinstance(node, str):
                return _check_forbidden(node, "rule expression")
            elif isinstance(node, dict):
                # Structured condition
                is_structured = "field" in node and "operator" in node
                if is_structured:
                    op = str(node["operator"]).lower()
                    if op not in VALID_OPERATORS:
                        return f"Unsupported operator '{op}'"
                    val = node.get("value")
                    if op in ("regex", "regex_match", "$regex") and isinstance(val, str):
                        regex_err = _validate_regex_pattern(val)
                        if regex_err:
                            return regex_err

                for k, v in node.items():
                    key_str = str(k)
                    key_err = _check_forbidden(key_str, "rule key")
                    if key_err:
                        return key_err

                    k_low = key_str.lower()

                    if key_str.startswith("$"):
                        if is_sub_operator_dict:
                            if k_low not in VALID_SUB_DOLLAR_OPERATORS:
                                return f"Unsupported operator '{key_str}'"
                        else:
                            if k_low not in VALID_ROOT_DOLLAR_OPERATORS:
                                return f"Unsupported root operator '{key_str}'"
                            if k_low in ("$and", "$or", "$nor") and not isinstance(v, list):
                                return f"Operator '{key_str}' requires a list value"

                    if not is_sub_operator_dict and k_low in ("and", "or") and not isinstance(v, list):
                        return f"Operator '{key_str}' requires a list value"

                    # Validate MongoDB-style regex sub-operators as well
                    if k_low in ("$regex", "regex", "regex_match") and isinstance(v, str):
                        regex_err = _validate_regex_pattern(v)
                        if regex_err:
                            return regex_err

                    # Determine whether child dict is a field sub-operator map
                    next_is_sub = (
                        not is_sub_operator_dict
                        and not is_structured
                        and k_low not in _BOOLEAN_KEYS
                        and k_low not in VALID_ROOT_DOLLAR_OPERATORS
                        and isinstance(v, dict)
                    )
                    err = _check_node(v, depth + 1, is_sub_operator_dict=next_is_sub)
                    if err:
                        return err
            elif isinstance(node, list):
                for item in node:
                    err = _check_node(item, depth + 1, is_sub_operator_dict=False)
                    if err:
                        return err
            return None

        err = _check_node(conditions, 0, is_sub_operator_dict=False)
        if err:
            return False, err
        return True, None

    @staticmethod
    def validate_detection_logic(logic: Any) -> Tuple[bool, Optional[str]]:
        """
        Validates query_conditions, exceptions, and sequence_steps of a DetectionLogic object.
        """
        is_valid, err = SafeEvaluator.validate_syntax(getattr(logic, "query_conditions", None))
        if not is_valid:
            return False, err

        exceptions = getattr(logic, "exceptions", None) or []
        for idx, exc in enumerate(exceptions):
            is_valid, err = SafeEvaluator.validate_syntax(exc)
            if not is_valid:
                return False, f"Invalid exception[{idx}]: {err}"

        sequence_steps = getattr(logic, "sequence_steps", None) or []
        for idx, step in enumerate(sequence_steps):
            if not isinstance(step, dict):
                return False, f"Invalid sequence_steps[{idx}]: must be a dictionary"
            cond: Any = None
            for wrapper_key in ("condition", "conditions", "query_conditions", "match"):
                if wrapper_key in step and step[wrapper_key] is not None:
                    cond = step[wrapper_key]
                    break
            if cond is None:
                cond = {k: v for k, v in step.items() if k not in ("min_count", "count")}
            is_valid, err = SafeEvaluator.validate_syntax(cond)
            if not is_valid:
                return False, f"Invalid sequence_steps[{idx}]: {err}"

        return True, None

    @staticmethod
    def evaluate_with_details(
        event: Dict[str, Any],
        query_conditions: Union[Dict[str, Any], List[Any]],
        exceptions: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[bool, List[str], Optional[str]]:
        """
        Evaluates conditions against a test event, extracting human-readable match traces
        and checking exceptions. Evaluates sibling compound/field keys identically to evaluate_condition.
        """
        matched_traces: List[str] = []

        def _collect_traces(cond: Any, depth: int = 0) -> bool:
            if depth > MAX_CONDITION_DEPTH:
                logger.warning("Condition nesting exceeded MAX_CONDITION_DEPTH (%d); failing closed", MAX_CONDITION_DEPTH)
                return False

            if not cond:
                return True

            if isinstance(cond, list):
                return all(_collect_traces(c, depth + 1) for c in cond)

            if not isinstance(cond, dict):
                return False

            # 1. Compound boolean keys (evaluated alongside any sibling keys)
            if "and" in cond:
                if not isinstance(cond["and"], list) or not all(_collect_traces(c, depth + 1) for c in cond["and"]):
                    return False

            if "or" in cond:
                if not isinstance(cond["or"], list) or not any(_collect_traces(c, depth + 1) for c in cond["or"]):
                    return False

            if "not" in cond:
                if SafeEvaluator.evaluate_condition(event, cond["not"], depth + 1):
                    return False

            if "$not" in cond:
                if SafeEvaluator.evaluate_condition(event, cond["$not"], depth + 1):
                    return False

            if all(k in _BOOLEAN_KEYS for k in cond.keys()):
                return True

            # 2. Structured single condition
            if "field" in cond and "operator" in cond:
                f = cond["field"]
                op = cond["operator"]
                v = cond.get("value")
                act = get_nested_field(event, f)
                res = SafeEvaluator._match_operator(act, str(op).lower(), v)
                if res:
                    matched_traces.append(f"{f} {op} {repr(v)} (actual: {repr(act)})")
                return res

            # 3. Direct map (including MongoDB-style $and / $or / $nor)
            all_match = True
            for f, val in cond.items():
                if f in _BOOLEAN_KEYS:
                    continue
                if f == "$and":
                    if not isinstance(val, list) or not all(_collect_traces(c, depth + 1) for c in val):
                        all_match = False
                    continue
                if f == "$or":
                    if not isinstance(val, list) or not any(_collect_traces(c, depth + 1) for c in val):
                        all_match = False
                    continue
                if f == "$nor":
                    if not isinstance(val, list) or any(SafeEvaluator.evaluate_condition(event, c, depth + 1) for c in val):
                        all_match = False
                    continue
                if f.startswith("$"):
                    logger.warning("Unrecognized root operator '%s'; failing closed", f)
                    return False

                act = get_nested_field(event, f)
                if isinstance(val, dict):
                    if not val:
                        all_match = False
                        continue
                    for sub_op, sub_val in val.items():
                        op_clean = sub_op.lstrip("$").lower()
                        m = SafeEvaluator._match_operator(act, op_clean, sub_val)
                        if m:
                            matched_traces.append(f"{f} {op_clean} {repr(sub_val)} (actual: {repr(act)})")
                        else:
                            all_match = False
                else:
                    m = SafeEvaluator._match_operator(act, "eq", val)
                    if m:
                        matched_traces.append(f"{f} == {repr(val)} (actual: {repr(act)})")
                    else:
                        all_match = False
            return all_match

        main_match = _collect_traces(query_conditions, 0) if query_conditions else True

        if not main_match:
            return False, [], None

        # Check exceptions / exclusions
        if exceptions:
            for exc in exceptions:
                if SafeEvaluator.evaluate_condition(event, exc):
                    exc_str = str(exc)
                    return False, matched_traces, f"Excluded by rule exception: {exc_str}"

        return True, matched_traces, None
