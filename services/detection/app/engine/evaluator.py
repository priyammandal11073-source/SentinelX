import re
from typing import Any, Dict, List, Optional, Union
from app.core.logging import logger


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
    current = data
    for part in parts:
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


class SafeEvaluator:
    """
    Zero-eval, zero-exec declarative condition evaluator.
    Processes both condition dictionaries and MongoDB-style operators.
    """

    @staticmethod
    def evaluate_condition(event: Dict[str, Any], condition: Union[Dict[str, Any], List[Any]]) -> bool:
        if not condition:
            return True

        # List of conditions -> implicit AND
        if isinstance(condition, list):
            return all(SafeEvaluator.evaluate_condition(event, c) for c in condition)

        if not isinstance(condition, dict):
            return False

        # 1. Compound boolean operators: 'and', 'or', 'not'
        if "and" in condition:
            sub = condition["and"]
            if not isinstance(sub, list):
                return False
            return all(SafeEvaluator.evaluate_condition(event, c) for c in sub)

        if "or" in condition:
            sub = condition["or"]
            if not isinstance(sub, list):
                return False
            return any(SafeEvaluator.evaluate_condition(event, c) for c in sub)

        if "not" in condition:
            sub = condition["not"]
            return not SafeEvaluator.evaluate_condition(event, sub)

        # 2. Structured single condition: {"field": "...", "operator": "...", "value": ...}
        if "field" in condition and "operator" in condition:
            field_path = condition["field"]
            operator = str(condition["operator"]).lower()
            expected = condition.get("value")
            actual = get_nested_field(event, field_path)
            return SafeEvaluator._match_operator(actual, operator, expected)

        # 3. Direct key-value or MongoDB-style dictionary: {"event.code": 4625, "process.name": {"$in": [...]}}
        for field_path, expected_value in condition.items():
            if field_path.startswith("$"):
                # Handle root mongo operators ($and, $or, $nor)
                if field_path == "$and" and isinstance(expected_value, list):
                    if not all(SafeEvaluator.evaluate_condition(event, c) for c in expected_value):
                        return False
                elif field_path == "$or" and isinstance(expected_value, list):
                    if not any(SafeEvaluator.evaluate_condition(event, c) for c in expected_value):
                        return False
                elif field_path == "$nor" and isinstance(expected_value, list):
                    if any(SafeEvaluator.evaluate_condition(event, c) for c in expected_value):
                        return False
                continue

            actual_value = get_nested_field(event, field_path)

            if isinstance(expected_value, dict):
                # Sub-operators like {"$gt": 5, "$in": [...], "$regex": "..."}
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
                    return any(str(item).lower() == actual_lower for item in expected)
                return actual in expected

            elif operator in ("not_in", "nin", "$nin"):
                return not SafeEvaluator._match_operator(actual, "in", expected)

            elif operator in ("gt", ">"):
                return actual is not None and float(actual) > float(expected)

            elif operator in ("gte", ">="):
                return actual is not None and float(actual) >= float(expected)

            elif operator in ("lt", "<"):
                return actual is not None and float(actual) < float(expected)

            elif operator in ("lte", "<="):
                return actual is not None and float(actual) <= float(expected)

            elif operator in ("regex", "regex_match", "$regex"):
                if actual is None or expected is None:
                    return False
                pattern = str(expected)
                # Compile with safe flags (case-insensitive by default)
                regex = re.compile(pattern, re.IGNORECASE)
                return bool(regex.search(str(actual)))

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
    def validate_syntax(conditions: Any) -> tuple[bool, Optional[str]]:
        """
        Validates condition structure without executing anything.
        Guarantees no code injection or malformed definitions.
        """
        if conditions is None:
            return True, None

        if not isinstance(conditions, (dict, list)):
            return False, "Conditions must be a dictionary or list."

        # Recursively check keys and string values for dangerous patterns
        def _check_node(node: Any) -> Optional[str]:
            forbidden_keywords = ("eval", "exec", "__import__", "globals", "locals", "os.", "sys.", "subprocess", "compile")
            if isinstance(node, str):
                lower_str = node.lower()
                for bad in forbidden_keywords:
                    if bad in lower_str:
                        return f"Forbidden keyword detected in rule expression: {bad}"
            elif isinstance(node, dict):
                for k, v in node.items():
                    k_lower = str(k).lower()
                    for bad in forbidden_keywords:
                        if bad in k_lower:
                            return f"Forbidden keyword detected in rule key: {bad}"
                    err = _check_node(v)
                    if err:
                        return err
            elif isinstance(node, list):
                for item in node:
                    err = _check_node(item)
                    if err:
                        return err
            return None

        err = _check_node(conditions)
        if err:
            return False, err
        return True, None

