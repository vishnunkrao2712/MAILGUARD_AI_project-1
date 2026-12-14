
from pathlib import Path
import re
import ipaddress
from urllib.parse import urlparse

import joblib
import pandas as pd
from flask import Flask, render_template, request, jsonify

from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    roc_curve,
    roc_auc_score
)

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "emails.csv"
MODEL_PATH = ROOT / "spam_model.joblib"

app = Flask(__name__)


# ------------------------------------------
# TRAIN MAIN SPAM DETECTION MODEL
# ------------------------------------------

def train_model():
    df = pd.read_csv(DATA).dropna(subset=["text", "label"])

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"].astype(str),
        df["label"].astype(str),
        test_size=0.25,
        random_state=42,
        stratify=df["label"]
    )

    model = Pipeline([
        ("tfidf", TfidfVectorizer(
            lowercase=True,
            stop_words="english",
            ngram_range=(1, 2),
            max_features=6000
        )),
        ("classifier", MultinomialNB(alpha=0.5))
    ])

    model.fit(X_train, y_train)
    predictions = model.predict(X_test)

    metrics = {
        "accuracy": round(
            float(accuracy_score(y_test, predictions)) * 100, 2
        ),
        "precision": round(
            float(precision_score(
                y_test, predictions,
                pos_label="spam", zero_division=0
            )) * 100, 2
        ),
        "recall": round(
            float(recall_score(
                y_test, predictions,
                pos_label="spam", zero_division=0
            )) * 100, 2
        ),
        "f1": round(
            float(f1_score(
                y_test, predictions,
                pos_label="spam", zero_division=0
            )) * 100, 2
        ),
        "confusion_matrix": confusion_matrix(
            y_test, predictions, labels=["ham", "spam"]
        ).tolist(),
        "dataset_size": int(len(df))
    }

    joblib.dump(
        {"model": model, "metrics": metrics},
        MODEL_PATH
    )

    return model, metrics


def load_model():
    if not MODEL_PATH.exists():
        return train_model()

    saved = joblib.load(MODEL_PATH)
    return saved["model"], saved["metrics"]


model, metrics = load_model()


# ------------------------------------------
# COMPARE THREE MACHINE LEARNING MODELS
# ------------------------------------------

def compare_models():

    df = pd.read_csv(DATA).dropna(subset=["text", "label"])

    X = df["text"].astype(str)
    y = df["label"].astype(str)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.25,
        random_state=42,
        stratify=y
    )

    models = {
        "Naive Bayes": MultinomialNB(alpha=0.5),
        "Logistic Regression": LogisticRegression(max_iter=1000),
        "Support Vector Machine": LinearSVC()
    }

    comparison = []

    for name, classifier in models.items():

        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(
                lowercase=True,
                stop_words="english",
                ngram_range=(1, 2),
                max_features=6000
            )),
            ("classifier", classifier)
        ])

        # Train model
        pipeline.fit(X_train, y_train)

        # Predict classes
        predictions = pipeline.predict(X_test)

        # Get spam scores for ROC calculation
        if hasattr(pipeline, "predict_proba"):
            classes = list(pipeline.classes_)
            spam_index = classes.index("spam")
            scores = pipeline.predict_proba(X_test)[:, spam_index]
        else:
            scores = pipeline.decision_function(X_test)

        # Calculate ROC curve
        fpr, tpr, thresholds = roc_curve(
            y_test,
            scores,
            pos_label="spam"
        )

        # Calculate AUC
        auc_score = roc_auc_score(
            (y_test == "spam").astype(int),
            scores
        )

        # Confusion matrix
        matrix = confusion_matrix(
            y_test,
            predictions,
            labels=["ham", "spam"]
        )

        # Store comparison results
        comparison.append({
            "model": name,

            "accuracy": round(
                accuracy_score(y_test, predictions) * 100, 2
            ),

            "precision": round(
                precision_score(
                    y_test,
                    predictions,
                    pos_label="spam",
                    zero_division=0
                ) * 100, 2
            ),

            "recall": round(
                recall_score(
                    y_test,
                    predictions,
                    pos_label="spam",
                    zero_division=0
                ) * 100, 2
            ),

            "f1": round(
                f1_score(
                    y_test,
                    predictions,
                    pos_label="spam",
                    zero_division=0
                ) * 100, 2
            ),

            "confusion_matrix": matrix.tolist(),

            "auc": round(float(auc_score), 4),

            "fpr": fpr.tolist(),

            "tpr": tpr.tolist()
        })

    return comparison


# ------------------------------------------
# SUSPICIOUS EMAIL PATTERNS
# ------------------------------------------

SUSPICIOUS_PATTERNS = {
    "Urgency or pressure":
        r"\b(urgent|immediately|act now|expires today|final notice|limited time)\b",

    "Prize or unrealistic reward":
        r"\b(won|winner|free prize|gift card|lottery|bonus|claim your reward)\b",

    "Credential or account request":
        r"\b(password|verify your account|bank details|card details|confirm your details|login now)\b",

    "Contains a link":
        r"(https?://|www\.)"
}


# ------------------------------------------
# ANALYZE URL STRUCTURE
# ------------------------------------------

def analyze_urls(text):

    urls = re.findall(
        r"https?://[^\s<>\"']+|www\.[^\s<>\"']+",
        text,
        re.I
    )

    findings = []

    for original_url in urls:

        url = original_url.rstrip(".,;:!?)\"]}")

        normalized_url = (
            url if url.lower().startswith(("http://", "https://"))
            else "http://" + url
        )

        parsed = urlparse(normalized_url)
        host = parsed.hostname or ""

        reasons = []

        if len(url) > 100:
            reasons.append("Unusually long URL")

        if "@" in parsed.netloc:
            reasons.append("Contains an @ symbol in the address")

        if host.startswith("xn--") or ".xn--" in host:
            reasons.append("Internationalized domain encoding")

        try:
            ipaddress.ip_address(host)
            reasons.append(
                "Uses an IP address instead of a domain name"
            )
        except ValueError:
            pass

        shorteners = [
            "bit.ly", "tinyurl.com", "t.co",
            "goo.gl", "is.gd", "cutt.ly"
        ]

        if host.lower() in shorteners:
            reasons.append("Uses a URL-shortening service")

        findings.append({
            "url": url,
            "suspicious": bool(reasons),
            "reasons": reasons
        })

    return findings


# ------------------------------------------
# ANALYZE EMAIL
# ------------------------------------------

def analyze_email(text):

    cleaned = text.strip()

    if not cleaned:
        raise ValueError("Please enter an email message.")

    prediction = model.predict([cleaned])[0]
    probabilities = model.predict_proba([cleaned])[0]

    classes = list(model.classes_)

    spam_probability = (
        float(probabilities[classes.index("spam")])
        if "spam" in classes else 0.0
    )

    reasons = [
        name for name, pattern in SUSPICIOUS_PATTERNS.items()
        if re.search(pattern, cleaned, re.I)
    ]

    url_results = analyze_urls(cleaned)

    suspicious_urls = [
        item for item in url_results if item["suspicious"]
    ]

    phishing_risk = (
        "HIGH" if suspicious_urls
        else "REVIEW" if url_results
        else "NO LINK FOUND"
    )

    return {
        "label": "SPAM" if prediction == "spam" else "NOT SPAM",
        "class": prediction,
        "risk": round(spam_probability * 100, 1),
        "confidence": round(float(max(probabilities)) * 100, 1),
        "reasons": reasons,
        "urls": url_results,
        "phishing_risk": phishing_risk,

        "message": (
            "This message contains patterns commonly associated with spam."
            if prediction == "spam"
            else "The model found this message more similar to legitimate examples."
        ),

        "disclaimer": (
            "Automated screening can make mistakes. "
            "URL checks examine address structure only; they do not verify "
            "website reputation or guarantee safety."
        )
    }


# ------------------------------------------
# HOME PAGE
# ------------------------------------------

@app.route("/")
def home():
    return render_template("index.html", metrics=metrics)


# ------------------------------------------
# SINGLE EMAIL ANALYSIS API
# ------------------------------------------

@app.route("/api/analyze", methods=["POST"])
def analyze():

    data = request.get_json(silent=True) or {}

    try:
        return jsonify(analyze_email(data.get("text", "")))

    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


# ------------------------------------------
# BULK CSV ANALYSIS API
# ------------------------------------------

@app.route("/api/batch", methods=["POST"])
def batch():

    file = request.files.get("file")

    if not file:
        return jsonify({
            "error": "Choose a CSV file first."
        }), 400

    try:
        df = pd.read_csv(file)

        text_col = (
            "text" if "text" in df.columns
            else df.columns[0]
        )

        rows = []

        for value in df[text_col].dropna().astype(str).head(500):

            result = analyze_email(value)

            rows.append({
                "text": value[:180],
                "label": result["label"],
                "risk": result["risk"],
                "phishing_risk": result["phishing_risk"]
            })

        return jsonify({
            "results": rows,
            "count": len(rows)
        })

    except Exception:
        return jsonify({
            "error": "Could not read the CSV. Include a column named 'text'."
        }), 400


# ------------------------------------------
# MODEL METRICS API
# ------------------------------------------

@app.route("/api/metrics")
def get_metrics():
    return jsonify(metrics)


# ------------------------------------------
# MODEL COMPARISON AND ROC/AUC API
# ------------------------------------------

@app.route("/api/compare")
def get_comparison():

    try:
        comparison = compare_models()

        return jsonify({
            "models": comparison
        })

    except Exception:
        app.logger.exception("Model comparison failed")

        return jsonify({
            "error": "Model comparison failed. Check the dataset and server terminal."
        }), 500


# ------------------------------------------
# START FLASK APPLICATION
# ------------------------------------------

if __name__ == "__main__":
    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )
