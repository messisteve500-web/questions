const API = 'http://127.0.0.1:8787/question';

const questionText = document.getElementById('question-text');
const answersContainer = document.getElementById('answers');
const favoriteBtn = document.getElementById('favorite-btn');
const newQuestionBtn = document.getElementById('new-question');
const copyQuestionBtn = document.getElementById('copy-question');
const favoritesList = document.getElementById('favorites-list');
const emptyFavorites = document.getElementById('empty-favorites');
const toast = document.getElementById('toast');

let currentQuestion = null;
let favorites = JSON.parse(localStorage.getItem('questions_favorites') || '[]');
let loading = false;

function notify(message) {
    toast.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2200);
}

async function copyText(text) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const area = document.createElement('textarea');
            area.value = text;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();

            const success = document.execCommand('copy');
            area.remove();

            if (!success) throw new Error('Copy failed');
        }

        notify('Copié dans le presse-papiers !');
    } catch (e) {
        notify('Impossible de copier.');
    }
}

function setLoading(state) {
    loading = state;
    newQuestionBtn.classList.toggle('loading', state);
    newQuestionBtn.disabled = state;
    newQuestionBtn.innerHTML = state
        ? '⏳ Génération en cours...'
        : '<span>↻</span> Nouvelle question';
}

function renderAnswers(answers) {
    answersContainer.innerHTML = '';

    answers.forEach((answer, index) => {
        const row = document.createElement('div');
        row.className = 'answer';

        const number = document.createElement('div');
        number.className = 'answer-number';
        number.textContent = String(index + 1);

        const text = document.createElement('div');
        text.className = 'answer-text';
        text.textContent = answer;

        const copy = document.createElement('button');
        copy.className = 'copy-answer';
        copy.textContent = '▢';
        copy.title = 'Copier cette réponse';
        copy.addEventListener('click', () => copyText(answer));

        row.append(number, text, copy);
        answersContainer.appendChild(row);
    });
}

function renderQuestion(data) {
    if (!data || !data.question || !Array.isArray(data.answers)) {
        console.error('Question invalide reçue');
        return;
    }

    currentQuestion = {
        question: data.question,
        answers: data.answers
    };

    questionText.textContent = data.question;
    renderAnswers(data.answers);
    updateFavoriteButton();

    // Synchronisation avec la fenêtre flottante
    if (window.QuestionsOverlay &&
        localStorage.getItem('questions_overlay_active') === 'true') {

        QuestionsOverlay.update(
            data.question,
            data.answers,
            function () {
                console.log('Questions AI : synchronisation réussie');
            },
            function (error) {
                console.error('Erreur de synchronisation :', error);
            }
        );
    }
}

async function generateQuestion() {
    if (loading) return;

    setLoading(true);
    questionText.textContent = 'Gemini prépare une question...';
    answersContainer.innerHTML = '';
    favoriteBtn.disabled = true;

    try {
        const response = await fetch(API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                type: 'question'
            })
        });

        if (!response.ok) {
            throw new Error('Serveur Gemini indisponible');
        }

        const data = await response.json();

        if (!data.question || !Array.isArray(data.answers)
            || data.answers.length !== 3) {
            throw new Error('Format Gemini incorrect');
        }

        renderQuestion(data);
    } catch (error) {
        questionText.textContent =
            'Impossible de joindre Gemini. Vérifie que le serveur Termux est lancé.';
        answersContainer.innerHTML = '';
        notify('Connexion Gemini indisponible');
        console.error(error);
    } finally {
        favoriteBtn.disabled = false;
        setLoading(false);
    }
}

function updateFavoriteButton() {
    if (!currentQuestion) return;

    const exists = favorites.some(item =>
        item.question === currentQuestion.question
    );

    favoriteBtn.classList.toggle('saved', exists);
    favoriteBtn.textContent = exists
        ? '♥ Enregistrée dans les favoris'
        : '♡ Ajouter aux favoris';
}

function saveFavorites() {
    localStorage.setItem(
        'questions_favorites',
        JSON.stringify(favorites)
    );
}

function toggleFavorite() {
    if (!currentQuestion) return;

    const index = favorites.findIndex(item =>
        item.question === currentQuestion.question
    );

    if (index >= 0) {
        favorites.splice(index, 1);
        notify('Retirée des favoris');
    } else {
        favorites.push(currentQuestion);
        notify('Question enregistrée ♥');
    }

    saveFavorites();
    updateFavoriteButton();
    renderFavorites();
}

function renderFavorites() {
    favoritesList.innerHTML = '';
    emptyFavorites.style.display = favorites.length ? 'none' : 'block';

    favorites.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'favorite-card';

        const title = document.createElement('h3');
        title.textContent = item.question;

        const answerText = document.createElement('p');
        answerText.textContent = item.answers
            .map((a, i) => `${i + 1}. ${a}`)
            .join('\n');

        const actions = document.createElement('div');
        actions.className = 'favorite-actions';

        const copy = document.createElement('button');
        copy.textContent = '▢ Copier';
        copy.addEventListener('click', () => {
            copyText(item.question + '\n\n' +
                item.answers.map((a, i) => `${i + 1}. ${a}`).join('\n'));
        });

        const remove = document.createElement('button');
        remove.textContent = '♥ Supprimer';
        remove.addEventListener('click', () => {
            favorites.splice(index, 1);
            saveFavorites();
            renderFavorites();
            updateFavoriteButton();
            notify('Favori supprimé');
        });

        actions.append(copy, remove);
        card.append(title, answerText, actions);
        favoritesList.appendChild(card);
    });
}

function switchPage(page) {
    document.querySelectorAll('.page').forEach(el => {
        el.classList.remove('active');
    });

    document.querySelectorAll('.nav-btn').forEach(el => {
        el.classList.toggle('active', el.dataset.page === page);
    });

    document.getElementById(page + '-page').classList.add('active');

    if (page === 'favorites') {
        renderFavorites();
    }
}

document.querySelectorAll('.nav-btn').forEach(button => {
    button.addEventListener('click', () => {
        switchPage(button.dataset.page);
    });
});

newQuestionBtn.addEventListener('click', generateQuestion);

copyQuestionBtn.addEventListener('click', () => {
    if (currentQuestion) {
        copyText(currentQuestion.question);
    }
});

favoriteBtn.addEventListener('click', toggleFavorite);

renderFavorites();
generateQuestion();

// ===== PERSONNALISATION DU ROBOT IA =====

const robots = {
    blue: "Bleu",
    neon: "Néon",
    violet: "Violet",
    "blue-neon": "Bleu néon",
    "violet-neon": "Violet néon",
    red: "Rouge",
    black: "Noir"
};

let selectedRobot =
    localStorage.getItem("questions_robot") || "blue";

function updateRobotPreview(robot) {
    const preview = document.getElementById("robot-preview");
    const name = document.getElementById("robot-preview-name");

    if (!preview || !name || !robots[robot]) return;

    preview.className = "robot-avatar " + robot;
    name.textContent = robots[robot];

    document.querySelectorAll(".robot-option").forEach(btn => {
        btn.classList.toggle(
            "selected",
            btn.dataset.robot === robot
        );
    });
}

document.querySelectorAll(".robot-option").forEach(btn => {
    btn.addEventListener("click", () => {
        selectedRobot = btn.dataset.robot;
        updateRobotPreview(selectedRobot);
    });
});

document.getElementById("apply-robot").addEventListener("click", () => {
    localStorage.setItem("questions_robot", selectedRobot);
    updateRobotPreview(selectedRobot);

    if (window.QuestionsOverlay) {
        QuestionsOverlay.setRobot(
            selectedRobot,
            function () {
                console.log("Robot Android actualisé.");
            },
            function (error) {
                console.error("Erreur robot Android :", error);
            }
        );
    }

    notify("Robot " + robots[selectedRobot] + " sélectionné !");
});

updateRobotPreview(selectedRobot);

// ===== FIN PERSONNALISATION =====

function finishQuestionsBubbleActivation() {
    const overlay = window.QuestionsOverlay;

    if (!overlay) {
        notify("Plugin QuestionsOverlay non disponible.");
        return;
    }

    overlay.checkPermission(function (status) {
        if (String(status) !== "granted") {
            notify("Autorisation Android non accordée.");
            return;
        }

        overlay.show(function () {
            localStorage.setItem("questions_overlay_active", "true");
            localStorage.removeItem("questions_overlay_pending");
            notify("Assistant flottant activé !");

            overlay.setRobot(
                selectedRobot,
                function () {
                    console.log("Robot restauré sur la bulle Android.");
                },
                function (error) {
                    console.error("Erreur de restauration du robot :", error);
                }
            );

            if (currentQuestion) {
                overlay.update(
                    currentQuestion.question,
                    currentQuestion.answers,
                    function () {
                        console.log("Question initiale synchronisée.");
                    },
                    function (error) {
                        console.error("Erreur de synchronisation :", error);
                    }
                );
            }
        }, function (error) {
            localStorage.removeItem("questions_overlay_active");
            console.error("Erreur d'affichage :", error);
            notify("Erreur d'affichage : " + error);
        });
    }, function (error) {
        console.error("Erreur de vérification :", error);
        notify("Impossible de vérifier l'autorisation Android.");
    });
}

function activateQuestionsBubble() {
    const overlay = window.QuestionsOverlay;

    if (!overlay) {
        notify("Plugin QuestionsOverlay non disponible.");
        return;
    }

    overlay.requestPermission(function (message) {
        const result = String(message);

        if (result.includes("déjà accordée")) {
            finishQuestionsBubbleActivation();
        } else if (result.includes("Autorisation demandée")) {
            localStorage.setItem("questions_overlay_pending", "true");

            overlay.setRobot(
                selectedRobot,
                function () {
                    console.log("Robot sauvegardé avant autorisation Android.");
                },
                function (error) {
                    console.error("Erreur de sauvegarde du robot :", error);
                }
            );

            notify(
                "Accorde l'autorisation Android. " +
                "La bulle apparaîtra à ton retour."
            );
        }
    }, function (error) {
        console.error("Erreur d'autorisation :", error);
        notify("Erreur d'autorisation : " + error);
    });
}

// Vérification lorsque l'utilisateur revient des paramètres Android.
document.addEventListener("resume", function () {
    if (
        localStorage.getItem("questions_overlay_pending") === "true"
    ) {
        finishQuestionsBubbleActivation();
    }
}, false);

const activateBubbleButton = document.getElementById(
    "activate-questions-bubble"
);

if (activateBubbleButton) {
    activateBubbleButton.addEventListener(
        "click",
        activateQuestionsBubble
    );
}
