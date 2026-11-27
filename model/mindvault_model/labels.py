"""The 7 emotion labels of UIT-VSMEC, in the order the model outputs them."""

from __future__ import annotations

# Order = column order of the classifier's probability output. The app reads
# this list from manifest.json, so it is the single source of truth.
LABELS: list[str] = [
    "enjoyment",
    "sadness",
    "anger",
    "fear",
    "disgust",
    "surprise",
    "other",
]

# Vietnamese display names (also used by the app).
LABELS_VI: dict[str, str] = {
    "enjoyment": "Vui",
    "sadness": "Buồn",
    "anger": "Giận",
    "fear": "Sợ",
    "disgust": "Ghê sợ",
    "surprise": "Ngạc nhiên",
    "other": "Khác",
}


def canonical(name: str) -> str:
    """Map a raw label string to one of LABELS.

    The original UIT-VSMEC spreadsheets use capitalised English names
    ("Enjoyment", "Other"), so matching is case-insensitive.
    """
    key = name.strip().lower()
    if key not in LABELS:
        raise ValueError(f"Unknown emotion label: {name!r}")
    return key
