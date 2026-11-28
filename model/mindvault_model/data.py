"""Get UIT-VSMEC onto disk as three clean CSV files (text,label).

The dataset is NOT committed to this repo. It is released by the NLP@UIT group
for non-commercial research and education; please read their terms before use:
https://sites.google.com/uit.edu.vn/uit-nlp/corpora-projects

Two sources are supported:

* ``--source local`` (recommended): the official spreadsheets you receive from
  NLP@UIT (``train_nor_811.xlsx``, ``valid_nor_811.xlsx``, ``test_nor_811.xlsx``,
  columns ``Sentence`` / ``Emotion``). Put them in ``model/data/raw/``.
* ``--source hf``: a community mirror on Hugging Face (``clapAI/UIT-VSMEC``)
  whose labels are integers. The integer -> emotion mapping below was inferred
  from the rows themselves; the script prints examples so you can check it.

Usage::

    python -m mindvault_model.data --source local
    python -m mindvault_model.data --source hf
"""

from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd

from .labels import LABELS, canonical

MODEL_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = MODEL_DIR / "data" / "raw"
PROCESSED_DIR = MODEL_DIR / "data" / "processed"
SPLITS = ("train", "validation", "test")

HF_REPO = "clapAI/UIT-VSMEC"
# Inferred from the mirror's rows (e.g. 5 = "nay buồn :(((", 6 = "tao sợ thật sự").
HF_LABEL_MAP: dict[int, str] = {
    0: "other",
    1: "disgust",
    2: "enjoyment",
    3: "anger",
    4: "surprise",
    5: "sadness",
    6: "fear",
}

# Official file names -> our split names.
LOCAL_FILES: dict[str, tuple[str, ...]] = {
    "train": ("train_nor_811.xlsx", "train.xlsx", "train.csv"),
    "validation": ("valid_nor_811.xlsx", "valid.xlsx", "validation.csv", "valid.csv"),
    "test": ("test_nor_811.xlsx", "test.xlsx", "test.csv"),
}


def _clean(df: pd.DataFrame) -> pd.DataFrame:
    df = df.dropna(subset=["text", "label"]).copy()
    df["text"] = df["text"].astype(str).str.strip()
    df = df[df["text"] != ""]
    df["label"] = df["label"].map(canonical)
    return df[["text", "label"]].reset_index(drop=True)


def _read_any(path: Path) -> pd.DataFrame:
    df = pd.read_excel(path) if path.suffix == ".xlsx" else pd.read_csv(path)
    rename = {}
    for col in df.columns:
        low = str(col).strip().lower()
        if low in ("sentence", "text"):
            rename[col] = "text"
        elif low in ("emotion", "label"):
            rename[col] = "label"
    return df.rename(columns=rename)


def load_local(raw_dir: Path = RAW_DIR) -> dict[str, pd.DataFrame]:
    out: dict[str, pd.DataFrame] = {}
    for split, names in LOCAL_FILES.items():
        path = next((raw_dir / n for n in names if (raw_dir / n).exists()), None)
        if path is None:
            raise FileNotFoundError(
                f"No file for split '{split}' in {raw_dir}. Expected one of: {', '.join(names)}"
            )
        out[split] = _clean(_read_any(path))
    return out


def load_hf() -> dict[str, pd.DataFrame]:
    from huggingface_hub import hf_hub_download, list_repo_files

    files = [f for f in list_repo_files(HF_REPO, repo_type="dataset") if f.endswith(".csv")]
    out: dict[str, pd.DataFrame] = {}
    for split in SPLITS:
        keys = ("valid", "val") if split == "validation" else (split,)
        match = next((f for f in files if any(k in Path(f).stem.lower() for k in keys)), None)
        if match is None:
            raise FileNotFoundError(f"No CSV for split '{split}' in {HF_REPO}: {files}")
        local = hf_hub_download(HF_REPO, match, repo_type="dataset")
        df = _read_any(Path(local))
        # Some versions of the mirror store names ("Other"), others integers.
        if pd.api.types.is_numeric_dtype(df["label"]):
            df["label"] = df["label"].astype(int).map(HF_LABEL_MAP)
        out[split] = _clean(df)
    return out


def save_processed(splits: dict[str, pd.DataFrame], out_dir: Path = PROCESSED_DIR) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for split, df in splits.items():
        df.to_csv(out_dir / f"{split}.csv", index=False)


def load_processed(data_dir: Path = PROCESSED_DIR) -> dict[str, pd.DataFrame]:
    out = {}
    for split in SPLITS:
        path = data_dir / f"{split}.csv"
        if not path.exists():
            raise FileNotFoundError(f"{path} not found. Run `python -m mindvault_model.data` first.")
        out[split] = _clean(pd.read_csv(path))
    return out


def describe(splits: dict[str, pd.DataFrame]) -> None:
    for split, df in splits.items():
        counts = df["label"].value_counts().reindex(LABELS, fill_value=0)
        print(f"{split:<10} n={len(df):>5}  " + "  ".join(f"{k}={v}" for k, v in counts.items()))
    print("\nTwo examples per label (check the mapping looks right):")
    train = splits["train"]
    for label in LABELS:
        for text in train[train["label"] == label]["text"].head(2):
            print(f"  [{label}] {text[:80]}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--source", choices=("local", "hf"), default="local")
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    args = parser.parse_args()

    splits = load_local(args.raw_dir) if args.source == "local" else load_hf()
    save_processed(splits)
    describe(splits)
    print(f"\nSaved to {PROCESSED_DIR}")


if __name__ == "__main__":
    main()
