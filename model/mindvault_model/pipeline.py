"""Training, evaluation and export, as plain functions (easy to test)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import onnx
import pandas as pd
from scipy import sparse
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

from .labels import LABELS, LABELS_VI
from .text import TermBuilder

FEATURIZER_TYPE = "tfidf-syllable-v1"
ONNX_INPUT = "features"
ONNX_OUTPUT = "probabilities"
# Conservative opsets / IR version so the model also loads on the (older)
# ONNX Runtime bundled with onnxruntime-react-native.
TARGET_OPSET = {"": 15, "ai.onnx.ml": 3}
IR_VERSION = 8


@dataclass
class TrainConfig:
    ngram_max: int = 2
    min_df: int = 2
    max_features: int = 30000
    c_grid: tuple[float, ...] = (0.5, 1.0, 2.0, 4.0, 8.0)
    seed: int = 42


@dataclass
class TrainedModel:
    vectorizer: TfidfVectorizer
    classifier: LogisticRegression
    config: TrainConfig
    best_c: float
    validation_macro_f1: float

    def featurize(self, texts: list[str]) -> sparse.csr_matrix:
        return self.vectorizer.transform(texts)

    def predict_proba(self, texts: list[str]) -> np.ndarray:
        return self.classifier.predict_proba(self.featurize(texts))


def _make_vectorizer(cfg: TrainConfig) -> TfidfVectorizer:
    # Every option here is re-implemented in src/model/featurizer.ts.
    return TfidfVectorizer(
        analyzer=TermBuilder(cfg.ngram_max),
        min_df=cfg.min_df,
        max_features=cfg.max_features,
        sublinear_tf=True,  # tf = 1 + ln(count)
        use_idf=True,
        smooth_idf=True,  # idf = ln((1 + n) / (1 + df)) + 1
        norm="l2",
        dtype=np.float64,
    )


def _make_classifier(c: float, cfg: TrainConfig) -> LogisticRegression:
    return LogisticRegression(
        C=c,
        class_weight="balanced",  # the dataset is imbalanced (lots of "enjoyment")
        max_iter=5000,
        random_state=cfg.seed,
    )


def _label_ids(labels: pd.Series) -> np.ndarray:
    index = {name: i for i, name in enumerate(LABELS)}
    return labels.map(index).to_numpy()


def train(train_df: pd.DataFrame, valid_df: pd.DataFrame, cfg: TrainConfig | None = None) -> TrainedModel:
    """Pick C on the validation set, then refit on train + validation."""
    cfg = cfg or TrainConfig()
    y_train, y_valid = _label_ids(train_df["label"]), _label_ids(valid_df["label"])

    vec = _make_vectorizer(cfg)
    x_train = vec.fit_transform(train_df["text"].tolist())
    x_valid = vec.transform(valid_df["text"].tolist())

    best_c, best_f1 = cfg.c_grid[0], -1.0
    for c in cfg.c_grid:
        clf = _make_classifier(c, cfg).fit(x_train, y_train)
        f1 = f1_score(y_valid, clf.predict(x_valid), average="macro", labels=range(len(LABELS)))
        print(f"  C={c:<5} validation macro F1 = {f1:.4f}")
        if f1 > best_f1:
            best_c, best_f1 = c, f1

    full = pd.concat([train_df, valid_df], ignore_index=True)
    vec = _make_vectorizer(cfg)
    x_full = vec.fit_transform(full["text"].tolist())
    clf = _make_classifier(best_c, cfg).fit(x_full, _label_ids(full["label"]))
    return TrainedModel(vec, clf, cfg, best_c, float(best_f1))


def evaluate(model: TrainedModel, train_df: pd.DataFrame, test_df: pd.DataFrame) -> dict:
    """Test-set metrics, compared with the 'always predict the most common label' baseline."""
    y_test = _label_ids(test_df["label"])
    y_pred = model.classifier.predict(model.featurize(test_df["text"].tolist()))

    dummy = DummyClassifier(strategy="most_frequent").fit(
        np.zeros((len(train_df), 1)), _label_ids(train_df["label"])
    )
    y_base = dummy.predict(np.zeros((len(test_df), 1)))
    ids = list(range(len(LABELS)))

    per_class = f1_score(y_test, y_pred, average=None, labels=ids, zero_division=0)
    return {
        "n_test": int(len(test_df)),
        "accuracy": float(accuracy_score(y_test, y_pred)),
        "macro_f1": float(f1_score(y_test, y_pred, average="macro", labels=ids, zero_division=0)),
        "weighted_f1": float(f1_score(y_test, y_pred, average="weighted", labels=ids, zero_division=0)),
        "baseline": {
            "strategy": "always predict the most frequent training label",
            "label": LABELS[int(y_base[0])],
            "accuracy": float(accuracy_score(y_test, y_base)),
            "macro_f1": float(f1_score(y_test, y_base, average="macro", labels=ids, zero_division=0)),
        },
        "per_class_f1": {LABELS[i]: float(v) for i, v in enumerate(per_class)},
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=ids).tolist(),
        "labels": LABELS,
        "best_c": model.best_c,
        "validation_macro_f1": model.validation_macro_f1,
        "vocabulary_size": len(model.vectorizer.vocabulary_),
    }


# ---------------------------------------------------------------- export ----


def featurizer_json(model: TrainedModel) -> dict:
    vocab = model.vectorizer.vocabulary_
    terms = [""] * len(vocab)
    for term, idx in vocab.items():
        terms[idx] = term
    return {
        "type": FEATURIZER_TYPE,
        "ngramMax": model.config.ngram_max,
        "sublinearTf": True,
        "norm": "l2",
        "terms": terms,  # index i -> term
        "idf": [float(v) for v in model.vectorizer.idf_],
    }


def classifier_onnx(model: TrainedModel) -> onnx.ModelProto:
    n_features = len(model.vectorizer.vocabulary_)
    proto = convert_sklearn(
        model.classifier,
        initial_types=[(ONNX_INPUT, FloatTensorType([None, n_features]))],
        options={id(model.classifier): {"zipmap": False}},
        target_opset=TARGET_OPSET,
    )
    out_names = {o.name for o in proto.graph.output}
    if ONNX_OUTPUT not in out_names:
        raise RuntimeError(f"Expected an output named {ONNX_OUTPUT!r}, got {out_names}")
    proto.ir_version = IR_VERSION
    onnx.checker.check_model(proto)
    return proto


def manifest(model: TrainedModel, metrics: dict | None, dataset: str) -> dict:
    return {
        "schemaVersion": 1,
        "modelVersion": datetime.now(UTC).strftime("%Y%m%d%H%M"),
        "dataset": dataset,
        "labels": LABELS,
        "labelsVi": LABELS_VI,
        "featurizer": {"type": FEATURIZER_TYPE, "file": "featurizer.json"},
        "classifier": {"file": "classifier.onnx", "input": ONNX_INPUT, "output": ONNX_OUTPUT},
        "metrics": None
        if metrics is None
        else {
            "macroF1": round(metrics["macro_f1"], 4),
            "baselineMacroF1": round(metrics["baseline"]["macro_f1"], 4),
            "accuracy": round(metrics["accuracy"], 4),
        },
    }


def parity_cases(model: TrainedModel, sentences: list[str], onnx_path: Path) -> list[dict]:
    """Expected outputs the TypeScript side must reproduce."""
    import onnxruntime as ort

    x = model.featurize(sentences)  # float64, what the TS featurizer computes
    sk_proba = model.classifier.predict_proba(x)
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    # The app feeds ONNX a Float32Array, so do the same here.
    onnx_proba = session.run([ONNX_OUTPUT], {ONNX_INPUT: x.toarray().astype(np.float32)})[0]

    cases = []
    for i, text in enumerate(sentences):
        row = x.getrow(i)
        order = np.argsort(row.indices)
        cases.append(
            {
                "text": text,
                "featureIndices": row.indices[order].tolist(),
                "featureValues": [float(v) for v in row.data[order]],
                "sklearnProbabilities": [float(p) for p in sk_proba[i]],
                "onnxProbabilities": [float(p) for p in onnx_proba[i]],
                "label": LABELS[int(np.argmax(sk_proba[i]))],
            }
        )
    return cases


def write_json(path: Path, data: object, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        if compact:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
