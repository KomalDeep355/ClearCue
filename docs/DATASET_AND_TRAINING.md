# PrivacyQA relevance reranker

ClearCue's optional classifier estimates whether a policy clause is relevant to a question. It reranks locally retrieved BM25 candidates; the existing answer model and exact evidence verifier remain responsible for answers. Its metrics measure clause relevance only, not answer quality, legal accuracy, or policy compliance.

## Dataset and terms

The training source is [PrivacyQA (EMNLP 2019)](https://github.com/AbhilashaRavichander/PrivacyQA_EMNLP), which provides the authors' train/test split, question/segment pairs, training labels, and test annotations. Cite Ravichander et al., DOI [10.18653/v1/D19-1500](https://doi.org/10.18653/v1/D19-1500).

The source checkout includes tab-separated data files named `policy_train_data.csv` and `policy_test_data.csv`. The loader accepts these `.csv` files as well as `.tsv` files. It trains only on `Label`/`Train-Label` values from the training split and evaluates on `Any_Relevant` or the test annotator labels.

The repository includes a license file, but review its scope and the dataset terms before distributing the raw corpus or a trained artifact. Do not commit the downloaded source checkout or generated model. The project `.gitignore` excludes both. This guide does not establish commercial-use rights.

OPP-115 category annotations found in the PrivacyQA repository are not the same as the full OPP-115 policy corpus. If using the separate OPP-115 corpus, obtain it from its official source, review its terms, and keep it outside version control. LegalBench-RAG may be used as a separately reported retrieval benchmark; do not merge its evaluation set into training.

## Reproduce training

From `D:\Projects\ClearCue`, create an isolated Python environment and install the training dependencies:

```powershell
py -m venv .venv-ml
.\.venv-ml\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install pandas scikit-learn numpy
```

Clone the official source (the downloaded directory is ignored by Git):

```powershell
git clone --depth 1 https://github.com/AbhilashaRavichander/PrivacyQA_EMNLP.git data\privacyqa-source
```

Train and evaluate using the official split:

```powershell
python ml\train_privacyqa.py `
  --data-dir data\privacyqa-source `
  --out hybrid-web\public\models\privacyqa-reranker.json `
  --metrics-out eval\results\privacyqa-reranker-metrics.json

python ml\evaluate_privacyqa_retrieval.py
```

The script prints precision, recall, F1, ROC-AUC, row counts, and vocabulary size, and writes the same evaluation details to the metrics JSON. Report only values from an actual successful run. `eval/results/` and the model artifact are ignored by Git.

## Measured result

One run with Python 3.14, pandas 3.1.1, scikit-learn 1.9.1, and NumPy 2.5.5 produced:

| Classifier test metric | Result |
|---|---:|
| Train pairs | 170,967 |
| Test pairs | 61,283 |
| Precision | 0.2109 |
| Recall | 0.2854 |
| F1 | 0.2425 |
| ROC-AUC | 0.6712 |

The separate retrieval evaluation used all 400 official test query groups; 366 had at least one `Any_Relevant` segment. On those 366 positive groups, reranking the top 24 BM25 candidates and returning six clauses changed:

| Retrieval metric | BM25 top 6 | Reranked top 6 |
|---|---:|---:|
| Precision@6 | 0.2295 | 0.2464 |
| Recall@6 | 0.1267 | 0.1356 |
| Success@6 | 0.6803 | 0.7049 |
| nDCG@6 | 0.2569 | 0.2760 |

Mean recall of the top-24 BM25 candidate set was 0.2701, which bounds what this reranker can recover. These are preliminary measurements on one held-out split, with no confidence intervals; describe the reranking gain as modest, not statistically established. They are not answer-quality or legal-accuracy results.

The frontend loads `/models/privacyqa-reranker.json` when it is present and otherwise logs/falls back to BM25. The trained artifact is placed in the public directory for local browser testing, so a production build will include it. Do not deploy or share that build until you have reviewed the dataset and derived-model terms.

## Interpretation

- The test metrics evaluate clause relevance against PrivacyQA annotations.
- They do not measure whether ClearCue's generated answers are correct or legally sound.
- Keep evidence verification and conservative abstention enabled regardless of the reranker score.
- For a broader submission evaluation, separately measure retrieval recall and manually review question-answer-evidence examples from real policies you are permitted to use.
