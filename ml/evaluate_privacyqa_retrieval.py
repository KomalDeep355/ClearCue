"""Compare BM25 top-k with the trained reranker on PrivacyQA's test split."""
from __future__ import annotations

import argparse
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

import pandas as pd

STOP = set(
    "the a an of to and or is are we you your our in on for that this with "
    "may can be my me i it do does how what which".split()
)


def normalize(text: str) -> str:
    value = unicodedata.normalize("NFKD", str(text)).lower()
    return "".join(char for char in value if not unicodedata.combining(char))


def terms(text: str) -> list[str]:
    return [token for token in re.findall(r"[\w]{2,}", normalize(text)) if token not in STOP]


def bm25_scores(question: str, clauses: list[str]) -> list[float]:
    docs = [terms(clause) for clause in clauses]
    lengths = [len(doc) for doc in docs]
    average_length = sum(lengths) / max(1, len(lengths))
    term_frequencies = [Counter(doc) for doc in docs]
    document_frequencies = Counter(
        term for frequencies in term_frequencies for term in frequencies
    )
    query_terms = terms(question)
    scores = []
    for frequencies, length in zip(term_frequencies, lengths):
        score = 0.0
        for term in query_terms:
            frequency = frequencies.get(term, 0)
            if not frequency:
                continue
            doc_frequency = document_frequencies[term]
            inverse_frequency = math.log(
                1 + (len(docs) - doc_frequency + 0.5) / (doc_frequency + 0.5)
            )
            denominator = frequency + 1.5 * (
                1 - 0.75 + 0.75 * length / (average_length or 1)
            )
            score += inverse_frequency * (frequency * 2.5) / denominator
        scores.append(score)
    return scores


def relevance_probability(text: str, model: dict) -> float:
    tokens = terms(text)
    frequencies = Counter(tokens)
    for first, second in zip(tokens, tokens[1:]):
        frequencies[f"{first} {second}"] += 1

    weighted_terms = []
    for token, count in frequencies.items():
        index = model["vocabulary"].get(token)
        if index is not None:
            value = (1 + math.log(count)) * model["idf"][index]
            weighted_terms.append((index, value))
    norm = math.sqrt(sum(value * value for _, value in weighted_terms)) or 1
    logit = model["intercept"] + sum(
        model["coef"][index] * value / norm for index, value in weighted_terms
    )
    logit = max(-35, min(35, logit))
    return 1 / (1 + math.exp(-logit))


def ranking_metrics(
    rankings: list[list[int]], labels: list[list[int]], k: int
) -> dict[str, float]:
    precisions, recalls, successes, ndcgs = [], [], [], []
    for ranking, relevance in zip(rankings, labels):
        relevant_total = sum(relevance)
        relevant_found = sum(relevance[index] for index in ranking[:k])
        precisions.append(relevant_found / k)
        recalls.append(relevant_found / relevant_total)
        successes.append(float(relevant_found > 0))
        dcg = sum(
            relevance[index] / math.log2(position + 2)
            for position, index in enumerate(ranking[:k])
        )
        ideal_dcg = sum(
            1 / math.log2(position + 2)
            for position in range(min(relevant_total, k))
        )
        ndcgs.append(dcg / ideal_dcg if ideal_dcg else 0.0)
    return {
        f"precision_at_{k}": sum(precisions) / len(precisions),
        f"recall_at_{k}": sum(recalls) / len(recalls),
        f"success_at_{k}": sum(successes) / len(successes),
        f"ndcg_at_{k}": sum(ndcgs) / len(ndcgs),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--test-file",
        default="data/privacyqa-source/data/policy_test_data.csv",
        help="Official PrivacyQA test file (tab-separated, despite its .csv extension)",
    )
    parser.add_argument(
        "--model",
        default="hybrid-web/public/models/privacyqa-reranker.json",
    )
    parser.add_argument("--top-k", type=int, default=6)
    parser.add_argument("--candidate-k", type=int, default=24)
    parser.add_argument(
        "--out", default="eval/results/privacyqa-retrieval-metrics.json"
    )
    args = parser.parse_args()
    if args.top_k < 1 or args.candidate_k < args.top_k:
        parser.error("--top-k must be positive and --candidate-k must be >= --top-k")

    data = pd.read_csv(
        args.test_file, sep="\t", dtype=str, keep_default_na=False, quoting=3
    )
    data.columns = [
        re.sub(r"[^a-z0-9]+", "_", str(column).strip().lower()).strip("_")
        for column in data.columns
    ]
    required = {"folder", "docid", "queryid", "query", "segment", "any_relevant"}
    if not required.issubset(data.columns):
        missing = ", ".join(sorted(required - set(data.columns)))
        raise SystemExit(f"PrivacyQA test file is missing required columns: {missing}")

    model = json.loads(Path(args.model).read_text(encoding="utf-8"))
    bm25_rankings, reranked_rankings, labels = [], [], []
    positive_groups = 0
    all_groups = 0
    for _, group in data.groupby(["folder", "docid", "queryid"], sort=False):
        all_groups += 1
        clauses = group["segment"].tolist()
        relevance = [
            int(str(value).strip().lower() == "relevant")
            for value in group["any_relevant"].tolist()
        ]
        if not any(relevance):
            continue
        positive_groups += 1
        question = group["query"].iloc[0]
        scores = bm25_scores(question, clauses)
        bm25_order = sorted(
            (index for index, score in enumerate(scores) if score > 0),
            key=lambda index: (-scores[index], index),
        )
        candidates = bm25_order[: args.candidate_k]
        reranked_order = sorted(
            candidates,
            key=lambda index: (
                -relevance_probability(f"{question} {clauses[index]}", model),
                index,
            ),
        )
        bm25_rankings.append(bm25_order)
        reranked_rankings.append(reranked_order)
        labels.append(relevance)

    if not labels:
        raise SystemExit("No positive-relevance query groups found in the test split.")

    candidate_recalls = []
    for ranking, relevance in zip(bm25_rankings, labels):
        found = sum(relevance[index] for index in ranking[: args.candidate_k])
        candidate_recalls.append(found / sum(relevance))

    metrics = {
        "dataset": "PrivacyQA_EMNLP_test",
        "all_query_groups": all_groups,
        "query_groups_with_relevant_segments": positive_groups,
        "bm25_candidate_recall": sum(candidate_recalls) / len(candidate_recalls),
        "bm25": ranking_metrics(bm25_rankings, labels, args.top_k),
        "learned_rerank": ranking_metrics(reranked_rankings, labels, args.top_k),
        "note": (
            "Groups without a relevant test segment are excluded from recall and "
            "ranking metrics. These are retrieval metrics, not answer or legal accuracy."
        ),
    }
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    print("Metrics:", output.resolve())


if __name__ == "__main__":
    main()
