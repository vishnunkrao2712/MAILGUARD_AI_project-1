# MAILGUARD AI — Email Spam & Phishing Detection

A mini-project web application based on the attached synopsis. It uses NLP preprocessing through `TfidfVectorizer` and a `MultinomialNB` classifier to label an email as Spam or Not Spam (Ham).

## Features
- Responsive cybersecurity-themed web dashboard
- Email text classification through a trained ML pipeline
- Spam risk estimate and model confidence
- Explainability-style warning signals (urgency, prize claims, credential requests, links)
- Batch CSV screening (expects a `text` column; up to 500 messages)
- Accuracy, precision, recall and F1 metrics on a held-out test split

## Technology
Python, Flask, scikit-learn, pandas, TF-IDF, Multinomial Naive Bayes, HTML, CSS and JavaScript.

## Run locally
1. Install Python 3.10 or later.
2. Open a terminal in this project folder.
3. Create and activate a virtual environment (recommended):
   - Windows: `py -m venv .venv` then `.venv\\Scripts\\activate`
   - macOS/Linux: `python3 -m venv .venv` then `source .venv/bin/activate`
4. Install dependencies: `pip install -r requirements.txt`
5. Start the website: `python app.py`
6. Open `http://127.0.0.1:5000` in your browser.

The first run trains the model and creates `spam_model.joblib` automatically.

## Project structure
```
MAILGUARD_AI/
├── app.py
├── requirements.txt
├── data/
│   └── emails.csv
├── templates/
│   └── index.html
└── static/
    ├── app.js
    └── style.css
```

## How the ML pipeline works
1. The labelled dataset contains `text` and `label` columns.
2. The data is split into training and test sets using a stratified split.
3. TF-IDF converts the message text into numerical feature vectors. It uses unigrams and bigrams.
4. Multinomial Naive Bayes learns the relationship between text features and spam/ham labels.
5. The model is evaluated using accuracy, spam precision, spam recall, F1-score and a confusion matrix.
6. New messages are passed through the same pipeline for prediction.

## Dataset note — important for your report
The included CSV is a small illustrative dataset so the project runs immediately. Metrics from it are only demonstration results and are not evidence of real-world performance. For a stronger academic evaluation, replace `data/emails.csv` with a larger, properly licensed and labelled email dataset. Keep the column names `text` and `label`, with labels exactly `spam` and `ham`, then delete `spam_model.joblib` and restart the app to retrain.

## Responsible-use note
This is an educational screening prototype, not a production email gateway. It does not connect to an inbox or open links. The risk percentage is the classifier's estimated spam probability, not a guarantee that a message is safe or malicious. Never enter passwords, personal information or confidential email content into a public demo.
