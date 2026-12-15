const express = require("express");

const app = express();
app.use(express.json({ limit: "20kb" }));

app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
});

app.post("/api/conversation", async (req, res) => {
    try {
        const key = process.env.GEMINI_API_KEY;

        if (!key) {
            return res.status(500).json({
                error: "Clé Gemini non configurée"
            });
        }

        const mode = String(req.body.mode || "questions");
        const contexte = String(req.body.contexte || "").slice(0, 4000);

        const styles = {
            amical: "amical, naturel et chaleureux",
            drole: "drôle, léger et respectueux",
            serieux: "sérieux, clair et posé",
            attentionne: "attentionné, empathique et respectueux"
        };

        const style = styles[req.body.style] || styles.amical;

        const instructions = `
Tu es Questions V4, un assistant qui aide un adolescent
à communiquer naturellement et respectueusement.

Tu aides à :
- Proposer des questions intéressantes pour faire connaissance.
- Découvrir ses passions, goûts, projets et centres d'intérêt.
- Suggérer des réponses chaleureuses, naturelles et authentiques.
- Éviter les phrases manipulatrices, insistantes ou culpabilisantes.
- Respecter les limites et le consentement de l'autre personne.
- Ne jamais prétendre qu'une phrase garantit de plaire.

Réponds en français, avec des propositions concrètes et courtes.
Mode demandé : ${mode}
Style demandé : ${style}
Contexte/message fourni : ${contexte}

Si le contexte est vide, propose des exemples adaptés au mode.
`;

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": key
                },
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{ text: instructions }]
                    },
                    contents: [{
                        role: "user",
                        parts: [{
                            text: mode === "questions"
                                ? "Propose 8 bonnes questions pour faire connaissance."
                                : "Propose 3 réponses possibles à ce message."
                        }]
                    }],
                    generationConfig: {
                        temperature: 0.8,
                        maxOutputTokens: 900
                    }
                })
            }
        );

        const raw = await response.text();

        let data = {};
      try {
       data = JSON.parse(raw);
    } catch (e) {
    console.error("Erreur serveur:", e.stack || e.message);

    return res.status(502).json({
        error: "Réponse JSON invalide du serveur Gemini",
        details: e.message
    });
}

    if (!response.ok) {
       console.error("Gemini HTTP:", response.status, raw);

      return res.status(502).json({
          error: "Gemini HTTP " + response.status,
          details: raw.slice(0, 2000)
      });
  }

        const texte = data.candidates?.[0]?.content?.parts
            ?.map(p => p.text || "")
            .join("\n");

        if (!texte) {
            return res.status(502).json({
                error: "Réponse Gemini vide"
            });
        }

        res.json({ answer: texte });

    } catch (e) {
        console.error("Erreur serveur:", e.message);
        res.status(500).json({
            error: "Erreur de connexion au serveur Gemini"
        });
    }
});

app.listen(8788, "127.0.0.1", () => {
    console.log("Questions V4 Gemini : http://127.0.0.1:8788");
});
