import unicodedata

from mindvault_model.text import build_terms, normalize, tokenize


def test_normalize_lowercases_and_strips_punctuation():
    assert normalize("  Hôm nay VUI quá!!! :))) ") == "hôm nay vui quá"


def test_normalize_composes_decomposed_vietnamese():
    decomposed = unicodedata.normalize("NFD", "Buồn")
    assert decomposed != "Buồn"
    assert normalize(decomposed) == "buồn"


def test_keeps_digits_and_drops_emoji():
    assert tokenize("trễ 40 phút 😡😡") == ["trễ", "40", "phút"]


def test_empty_text():
    assert tokenize("   ...!!! ") == []
    assert build_terms("") == []


def test_build_terms_unigrams_then_bigrams():
    assert build_terms("lo lắng quá") == ["lo", "lắng", "quá", "lo lắng", "lắng quá"]


def test_build_terms_respects_ngram_max():
    assert build_terms("lo lắng quá", ngram_max=1) == ["lo", "lắng", "quá"]
