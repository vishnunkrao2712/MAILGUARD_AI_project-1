// ==========================================
// MAILGUARD AI - MAIN JAVASCRIPT
// ==========================================

// ELEMENT REFERENCES
const emailText = document.getElementById("emailText");
const charCount = document.getElementById("charCount");
const errorBox = document.getElementById("error");


// ==========================================
// CHARACTER COUNTER
// ==========================================

emailText.addEventListener("input", () => {
    charCount.textContent = emailText.value.length;
});


// ==========================================
// LOAD SAMPLE EMAIL
// ==========================================

document.getElementById("sampleBtn").addEventListener("click", () => {
    emailText.value =
        "URGENT: Your account will be suspended today. " +
        "Verify your password immediately using this link " +
        "to claim your reward: http://bit.ly/example";

    charCount.textContent = emailText.value.length;
    emailText.focus();
});


// ==========================================
// CLEAR RESULTS
// ==========================================

document.getElementById("clearBtn").addEventListener("click", () => {
    emailText.value = "";
    charCount.textContent = "0";
    errorBox.textContent = "";

    document.getElementById("result").classList.add("hidden");
    document.getElementById("emptyState").classList.remove("hidden");

    document.getElementById("urlResults").replaceChildren();

    document.getElementById("phishingRisk").textContent =
        "AWAITING ANALYSIS";

    document.getElementById("phishingRisk").className = "result-badge";

    // Reset email category
    document.getElementById("categoryValue").textContent = "—";

    document.getElementById("categoryReason").textContent =
        "Category will appear after analysis.";
});


// ==========================================
// DISPLAY PHISHING URL ANALYSIS
// ==========================================

function displayURLResults(data) {
    const container = document.getElementById("urlResults");
    const riskBadge = document.getElementById("phishingRisk");

    container.replaceChildren();

    riskBadge.textContent = data.phishing_risk || "UNKNOWN";
    riskBadge.className = "result-badge";

    if (data.phishing_risk === "HIGH") {
        riskBadge.classList.add("spam");
    }

    if (!data.urls || data.urls.length === 0) {
        const message = document.createElement("span");
        message.className = "no-reasons";
        message.textContent = "No URLs detected in this email.";
        container.appendChild(message);
        return;
    }

    data.urls.forEach(item => {
        const card = document.createElement("div");
        card.className = "url-result";

        const url = document.createElement("div");
        url.className = "url-address";
        url.textContent = item.url;

        const status = document.createElement("div");
        status.className = "url-status";

        status.textContent = item.suspicious
            ? "⚠ Suspicious URL indicators detected"
            : "No structural warning indicators detected";

        card.appendChild(url);
        card.appendChild(status);

        if (item.reasons && item.reasons.length > 0) {
            const list = document.createElement("ul");

            item.reasons.forEach(reason => {
                const li = document.createElement("li");
                li.textContent = reason;
                list.appendChild(li);
            });

            card.appendChild(list);
        }

        container.appendChild(card);
    });
}


// ==========================================
// DISPLAY EMAIL CATEGORY
// ==========================================

function displayEmailCategory(data) {
    const categoryValue = document.getElementById("categoryValue");
    const categoryReason = document.getElementById("categoryReason");

    categoryValue.textContent = data.category || "General";

    categoryReason.textContent =
        data.category_reason ||
        "Category estimated from message keywords.";
}


// ==========================================
// ANALYZE EMAIL
// ==========================================

document.getElementById("analyzeBtn").addEventListener("click", async () => {
    errorBox.textContent = "";

    const button = document.getElementById("analyzeBtn");

    button.disabled = true;
    button.innerHTML = "<span>◌</span> Analysing...";

    try {
        const response = await fetch("/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                text: emailText.value
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Analysis failed");
        }

        document.getElementById("emptyState").classList.add("hidden");
        document.getElementById("result").classList.remove("hidden");

        // Spam classification
        const badge = document.getElementById("resultBadge");

        badge.textContent = data.label;
        badge.className =
            "result-badge " + (data.class === "spam" ? "spam" : "");

        // Spam risk
        document.getElementById("riskValue").textContent = data.risk;
        document.getElementById("riskBar").style.width = data.risk + "%";

        document.getElementById("resultMessage").textContent = data.message;

        // Email category
        displayEmailCategory(data);

        // Model confidence
        document.getElementById("confidenceValue").textContent =
            data.confidence + "%";

        document.getElementById("disclaimer").textContent =
            data.disclaimer;

        // Detection signals
        const reasons = document.getElementById("reasons");
        reasons.replaceChildren();

        if (data.reasons && data.reasons.length > 0) {
            data.reasons.forEach(reason => {
                const el = document.createElement("span");
                el.className = "reason";
                el.textContent = reason;
                reasons.appendChild(el);
            });
        } else {
            const el = document.createElement("span");
            el.className = "no-reasons";
            el.textContent = "No predefined warning patterns detected.";
            reasons.appendChild(el);
        }

        // Phishing URL analysis
        displayURLResults(data);

    } catch (error) {
        errorBox.textContent = error.message;

    } finally {
        button.disabled = false;
        button.innerHTML = "<span>✧</span> Analyse message <b>→</b>";
    }
});


// ==========================================
// BULK CSV ANALYSIS
// ==========================================

document.getElementById("bulkBtn").addEventListener("click", async () => {
    const file = document.getElementById("csvFile").files[0];
    const out = document.getElementById("bulkOutput");

    if (!file) {
        out.textContent = "Please choose a CSV file.";
        return;
    }

    const form = new FormData();
    form.append("file", file);

    out.textContent = "Analysing messages...";

    try {
        const response = await fetch("/api/batch", {
            method: "POST",
            body: form
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Upload failed");
        }

        const table = document.createElement("table");

        table.innerHTML =
            "<thead><tr>" +
            "<th>EMAIL EXCERPT</th>" +
            "<th>CLASSIFICATION</th>" +
            "<th>EMAIL CATEGORY</th>" +
            "<th>SPAM RISK</th>" +
            "<th>PHISHING RISK</th>" +
            "</tr></thead>";

        const body = document.createElement("tbody");

        data.results.forEach(row => {
            const tr = document.createElement("tr");

            [
                row.text,
                row.label,
                row.category || "General",
                row.risk + "%",
                row.phishing_risk || "UNKNOWN"
            ].forEach(value => {
                const td = document.createElement("td");
                td.textContent = value;
                tr.appendChild(td);
            });

            body.appendChild(tr);
        });

        table.appendChild(body);
        out.replaceChildren(table);

    } catch (error) {
        out.textContent = error.message;
    }
});


// ==========================================
// MODEL COMPARISON DASHBOARD
// ==========================================

const compareBtn = document.getElementById("compareBtn");
const comparisonBody = document.getElementById("comparisonBody");
const comparisonStatus = document.getElementById("comparisonStatus");

if (compareBtn) {

    compareBtn.addEventListener("click", async () => {

        compareBtn.disabled = true;
        compareBtn.textContent = "Comparing...";

        comparisonStatus.textContent =
            "Training and evaluating models. Please wait...";

        comparisonBody.innerHTML =
            '<tr><td colspan="5">Running model comparison...</td></tr>';

        try {

            // GET MODEL COMPARISON DATA
            const response = await fetch("/api/compare");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Comparison failed."
                );
            }

            // API RETURNS AN OBJECT WITH A MODELS ARRAY
            const models = result.models;

            if (!Array.isArray(models) || models.length === 0) {
                throw new Error("No model comparison data received.");
            }

            // ======================================
            // MODEL PERFORMANCE TABLE
            // ======================================

            comparisonBody.replaceChildren();

            models.forEach(item => {

                const row = document.createElement("tr");

                [
                    item.model,
                    item.accuracy + "%",
                    item.precision + "%",
                    item.recall + "%",
                    item.f1 + "%"
                ].forEach(value => {

                    const cell = document.createElement("td");
                    cell.textContent = value;
                    row.appendChild(cell);

                });

                comparisonBody.appendChild(row);
            });

            // ======================================
            // GENERATE CONFUSION MATRICES
            // ======================================

            const confusionContainer =
                document.getElementById("confusionMatrices");

            confusionContainer.replaceChildren();

            models.forEach(item => {

                const matrix = item.confusion_matrix;

                const card = document.createElement("div");
                card.className = "confusion-card";

                const heading = document.createElement("h4");
                heading.textContent = item.model;

                card.appendChild(heading);

                const table = document.createElement("table");
                table.className = "confusion-table";

                table.innerHTML = `
                    <thead>
                        <tr>
                            <th>Actual / Predicted</th>
                            <th>Ham</th>
                            <th>Spam</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr>
                            <th>Ham</th>
                            <td class="correct-cell">${matrix[0][0]}</td>
                            <td class="error-cell">${matrix[0][1]}</td>
                        </tr>

                        <tr>
                            <th>Spam</th>
                            <td class="error-cell">${matrix[1][0]}</td>
                            <td class="correct-cell">${matrix[1][1]}</td>
                        </tr>
                    </tbody>
                `;

                card.appendChild(table);
                confusionContainer.appendChild(card);

            });

            // ======================================
            // ROC CURVE AND AUC COMPARISON
            // ======================================

            const rocContainer =
                document.getElementById("rocChart");

            const aucContainer =
                document.getElementById("aucResults");

            const width = 500;
            const height = 350;
            const padding = 50;

            const colors = [
                "#38bdf8",
                "#a78bfa",
                "#34d399"
            ];

            let rocSvg = `
                <svg
                    viewBox="0 0 ${width} ${height}"
                    class="roc-svg"
                    role="img"
                    aria-label="ROC curve comparison"
                >

                    <line
                        x1="${padding}"
                        y1="${height - padding}"
                        x2="${width - padding}"
                        y2="${height - padding}"
                        stroke="currentColor"
                    />

                    <line
                        x1="${padding}"
                        y1="${padding}"
                        x2="${padding}"
                        y2="${height - padding}"
                        stroke="currentColor"
                    />

                    <line
                        x1="${padding}"
                        y1="${padding}"
                        x2="${width - padding}"
                        y2="${height - padding}"
                        stroke="gray"
                        stroke-dasharray="6 6"
                    />

                    <text
                        x="${width / 2}"
                        y="${height - 8}"
                        text-anchor="middle"
                        fill="currentColor"
                        font-size="12"
                    >False Positive Rate</text>

                    <text
                        x="15"
                        y="${height / 2}"
                        text-anchor="middle"
                        fill="currentColor"
                        font-size="12"
                        transform="rotate(-90 15 ${height / 2})"
                    >True Positive Rate</text>
            `;

            models.forEach((item, index) => {

                if (
                    !Array.isArray(item.fpr) ||
                    !Array.isArray(item.tpr) ||
                    item.fpr.length === 0 ||
                    item.fpr.length !== item.tpr.length
                ) {
                    return;
                }

                const points = item.fpr.map((fpr, i) => {

                    const x =
                        padding + fpr * (width - 2 * padding);

                    const y =
                        height - padding -
                        item.tpr[i] * (height - 2 * padding);

                    return `${x},${y}`;

                }).join(" ");

                rocSvg += `
                    <polyline
                        points="${points}"
                        fill="none"
                        stroke="${colors[index % colors.length]}"
                        stroke-width="3"
                    />
                `;

            });

            rocSvg += "</svg>";

            if (rocContainer) {
                rocContainer.innerHTML = rocSvg;
            }

            // ======================================
            // AUC RESULTS
            // ======================================

            if (aucContainer) {

                aucContainer.replaceChildren();

                models.forEach((item, index) => {

                    const card = document.createElement("div");
                    card.className = "auc-item";

                    const name = document.createElement("span");
                    name.textContent = item.model;

                    const score = document.createElement("strong");

                    if (typeof item.auc === "number") {
                        score.textContent =
                            (item.auc * 100).toFixed(2) + "%";
                    } else {
                        score.textContent = "Not available";
                    }

                    score.style.color =
                        colors[index % colors.length];

                    card.appendChild(name);
                    card.appendChild(score);

                    aucContainer.appendChild(card);

                });

            }

            // ======================================
            // MODEL PERFORMANCE BAR CHART
            // ======================================

            const modelChart =
                document.getElementById("modelChart");

            const chartMetrics = [
                { key: "accuracy", label: "Accuracy" },
                { key: "precision", label: "Precision" },
                { key: "recall", label: "Recall" },
                { key: "f1", label: "F1 Score" }
            ];

            modelChart.replaceChildren();

            chartMetrics.forEach(metric => {

                const group = document.createElement("div");
                group.className = "chart-group";

                const heading = document.createElement("h4");
                heading.textContent = metric.label;

                group.appendChild(heading);

                models.forEach(item => {

                    const value = Number(item[metric.key]);

                    const row = document.createElement("div");
                    row.className = "chart-row";

                    const name = document.createElement("span");
                    name.className = "chart-model-name";
                    name.textContent = item.model;

                    const track = document.createElement("div");
                    track.className = "chart-track";

                    const bar = document.createElement("div");
                    bar.className = "chart-bar";

                    bar.style.width =
                        Math.max(0, Math.min(100, value)) + "%";

                    const score = document.createElement("span");
                    score.className = "chart-score";
                    score.textContent = value.toFixed(2) + "%";

                    track.appendChild(bar);

                    row.appendChild(name);
                    row.appendChild(track);
                    row.appendChild(score);

                    group.appendChild(row);

                });

                modelChart.appendChild(group);

            });

            comparisonStatus.textContent =
                "Model comparison completed successfully.";

        } catch (error) {

            comparisonStatus.textContent = error.message;

            comparisonBody.innerHTML =
                '<tr><td colspan="5">Unable to load comparison results.</td></tr>';

            console.error("Model comparison error:", error);

        } finally {

            compareBtn.disabled = false;
            compareBtn.textContent = "Compare models →";

        }

    });

}