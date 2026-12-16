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

    function notify(message) {
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 2200);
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

        let questions = lines
            .map(line => line
                .replace(/^#{1,6}\s*/, "")
                .replace(/^\*\*/, "")
                .replace(/\*\*$/, "")
                .replace(/^(?:question\s*)?\d+\s*[.):\-]\s*/i, "")
                .replace(/^[-*•]\s*/, "")
                .trim()
            )
            .filter(line =>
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
            copy.setAttribute("aria-label", "Copier la question " + (index + 1));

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
            button.disabled = true;
            if (refresh) refresh.textContent = "⏳ Génération...";
        } else {
            button.textContent = "⏳ Gemini réfléchit...";
        }

        const selectedMode = refreshing ? "questions" : mode.value;

        if (selectedMode === "questions" && list) {
            list.innerHTML = '<p class="v7-empty">Gemini prépare de nouvelles questions...</p>';
        }

        result.textContent = "🤖 Connexion à Gemini...";

        let context = contexte.value.trim();

        if (refreshing && lastQuestions.length) {
            context += "\n\nIMPORTANT : propose 8 nouvelles questions différentes de celles-ci. Ne les répète pas :\n";
            context += lastQuestions.map((q, i) => (i + 1) + ". " + q).join("\n");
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
                    throw new Error("Impossible d'extraire les questions de Gemini.");
                }

                lastQuestions = questions;
                renderQuestions(questions);

                result.textContent =
                    questions.length + " questions proposées par Gemini.";

                notify("Nouvelles questions disponibles !");
            } else if (list) {
                list.innerHTML = "";
            }

            // Synchronisation du résultat avec le panneau flottant.
            if (
                window.QuestionsOverlay &&
                localStorage.getItem("questions_overlay_active") === "true"
            ) {
                QuestionsOverlay.updateText(
                    answer,
                    function () {
                        console.log("Réponse envoyée au panneau flottant.");
                    },
                    function (error) {
                        console.error("Erreur panneau flottant:", error);
                    }
                );
            }

        } catch (error) {
            result.textContent =
                "Connexion impossible : " + error.message +
                "\nVérifie que le serveur Gemini est démarré.";

            if (list && selectedMode === "questions") {
                list.innerHTML =
                    '<p class="v7-empty">Impossible de charger les questions. Réessaie.</p>';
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
        }
    }

    button.addEventListener("click", () => generateGemini(false));

    if (refresh) {
        refresh.addEventListener("click", () => {
            mode.value = "questions";
            generateGemini(true);
        });
    }
});
