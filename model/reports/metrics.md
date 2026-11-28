Dataset: **UIT-VSMEC**, test set of 693 sentences (vocabulary 12,478 terms, C = 8.0).

| Model | Macro F1 | Accuracy |
|---|---|---|
| TF-IDF (syllable 1–2-grams) + logistic regression | **0.547** | 0.553 |
| Baseline: always "enjoyment" | 0.062 | 0.278 |

Per-class F1: Vui (enjoyment) 0.63, Buồn (sadness) 0.60, Giận (anger) 0.38, Sợ (fear) 0.71, Ghê sợ (disgust) 0.51, Ngạc nhiên (surprise) 0.56, Khác (other) 0.44

Confusion matrix (rows = true label, columns = predicted):

| true \ pred | Vui | Buồn | Giận | Sợ | Ghê sợ | Ngạc nhiên | Khác |
|---|---|---|---|---|---|---|---|
| **Vui** | 119 | 12 | 4 | 4 | 22 | 4 | 28 |
| **Buồn** | 16 | 67 | 5 | 1 | 16 | 2 | 9 |
| **Giận** | 1 | 1 | 17 | 3 | 12 | 0 | 6 |
| **Sợ** | 1 | 3 | 1 | 34 | 4 | 0 | 3 |
| **Ghê sợ** | 16 | 11 | 14 | 7 | 71 | 2 | 11 |
| **Ngạc nhiên** | 5 | 1 | 0 | 0 | 4 | 20 | 7 |
| **Khác** | 25 | 13 | 8 | 1 | 20 | 7 | 55 |

![Confusion matrix](model/reports/confusion_matrix.png)
