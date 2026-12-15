document.addEventListener("DOMContentLoaded", function () {
    const button = document.getElementById("gemini-generate");
    const mode = document.getElementById("gemini-mode");
    const style = document.getElementById("gemini-style");
    const contexte = document.getElementById("gemini-context");
    const result = document.getElementById("gemini-result");

    if (!button || !mode || !contexte || !result) return;

    button.addEventListener("click", async function () {
        button.disabled = true;
        result.textContent = "🤖 Gemini réfléchit...";

        try {
            const response = await fetch(
                "http://127.0.0.1:8788/api/conversation",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        mode: mode.value,
                        style: style ? style.value : "amical",
                        contexte: contexte.value
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Erreur Gemini");
            }

            result.textContent = data.answer || "Réponse vide.";

            // Transmettre la réponse au panneau flottant
            if (window.QuestionsOverlay &&
                localStorage.getItem("questions_overlay_active") === "true") {

                QuestionsOverlay.updateText(
                    data.answer || "Réponse vide.",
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
        } finally {
            button.disabled = false;
        }
    });
});
