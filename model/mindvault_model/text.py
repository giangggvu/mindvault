"""Text normalisation and syllable tokenisation.

Vietnamese is written with spaces between syllables, so a syllable tokenizer is
just "split on anything that is not a letter or a digit".

IMPORTANT: this module is ported 1:1 to TypeScript in
`src/model/text.ts`. If you change anything here, change it there too and
re-run the parity test (`npm test -- parity`).
"""

from __future__ import annotations

import unicodedata


def _is_kept(ch: str) -> bool:
    """Keep Unicode letters (L*) and numbers (N*). Mirrors /[\\p{L}\\p{N}]/u."""
    return unicodedata.category(ch)[0] in ("L", "N")


def normalize(text: str) -> str:
    """NFC-normalise, lowercase, replace every non letter/digit with a space."""
    text = unicodedata.normalize("NFC", text).lower()
    cleaned = "".join(ch if _is_kept(ch) else " " for ch in text)
    return " ".join(cleaned.split())


def tokenize(text: str) -> list[str]:
    """Split normalised text into syllables."""
    normalized = normalize(text)
    return normalized.split(" ") if normalized else []


def build_terms(text: str, ngram_max: int = 2) -> list[str]:
    """Return syllable n-grams (1..ngram_max), joined with a single space.

    Two-syllable n-grams matter for Vietnamese because most words
    ("vui vẻ", "lo lắng", "thất vọng") are two syllables long.
    """
    tokens = tokenize(text)
    terms: list[str] = []
    for n in range(1, ngram_max + 1):
        for i in range(len(tokens) - n + 1):
            terms.append(" ".join(tokens[i : i + n]))
    return terms


class TermBuilder:
    """Picklable callable used as the `analyzer` of TfidfVectorizer."""

    def __init__(self, ngram_max: int = 2) -> None:
        self.ngram_max = ngram_max

    def __call__(self, text: str) -> list[str]:
        return build_terms(text, self.ngram_max)
