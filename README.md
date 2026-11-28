# MindVault

[![CI](https://github.com/giangggvu/mindvault/actions/workflows/ci.yml/badge.svg)](https://github.com/giangggvu/mindvault/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-6C4FD3)
![License](https://img.shields.io/badge/license-MIT-blue)

**A mood journal that recognises emotions in Vietnamese, entirely on your phone.**

Write a few lines each day. MindVault suggests the emotion behind them, you confirm or correct it, and you can look back at your mood week by week and month by month. There are streaks and badges to keep the habit going.

> 🔒 **Your diary never leaves the phone.** The emotion model runs on-device. There is no account, no server, no analytics, and the release APK does not even request the Android `INTERNET` permission.

| Write | History | Stats | Settings |
|---|---|---|---|
| ![Write](docs/screenshots/write.png) | ![History](docs/screenshots/history.png) | ![Stats](docs/screenshots/stats.png) | ![Settings](docs/screenshots/settings.png) |

The UI is in Vietnamese; code and docs are in English.

## Features

- **Write**: a large text box → suggested emotion with a confidence score and the top 3 alternatives → tap **Đúng** (correct) or pick another emotion. If the model is unsure (< 40 %) the app says so.
- **History**: entries grouped by day, filterable by emotion; tap an entry to change its label or delete it. Corrected labels are marked.
- **Stats**: stacked bar charts per week (by day) and per month (by 7-day block), most frequent emotion, current and longest streak, badge collection.
- **Settings**: fingerprint / Face ID / device-passcode lock (re-locks when the app goes to the background), export the whole diary as JSON through the system share sheet, delete all data.
- **"Khi cần hỗ trợ" (When you need support)**: states clearly that the app is not a medical tool and does not diagnose anything, and encourages talking to someone you trust or a professional.
- **7 emotions** from UIT-VSMEC: Vui (enjoyment), Buồn (sadness), Giận (anger), Sợ (fear), Ghê sợ (disgust), Ngạc nhiên (surprise), Khác (other).

## How it works

```mermaid
flowchart LR
  subgraph Laptop["Laptop: training (once)"]
    D[(UIT-VSMEC<br/>not in repo)] --> T["scikit-learn<br/>TF-IDF + logistic regression"]
    T --> F["featurizer.json<br/>vocabulary + idf"]
    T --> O["classifier.onnx<br/>logistic regression only"]
    T --> P["parity_cases.json<br/>expected outputs for 20 sentences"]
  end

  subgraph Phone["Phone: everything else (offline)"]
    U[/"Diary text"/] --> TS["Tokenizer + TF-IDF<br/>(TypeScript port)"]
    TS -->|Float32 vector| ORT["ONNX Runtime<br/>(onnxruntime-react-native)"]
    ORT --> S["Suggested emotion<br/>+ confidence"]
    S --> C{"User confirms<br/>or corrects"}
    C --> DB[("SQLite<br/>expo-sqlite")]
    DB --> V["History · Stats<br/>Streaks · Badges"]
    DB --> X["Export JSON<br/>(share sheet)"]
  end

  F -. bundled in app .-> TS
  O -. bundled in app .-> ORT
  P -. Jest parity test .-> TS
```

**Why only the classifier is in ONNX.** The text → vector step (lowercasing, Unicode normalisation, splitting into syllables, n-grams, TF-IDF) is re-implemented in TypeScript (`src/model/text.ts`, `src/model/featurizer.ts`) from a JSON export of the vocabulary and idf weights. Only the logistic regression is converted with `skl2onnx`. This avoids string operators that the mobile ONNX Runtime may not support, keeps the ONNX file tiny, and means version 2 (a deep-learning model) can replace `classifier.onnx` without touching the app's UI.

**Why syllables.** Vietnamese writes a space between syllables, so the tokenizer simply splits on anything that is not a letter or digit. Two-syllable n-grams are added because most Vietnamese words ("vui vẻ", "lo lắng", "thất vọng") are two syllables long.

## Tech stack

| Part | Choice |
|---|---|
| App | React Native 0.88 + Expo SDK 58, TypeScript (strict), Expo Router |
| On-device ML | `onnxruntime-react-native` (needs a development build, does not run in Expo Go) |
| Storage | SQLite via `expo-sqlite`; lock via `expo-local-authentication` |
| Charts / animation | `react-native-gifted-charts` (on `react-native-svg`), `lottie-react-native` (original badge animation) |
| Model | Python 3.12, scikit-learn, skl2onnx, ONNX Runtime |
| Tests | Jest + React Native Testing Library (app), pytest (model) |
| CI | GitHub Actions: lint, type-check, tests for both parts, APK build, APK attached to GitHub Releases |

## Getting started

Requirements: Node 22, JDK 17 and Android Studio (SDK + emulator), or a phone with USB debugging. Python 3.11+ only if you want to retrain the model.

```bash
git clone https://github.com/giangggvu/mindvault.git
cd mindvault
npm ci
npx expo run:android      # builds and installs a development build, then starts Metro
```

`onnxruntime-react-native` is a native module, so **Expo Go will not work**: always use the development build above (or `npx expo run:ios` on a Mac).

Useful scripts:

```bash
npm run lint          # ESLint (eslint-config-expo)
npm run typecheck     # tsc --noEmit
npm test              # Jest, including the parity test
```

### Install the APK instead

Every push to `main` builds an APK (download it from the workflow run's artifacts). Pushing a tag such as `v1.0.0` also attaches it to a [GitHub Release](https://github.com/giangggvu/mindvault/releases). The APK uses the release build type (the JavaScript bundle is inside, so it runs with no Metro server and no network) and is signed with the standard debug key, so Android will ask you to allow installing from unknown sources.

## Project structure

```
src/
  app/                 Expo Router screens: (tabs)/index (Write), history, stats, settings; support
  components/          UI pieces: emotion picker, badge popup (Lottie), app lock
  db/                  SQLite schema/migrations, entries, settings, progress (streaks + badges), JSON export
  domain/              Pure logic: emotions, dates, streaks, badges, chart buckets
  model/               text.ts + featurizer.ts (TF-IDF port), classifier.ts (ONNX), loader, React context
  __tests__/           Screen tests (React Native Testing Library)
assets/model/          featurizer.json, classifier.onnx, manifest.json  ← produced by training
assets/lottie/         badge.json (original animation)
model/                 Python: data download, training, evaluation, export, pytest
.github/workflows/     ci.yml
```

## The model

### Data

Training uses **UIT-VSMEC** (Ho et al., 2019, *Emotion Recognition for Vietnamese Social Media Text*), 6,927 Vietnamese Facebook comments labelled with 7 emotions. It is released by the NLP@UIT group for **non-commercial research and education**, and redistribution is not allowed. So:

- the dataset is **not** in this repository (`model/data/` is git-ignored); a script fetches it,
- MindVault is a non-commercial learning project,
- the app ships only derived artefacts (vocabulary, idf weights and model coefficients), from which the sentences cannot be reconstructed.

Read the current terms on the [NLP@UIT corpora page](https://sites.google.com/uit.edu.vn/uit-nlp/corpora-projects) before using the data.

### Retrain the model

```bash
cd model
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 1. Get the data, either:
python -m mindvault_model.data --source local   # official files from NLP@UIT, placed in model/data/raw/
python -m mindvault_model.data --source hf      # or the Hugging Face mirror clapAI/UIT-VSMEC
#    It prints label counts and two examples per label: check they look right.

# 2. Train, evaluate, export into the app, refresh the report below
python -m mindvault_model.train --update-readme

# 3. Check the app still reproduces Python exactly
cd .. && npm test -- parity
```

Training picks the regularisation strength `C` on the validation split (macro F1), then refits on train + validation; the test split is used only once, for the report. Step 2 writes `assets/model/*`, `model/reports/*` and `src/model/__tests__/fixtures/parity_cases.json`.

### Results

Test-set results, compared with the simplest possible baseline (always predicting the most frequent label):

<!-- MODEL_REPORT:START -->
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
<!-- MODEL_REPORT:END -->

Macro F1 is the headline metric because the classes are imbalanced: a model that only ever says "Vui" can have decent accuracy but a very low macro F1.

### App ↔ Python parity

`src/model/__tests__/parity.test.ts` runs the app's own TypeScript featurizer and `EmotionClassifier` on 20 diary-style sentences (`model/parity_sentences.txt`), using the exact `classifier.onnx` shipped in the app, and checks that:

- the TF-IDF vector matches scikit-learn (same non-zero indices, values equal to 10 decimal places),
- the predicted label is identical,
- every probability is within 1e-4 of scikit-learn (float32 vs float64).

It runs in CI on every push.

### Swapping in a new model (version 2)

The app only depends on the three files in `assets/model/`:

- `manifest.json`: label order, input/output tensor names, featurizer type, headline metrics
- `featurizer.json`: how to turn text into the input vector
- `classifier.onnx`: input `features` (float32 `[1, n]`) → output `probabilities` (float32 `[1, 7]`)

A deep-learning model that takes the same input only needs a new `classifier.onnx`. One that needs different input (for example token ids for a transformer) adds a new featurizer `type` next to `tfidf-syllable-v1` in `src/model/featurizer.ts`; the screens, database and stats stay unchanged.

## Limitations

- **Domain shift.** UIT-VSMEC is short social-media comments; diary writing is longer, calmer and more personal. Expect more mistakes than the test score suggests, especially between "Khác", "Buồn" and "Sợ".
- **Bag of words.** TF-IDF ignores word order and context, so negation ("không buồn") and sarcasm are easy to get wrong.
- **One emotion per entry.** Real days are mixed; the model returns a single label.
- The user can **always correct the label**, and the model's original guess is kept next to it, which will be useful data for version 2.

## Not a medical tool

MindVault is a personal journal. It does not diagnose, assess or treat anything, and the emotion suggestions can be wrong. If difficult feelings last or feel overwhelming, please talk to someone you trust or a mental-health professional.

## License

[MIT](LICENSE) © Vũ Hương Giang
