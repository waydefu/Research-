"""Dependency-free JSON parsing that rejects ambiguous object keys and constants."""
from __future__ import annotations

from decimal import Decimal
import json


def _unique_object(pairs: list[tuple[str, object]]) -> dict:
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON object key")
        result[key] = value
    return result


def _reject_constant(value: str) -> None:
    raise ValueError(f"non-standard JSON constant: {value}")


def loads(source: str):
    """Preserve decimal number lexemes and reject duplicate keys at every depth."""
    return json.loads(source, object_pairs_hook=_unique_object,
                      parse_constant=_reject_constant, parse_float=Decimal)
