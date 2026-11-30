"""Train a question-clause relevance reranker from the real PrivacyQA corpus.

Expected source files: TSV files from the official PrivacyQA release. The corpus
README describes columns Query, Segment, Train-Label, and test annotator labels.
The script uses only the official TRAIN split for fitting and the official TEST
annotations for evaluation. It never trains on test rows.

Example:
  python ml/train_privacyqa.py --data-dir data/privacyqa --out hybrid-web/public/models/privacyqa-reranker.json
"""
from __future__ import annotations
import argparse, json, re
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score, precision_score, recall_score, roc_auc_score


def norm_col(c: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(c).strip().lower()).strip("_")


def truth_label(value):
    s = str(value).strip().lower()
    if s in {"relevant", "1", "true", "yes", "y"}: return 1
    if s in {"irrelevant", "0", "false", "no", "n"}: return 0
    return None


def load_tables(root: Path):
    files = sorted(root.rglob("*.tsv")) + sorted(root.rglob("*.csv"))
    tables = []
    for p in files:
        # The authors' TSV data is distributed in files with a .csv extension.
        df = pd.read_csv(p, sep="\t", dtype=str, keep_default_na=False, quoting=3)
        if len(df.columns) < 3: continue
        df.columns = [norm_col(c) for c in df.columns]
        if {"query", "segment"}.issubset(df.columns):
            tables.append((p, df))
    if not tables:
        raise SystemExit(f"No PrivacyQA TSV with Query and Segment columns found under: {root}")
    return tables


def row_label(row, split):
    if split == "train":
        for key in ("train_label", "label", "gold_label"):
            if key in row.index:
                v = truth_label(row[key])
                if v is not None: return v
        return None
    if "any_relevant" in row.index:
        v = truth_label(row["any_relevant"])
        if v is not None: return v
    ann_cols = [c for c in row.index if re.fullmatch(r"test_ann_?\d+", c)]
    vals = [truth_label(row[c]) for c in ann_cols]
    vals = [v for v in vals if v is not None]
    return int(any(vals)) if vals else None


def collect(tables):
    train_rows, test_rows = [], []
    for path, df in tables:
        for _, row in df.iterrows():
            split_col = str(row.get("split", "")).strip().lower()
            name = path.name.lower()
            split = "train" if split_col == "train" or (not split_col and "train" in name) else "test" if split_col == "test" or (not split_col and "test" in name) else ""
            if not split: continue
            label = row_label(row, split)
            q, s = str(row.get("query", "")).strip(), str(row.get("segment", "")).strip()
            if label is None or not q or not s: continue
            item = (q, s, label)
            (train_rows if split == "train" else test_rows).append(item)
    # Avoid accidental duplicate rows when a release contains both combined and split files.
    train_rows = list(dict.fromkeys(train_rows)); test_rows = list(dict.fromkeys(test_rows))
    if not train_rows:
        raise SystemExit("Could not identify labelled TRAIN rows. Check that the official train TSV is extracted and contains Train-Label.")
    if not test_rows:
        raise SystemExit("Could not identify labelled TEST rows. Check test TSV includes Any_Relevant or Test-Ann1..Test-Ann6 columns.")
    return train_rows, test_rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default="data/privacyqa-source", help="Folder containing the official PrivacyQA data files")
    ap.add_argument("--out", default="hybrid-web/public/models/privacyqa-reranker.json")
    ap.add_argument("--metrics-out", default="eval/results/privacyqa-reranker-metrics.json")
    ap.add_argument("--max-features", type=int, default=30000)
    args = ap.parse_args()
    train, test = collect(load_tables(Path(args.data_dir)))
    Xtr_text = [f"{q} {s}" for q, s, _ in train]
    ytr = np.asarray([y for _, _, y in train], dtype=int)
    Xte_text = [f"{q} {s}" for q, s, _ in test]
    yte = np.asarray([y for _, _, y in test], dtype=int)
    if len(set(ytr)) < 2: raise SystemExit("Training split must contain both Relevant and Irrelevant examples.")

    vectorizer = TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=(1, 2),
                                 token_pattern=r"(?u)\b\w\w+\b", min_df=2,
                                 max_features=args.max_features, sublinear_tf=True)
    Xtr = vectorizer.fit_transform(Xtr_text)
    Xte = vectorizer.transform(Xte_text)
    model = LogisticRegression(max_iter=1500, class_weight="balanced", solver="liblinear", random_state=42)
    model.fit(Xtr, ytr)
    pred = model.predict(Xte)
    prob = model.predict_proba(Xte)[:, list(model.classes_).index(1)]
    metrics = {
        "dataset": "PrivacyQA_EMNLP",
        "train_rows": int(len(train)), "test_rows": int(len(test)),
        "vocabulary_size": int(len(vectorizer.vocabulary_)),
        "positive_label": "Relevant",
        "precision": float(precision_score(yte, pred, zero_division=0)),
        "recall": float(recall_score(yte, pred, zero_division=0)),
        "f1": float(f1_score(yte, pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(yte, prob)) if len(set(yte)) == 2 else None,
        "classification_report": classification_report(yte, pred, labels=[0, 1], target_names=["Irrelevant", "Relevant"], output_dict=True, zero_division=0),
        "note": "Measured on the official test split; this is clause relevance, not legal correctness or answer quality."
    }
    out = Path(args.out); out.parent.mkdir(parents=True, exist_ok=True)
    vocab = {str(k): int(v) for k, v in vectorizer.vocabulary_.items()}
    # Store the coefficient for class 1 (Relevant), regardless of class ordering.
    class_idx = list(model.classes_).index(1)
    # sklearn stores a single coefficient row for binary classification; it
    # represents the positive (classes_[1]) log-odds.
    coef_row = model.coef_[0] if len(model.classes_) == 2 else model.coef_[class_idx]
    intercept_value = model.intercept_[0] if len(model.classes_) == 2 else model.intercept_[class_idx]
    artifact = {
        "model_type": "tfidf_logistic_regression",
        "dataset": "PrivacyQA_EMNLP",
        "positive_label": "Relevant",
        "vocabulary": vocab,
        "idf": [float(x) for x in vectorizer.idf_],
        "coef": [float(x) for x in coef_row],
        "intercept": float(intercept_value),
        "token_pattern": "unicode_word_tokens_min_length_2",
        "ngram_range": [1, 2],
        "normalization": "l2"
    }
    out.write_text(json.dumps(artifact, separators=(",", ":")), encoding="utf-8")
    metrics_path = Path(args.metrics_out); metrics_path.parent.mkdir(parents=True, exist_ok=True)
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps({k: metrics[k] for k in ("train_rows", "test_rows", "vocabulary_size", "precision", "recall", "f1", "roc_auc")}, indent=2))
    print("Model:", out.resolve())
    print("Metrics:", metrics_path.resolve())

if __name__ == "__main__": main()
