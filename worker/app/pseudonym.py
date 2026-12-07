"""Replace student names with labels (S1, S2...) before text goes to the AI, and back afterwards."""

from __future__ import annotations

import re


class Pseudonymizer:
    def __init__(self, names: dict[str, str]):
        """names: student id -> display name. Labels follow the order given."""
        self.label_for_id: dict[str, str] = {}
        self.name_for_label: dict[str, str] = {}
        self.id_for_label: dict[str, str] = {}
        for i, (sid, name) in enumerate(names.items(), start=1):
            label = f"S{i}"
            self.label_for_id[sid] = label
            self.name_for_label[label] = name
            self.id_for_label[label] = sid
        pairs = [(n, lbl) for lbl, n in self.name_for_label.items() if n and n.strip()]
        # Longest names first so "Anna Lee" is replaced before "Anna".
        self._pairs = sorted(pairs, key=lambda p: -len(p[0]))

    def mask(self, text: str) -> str:
        for name, label in self._pairs:
            text = re.sub(re.escape(name), label, text, flags=re.I)
            first = name.split()[0]
            if first != name and len(first) > 1:
                text = re.sub(rf"\b{re.escape(first)}\b", label, text, flags=re.I)
        return text

    def unmask(self, text: str) -> str:
        return re.sub(r"\bS(\d+)\b", lambda m: self.name_for_label.get(m.group(0), m.group(0)), text)

    def unmask_obj(self, value):
        if isinstance(value, str):
            return self.unmask(value)
        if isinstance(value, list):
            return [self.unmask_obj(v) for v in value]
        if isinstance(value, dict):
            return {k: self.unmask_obj(v) for k, v in value.items()}
        return value
