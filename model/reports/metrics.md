Dataset: **demo-fixture (NOT UIT-VSMEC, retrain before release)**, test set of 14 sentences (vocabulary 588 terms, C = 2.0).

| Model | Macro F1 | Accuracy |
|---|---|---|
| TF-IDF (syllable 1–2-grams) + logistic regression | **0.848** | 0.857 |
| Baseline: always "enjoyment" | 0.036 | 0.143 |

Per-class F1: Vui (enjoyment) 0.67, Buồn (sadness) 0.80, Giận (anger) 0.67, Sợ (fear) 1.00, Ghê sợ (disgust) 0.80, Ngạc nhiên (surprise) 1.00, Khác (other) 1.00

Confusion matrix (rows = true label, columns = predicted):

| true \ pred | Vui | Buồn | Giận | Sợ | Ghê sợ | Ngạc nhiên | Khác |
|---|---|---|---|---|---|---|---|
| **Vui** | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| **Buồn** | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| **Giận** | 0 | 1 | 1 | 0 | 0 | 0 | 0 |
| **Sợ** | 0 | 0 | 0 | 2 | 0 | 0 | 0 |
| **Ghê sợ** | 0 | 0 | 0 | 0 | 2 | 0 | 0 |
| **Ngạc nhiên** | 0 | 0 | 0 | 0 | 0 | 2 | 0 |
| **Khác** | 0 | 0 | 0 | 0 | 0 | 0 | 2 |

![Confusion matrix](model/reports/confusion_matrix.png)
