"""Train, evaluate and export the emotion model into the app.

    python -m mindvault_model.train                 # uses model/data/processed/
    python -m mindvault_model.train --update-readme # also refresh the README report

Outputs:
    assets/model/featurizer.json   vocabulary + idf (read by src/model/featurizer.ts)
    assets/model/classifier.onnx   logistic regression only
    assets/model/manifest.json     labels, file names, headline metrics
    model/reports/metrics.{json,md}, confusion_matrix.png
    src/model/__tests__/fixtures/parity_cases.json  expected outputs for the TS parity test
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

import onnx

from . import pipeline
from .data import PROCESSED_DIR, load_processed
from .labels import LABELS, LABELS_VI

MODEL_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = MODEL_DIR.parent
ASSETS_DIR = REPO_DIR / "assets" / "model"
REPORTS_DIR = MODEL_DIR / "reports"
PARITY_SENTENCES = MODEL_DIR / "parity_sentences.txt"
PARITY_OUT = REPO_DIR / "src" / "model" / "__tests__" / "fixtures" / "parity_cases.json"
README = REPO_DIR / "README.md"
README_START, README_END = "<!-- MODEL_REPORT:START -->", "<!-- MODEL_REPORT:END -->"


def report_markdown(m: dict, dataset: str) -> str:
    b = m["baseline"]
    lines = [
        f"Dataset: **{dataset}**, test set of {m['n_test']} sentences "
        f"(vocabulary {m['vocabulary_size']:,} terms, C = {m['best_c']}).",
        "",
        "| Model | Macro F1 | Accuracy |",
        "|---|---|---|",
        f"| TF-IDF (syllable 1–2-grams) + logistic regression "
        f"| **{m['macro_f1']:.3f}** | {m['accuracy']:.3f} |",
        f'| Baseline: always "{b["label"]}" | {b["macro_f1"]:.3f} | {b["accuracy"]:.3f} |',
        "",
        "Per-class F1: " + ", ".join(f"{LABELS_VI[k]} ({k}) {v:.2f}" for k, v in m["per_class_f1"].items()),
        "",
        "Confusion matrix (rows = true label, columns = predicted):",
        "",
        "| true \\ pred | " + " | ".join(LABELS_VI[k] for k in LABELS) + " |",
        "|---" * (len(LABELS) + 1) + "|",
    ]
    for label, row in zip(LABELS, m["confusion_matrix"], strict=True):
        lines.append(f"| **{LABELS_VI[label]}** | " + " | ".join(str(v) for v in row) + " |")
    lines += ["", "![Confusion matrix](model/reports/confusion_matrix.png)"]
    return "\n".join(lines)


def plot_confusion(m: dict, path: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np

    cm = np.array(m["confusion_matrix"], dtype=float)
    norm = cm / np.maximum(cm.sum(axis=1, keepdims=True), 1)
    names = [LABELS_VI[k] for k in LABELS]
    fig, ax = plt.subplots(figsize=(6.4, 5.4), dpi=150)
    ax.imshow(norm, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(len(names)), names, rotation=35, ha="right")
    ax.set_yticks(range(len(names)), names)
    ax.set_xlabel("Predicted")
    ax.set_ylabel("True")
    ax.set_title(f"Test set, row-normalised (macro F1 = {m['macro_f1']:.3f})")
    for i in range(len(names)):
        for j in range(len(names)):
            ax.text(
                j,
                i,
                int(cm[i, j]),
                ha="center",
                va="center",
                color="white" if norm[i, j] > 0.5 else "#1f2937",
                fontsize=8,
            )
    fig.tight_layout()
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path)
    plt.close(fig)


def update_readme(markdown: str, readme: Path = README) -> bool:
    text = readme.read_text(encoding="utf-8")
    pattern = re.compile(re.escape(README_START) + r".*?" + re.escape(README_END), re.S)
    if not pattern.search(text):
        return False
    new = pattern.sub(lambda _: f"{README_START}\n{markdown}\n{README_END}", text)
    readme.write_text(new, encoding="utf-8")
    return True


def read_parity_sentences(path: Path = PARITY_SENTENCES) -> list[str]:
    lines = [ln.strip() for ln in path.read_text(encoding="utf-8").splitlines()]
    return [ln for ln in lines if ln and not ln.startswith("#")]


def run(
    data_dir: Path,
    dataset: str,
    assets_dir: Path,
    reports_dir: Path,
    parity_out: Path,
    cfg: pipeline.TrainConfig | None = None,
) -> dict:
    splits = load_processed(data_dir)
    print(f"Training on {len(splits['train'])} + {len(splits['validation'])} sentences")
    model = pipeline.train(splits["train"], splits["validation"], cfg)
    metrics = pipeline.evaluate(model, splits["train"], splits["test"])
    print(f"Test macro F1 {metrics['macro_f1']:.4f}  (baseline {metrics['baseline']['macro_f1']:.4f})")

    onnx_path = assets_dir / "classifier.onnx"
    assets_dir.mkdir(parents=True, exist_ok=True)
    onnx.save(pipeline.classifier_onnx(model), str(onnx_path))
    pipeline.write_json(assets_dir / "featurizer.json", pipeline.featurizer_json(model), compact=True)
    pipeline.write_json(assets_dir / "manifest.json", pipeline.manifest(model, metrics, dataset))

    pipeline.write_json(reports_dir / "metrics.json", {"dataset": dataset, **metrics})
    md = report_markdown(metrics, dataset)
    (reports_dir / "metrics.md").write_text(md + "\n", encoding="utf-8")
    plot_confusion(metrics, reports_dir / "confusion_matrix.png")

    cases = pipeline.parity_cases(model, read_parity_sentences(), onnx_path)
    pipeline.write_json(parity_out, {"cases": cases})
    return {"metrics": metrics, "markdown": md}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--data-dir", type=Path, default=PROCESSED_DIR)
    parser.add_argument("--dataset", default="UIT-VSMEC")
    parser.add_argument("--min-df", type=int, default=pipeline.TrainConfig.min_df)
    parser.add_argument("--update-readme", action="store_true")
    args = parser.parse_args()

    cfg = pipeline.TrainConfig(min_df=args.min_df)
    result = run(args.data_dir, args.dataset, ASSETS_DIR, REPORTS_DIR, PARITY_OUT, cfg)
    if args.update_readme:
        ok = update_readme(result["markdown"])
        print("README report updated." if ok else "README markers not found; skipped.")
    print(f"Exported to {ASSETS_DIR}")


if __name__ == "__main__":
    main()
