"""Filter: Bausteine, die nacheinander auf ein Event-Log angewendet werden.

Neue Filter: Spezifikation in `specs.py` ergänzen, Funktion in `apply.py` schreiben und in
`HANDLERS` registrieren.
"""

from app.services.filters.apply import FilterError, apply_filters
from app.services.filters.specs import FilterSpec

__all__ = ["FilterError", "FilterSpec", "apply_filters"]
