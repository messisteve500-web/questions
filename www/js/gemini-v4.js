document.addEventListener("DOMContentLoaded", function () {
    const button = document.getElementById("gemini-generate");
    const refresh = document.getElementById("gemini-refresh-questions");
    const mode = document.getElementById("gemini-mode");
    const style = document.getElementById("gemini-style");
    const contexte = document.getElementById("gemini-context");
    const result = document.getElementById("gemini-result");
    const list = document.getElementById("gemini-questions-list");
    const toast = document.getElementById("toast");

    if (!button || !mode || !contexte || !result) return;

    let lastQuestions = [];
    let generating = false;
    let overlayRefreshRequested = false;

    function notify(message) {
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 2200);
    }

    function overlayActive() {
        return !!window.QuestionsOverlay &&
            (
                localStorage.getItem("questions_overlay_active") === "true" ||
                overlayRefreshRequested
            );
    }

    function updateFloatingQuestions(questions) {
        if (!overlayActive()) return;

        QuestionsOverlay.update(
            "✨ Questions pour faire connaissance",
            questions,
            function () {
                console.log("Questions synchronisées avec la fenêtre flottante.");
            },
            function (error) {
                console.error("Erreur de synchronisation :", error);
            }
        );
    }

    function updateFloatingAnswer(answer) {
        if (!overlayActive()) return;

        QuestionsOverlay.updateText(
            answer,
            function () {
                console.log("Réponse Gemini synchronisée.");
            },
            function (error) {
                console.error("Erreur panneau flottant :", error);
            }
        );
    }

    async function copyQuestion(question) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(question);
            } else {
                const area = document.createElement("textarea");
                area.value = question;
                area.style.position = "fixed";
                area.style.opacity = "0";
                document.body.appendChild(area);
                area.select();

                const success = document.execCommand("copy");
                area.remove();

                if (!success) throw new Error("Copie impossible");
            }

            notify("Question copiée !");
        } catch (error) {
            notify("Impossible de copier cette question.");
        }
    }

    function extractQuestions(text) {
        const lines = text.split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean);

        let questions = lines.map(line => line
            .replace(/^#{1,6}\s*/, "")
            .replace(/^\*\*/, "")
            .replace(/\*\*$/, "")
            .replace(/^(?:question\s*)?\d+\s*[.):\-]\s*/i, "")
            .replace(/^[-*•]\s*/, "")
            .trim()
        ).filter(line =>
            line.length > 12 &&
            (line.includes("?") || line.length > 35)
        );

        if (questions.length < 2) {
            questions = (text.match(/[^?]+\?/g) || [])
                .map(q => q.trim())
                .filter(q => q.length > 12);
        }

        return [...new Set(questions)].slice(0, 8);
    }

    function renderQuestions(questions) {
        if (!list) return;

        list.replaceChildren();

        questions.forEach((question, index) => {
            const card = document.createElement("div");
            card.className = "v7-question-card";

            const number = document.createElement("span");
            number.className = "v7-question-number";
            number.textContent = String(index + 1);

            const text = document.createElement("div");
            text.className = "v7-question-text";
            text.textContent = question;

            const copy = document.createElement("button");
            copy.className = "v7-copy";
            copy.textContent = "▢";
            copy.type = "button";
            copy.title = "Copier cette question";
            copy.setAttribute(
                "aria-label",
                "Copier la question " + (index + 1)
            );

            copy.addEventListener("click", () => copyQuestion(question));

            card.append(number, text, copy);
            list.appendChild(card);
        });
    }

    async function generateGemini(refreshing) {
        if (generating) return;

        generating = true;
        button.disabled = true;

        if (refresh) refresh.disabled = true;

        const oldButtonText = button.textContent;
        const oldRefreshText = refresh ? refresh.textContent : "";

        if (refreshing) {
            if (refresh) refresh.textContent = "⏳ Génération...";
        } else {
            button.textContent = "⏳ Gemini réfléchit...";
        }

        const selectedMode = refreshing ? "questions" : mode.value;

        if (selectedMode === "questions" && list) {
            list.innerHTML =
                '<p class="v7-empty">Gemini prépare de nouvelles questions...</p>';
        }

        result.textContent = "🤖 Connexion à Gemini...";

        let context = contexte.value.trim();

        if (refreshing && lastQuestions.length) {
            context +=
                "\n\nIMPORTANT : propose 8 nouvelles questions différentes de celles-ci. Ne les répète pas :\n";

            context += lastQuestions
                .map((q, i) => (i + 1) + ". " + q)
                .join("\n");
        }

        try {
            const response = await fetch(
                "http://127.0.0.1:8788/api/conversation",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        mode: selectedMode,
                        style: style ? style.value : "amical",
                        contexte: context
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Erreur Gemini");
            }

            const answer = data.answer || "";

            if (!answer.trim()) {
                throw new Error("Gemini a retourné une réponse vide.");
            }

            result.textContent = answer;

            if (selectedMode === "questions") {
                const questions = extractQuestions(answer);

                if (!questions.length) {
                    throw new Error(
                        "Impossible d'extraire les questions de Gemini."
                    );
                }

                lastQuestions = questions;
                renderQuestions(questions);

                result.textContent =
                    questions.length + " questions proposées par Gemini.";

                updateFloatingQuestions(questions);

                notify("Nouvelles questions disponibles !");

            } else {
                if (list) list.replaceChildren();
                updateFloatingAnswer(answer);
            }

        } catch (error) {
            result.textContent =
                "Connexion impossible : " + error.message +
                "\nVérifie que le serveur Gemini est démarré.";

            if (list && selectedMode === "questions") {
                list.replaceChildren();

                const message = document.createElement("p");
                message.className = "v7-empty";
                message.textContent =
                    "Impossible de charger les questions. Réessaie.";

                list.appendChild(message);
            }

            notify("Erreur Gemini");
            console.error(error);

        } finally {
            generating = false;

            button.disabled = false;
            button.textContent = oldButtonText;

            if (refresh) {
                refresh.disabled = false;
                refresh.textContent = oldRefreshText;
            }

            // Réactive le bouton Android même si Gemini échoue.
            if (overlayRefreshRequested) {
                updateFloatingQuestions(lastQuestions);
                overlayRefreshRequested = false;
            }
        }
    }

    button.addEventListener("click", function () {
        generateGemini(false);
    });

    if (refresh) {
        refresh.addEventListener("click", function () {
            mode.value = "questions";
            generateGemini(true);
        });
    }

    // Événement envoyé par le bouton de la fenêtre Android.
    window.addEventListener("questionsOverlayRefresh", function () {
        if (generating) return;

        overlayRefreshRequested = true;
        mode.value = "questions";
        generateGemini(true);
    });
});
