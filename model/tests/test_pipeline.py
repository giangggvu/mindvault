import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import pytest

from mindvault_model import pipeline
from mindvault_model.data import load_processed
from mindvault_model.labels import LABELS, canonical
from mindvault_model.text import build_terms
from mindvault_model.train import run, update_readme

FIXTURES = Path(__file__).parent / "fixtures" / "tiny"
CFG = pipeline.TrainConfig(min_df=1, c_grid=(1.0, 4.0))


@pytest.fixture(scope="module")
def splits():
    return load_processed(FIXTURES)


@pytest.fixture(scope="module")
def model(splits):
    return pipeline.train(splits["train"], splits["validation"], CFG)


def manual_tfidf(text: str, feat: dict) -> np.ndarray:
    """The exact algorithm src/model/featurizer.ts implements, in plain Python."""
    index = {t: i for i, t in enumerate(feat["terms"])}
    counts: dict[int, int] = {}
    for term in build_terms(text, feat["ngramMax"]):
        if term in index:
            counts[index[term]] = counts.get(index[term], 0) + 1
    vec = np.zeros(len(feat["terms"]))
    for i, c in counts.items():
        vec[i] = (1.0 + np.log(c)) * feat["idf"][i]
    norm = np.linalg.norm(vec)
    return vec / norm if norm > 0 else vec


def test_canonical_labels():
    assert canonical("Enjoyment") == "enjoyment"
    with pytest.raises(ValueError):
        canonical("happy")


def test_learns_fixture(model, splits):
    proba = model.predict_proba(["buồn quá không muốn làm gì", "sợ quá trời ơi"])
    assert [LABELS[i] for i in proba.argmax(axis=1)] == ["sadness", "fear"]


def test_manual_tfidf_matches_sklearn(model):
    feat = pipeline.featurizer_json(model)
    for text in ["hôm nay vui vui vui quá", "ủa sao lại vậy", "câu toàn từ lạ xyz", ""]:
        expected = model.featurize([text]).toarray()[0]
        np.testing.assert_allclose(manual_tfidf(text, feat), expected, atol=1e-12)


def test_onnx_matches_sklearn(model, tmp_path):
    import onnx

    path = tmp_path / "classifier.onnx"
    onnx.save(pipeline.classifier_onnx(model), str(path))
    texts = ["được nhận học bổng rồi", "ghê tởm quá", "đi chợ nấu cơm"]
    x = model.featurize(texts)
    sess = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    out = sess.run([pipeline.ONNX_OUTPUT], {pipeline.ONNX_INPUT: x.toarray().astype(np.float32)})[0]
    np.testing.assert_allclose(out, model.classifier.predict_proba(x), atol=1e-5)
    assert out.shape == (3, len(LABELS))


def test_evaluate_reports_baseline(model, splits):
    m = pipeline.evaluate(model, splits["train"], splits["test"])
    assert 0 <= m["baseline"]["macro_f1"] < m["macro_f1"] <= 1
    assert np.array(m["confusion_matrix"]).sum() == len(splits["test"])


def test_full_run_writes_all_artifacts(tmp_path):
    assets, reports, parity = tmp_path / "assets", tmp_path / "reports", tmp_path / "parity.json"
    result = run(FIXTURES, "fixture", assets, reports, parity, CFG)

    manifest = json.loads((assets / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["labels"] == LABELS
    assert manifest["classifier"]["input"] == pipeline.ONNX_INPUT
    feat = json.loads((assets / "featurizer.json").read_text(encoding="utf-8"))
    assert len(feat["terms"]) == len(feat["idf"])
    cases = json.loads(parity.read_text(encoding="utf-8"))["cases"]
    assert len(cases) == 20
    for c in cases:
        np.testing.assert_allclose(c["onnxProbabilities"], c["sklearnProbabilities"], atol=1e-5)
    assert (reports / "confusion_matrix.png").exists()
    assert "Macro F1" in result["markdown"]


def test_update_readme_replaces_between_markers(tmp_path):
    readme = tmp_path / "README.md"
    readme.write_text("a\n<!-- MODEL_REPORT:START -->\nold\n<!-- MODEL_REPORT:END -->\nb\n")
    assert update_readme("new table", readme)
    assert readme.read_text() == "a\n<!-- MODEL_REPORT:START -->\nnew table\n<!-- MODEL_REPORT:END -->\nb\n"
