const fallbackExamCatalog = {
  clinical: {
    key: "clinical",
    typeLabel: "Casos clinicos",
    title: "Examen de casos clinicos",
    subtitle: "120 preguntas",
    minutes: 120,
    questions: [],
  },
  laboratory: {
    key: "laboratory",
    typeLabel: "Laboratorio",
    title: "Examen de laboratorio",
    subtitle: "20-30 preguntas",
    minutes: 35,
    questions: [],
  },
};

const baseExamCatalog = typeof window !== "undefined" && window.EXAM_DATA ? window.EXAM_DATA : fallbackExamCatalog;
const themeExamCatalog = typeof window !== "undefined" && window.THEME_EXAMS ? window.THEME_EXAMS : {};
const examCatalog = {
  ...baseExamCatalog,
  ...themeExamCatalog,
};
const letters = ["A", "B", "C", "D"];
const modeConfig = {
  practice: {
    label: "Modo práctica",
    shortLabel: "Práctica libre",
    hasTimer: false,
  },
  timed: {
    label: "Modo examen",
    shortLabel: "Con temporizador",
    hasTimer: true,
  },
};

const ui = {
  homeScreen: document.getElementById("homeScreen"),
  quizScreen: document.getElementById("quizScreen"),
  resultsScreen: document.getElementById("resultsScreen"),
  timerBox: document.querySelector(".timer"),
  timerLabel: document.getElementById("timerLabel"),
  examTypeLabel: document.getElementById("examTypeLabel"),
  examTitle: document.getElementById("examTitle"),
  timerValue: document.getElementById("timerValue"),
  progressBar: document.getElementById("progressBar"),
  questionCounter: document.getElementById("questionCounter"),
  flagState: document.getElementById("flagState"),
  questionText: document.getElementById("questionText"),
  questionHelp: document.getElementById("questionHelp"),
  optionsList: document.getElementById("optionsList"),
  answeredCount: document.getElementById("answeredCount"),
  unansweredCount: document.getElementById("unansweredCount"),
  flaggedCount: document.getElementById("flaggedCount"),
  examSummary: document.getElementById("examSummary"),
  backBtn: document.getElementById("backBtn"),
  flagBtn: document.getElementById("flagBtn"),
  nextBtn: document.getElementById("nextBtn"),
  finishBtn: document.getElementById("finishBtn"),
  homeBtn: document.getElementById("homeBtn"),
  restartBtn: document.getElementById("restartBtn"),
  menuBtn: document.getElementById("menuBtn"),
  resultTitle: document.getElementById("resultTitle"),
  resultSummary: document.getElementById("resultSummary"),
  resultCorrect: document.getElementById("resultCorrect"),
  resultWrong: document.getElementById("resultWrong"),
  resultBlank: document.getElementById("resultBlank"),
  resultScore: document.getElementById("resultScore"),
  reviewList: document.getElementById("reviewList"),
  themePicker: document.getElementById("themePicker"),
  modeButtons: Array.from(document.querySelectorAll("[data-mode]")),
};

const state = {
  activeExam: null,
  activeMode: "practice",
  questions: [],
  answers: [],
  flagged: new Set(),
  currentIndex: 0,
  remainingSeconds: 0,
  hasTimer: false,
  timerId: null,
  startedAt: null,
  finishedAt: null,
  finished: false,
};

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const seconds = String(safeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function showScreen(screenName) {
  const screens = [ui.homeScreen, ui.quizScreen, ui.resultsScreen];
  screens.forEach((screen) => {
    const active = screen.id === screenName;
    screen.classList.toggle("active", active);
    screen.setAttribute("aria-hidden", active ? "false" : "true");
  });
}

function clearTimer() {
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function setActiveMode(modeKey) {
  if (!modeConfig[modeKey]) return;
  state.activeMode = modeKey;
  ui.modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === modeKey);
  });
}

function applyTimerMode() {
  const config = modeConfig[state.activeMode] || modeConfig.practice;
  ui.timerBox.classList.toggle("is-free", !config.hasTimer);
  ui.timerLabel.textContent = config.hasTimer ? "Tiempo restante" : "Modo";
  ui.timerValue.textContent = config.hasTimer ? formatTime(state.remainingSeconds) : config.shortLabel;
}

function renderThemePicker() {
  if (!ui.themePicker) return;

  const themeExams = Object.values(examCatalog)
    .filter((exam) => /^theme-\d+$/.test(exam.key))
    .sort((first, second) => Number(first.key.split("-")[1]) - Number(second.key.split("-")[1]));

  ui.themePicker.innerHTML = themeExams
    .map(
      (exam) => `
        <button class="exam-card exam-card--theme" data-exam="${exam.key}" type="button">
          <span class="exam-card__kicker">${exam.typeLabel}</span>
          <strong>${exam.subtitle}</strong>
          <span>${exam.title}</span>
        </button>
      `,
    )
    .join("");
}

function buildEmptyState(exam) {
  ui.examTypeLabel.textContent = exam.typeLabel;
  ui.examTitle.textContent = exam.title;
  ui.questionCounter.textContent = "Sin preguntas cargadas";
  ui.flagState.textContent = "Pendiente";
  ui.questionText.textContent = "No hay preguntas cargadas para este examen.";
  ui.questionHelp.textContent = "Cuando el cuestionario tenga contenido, apareceran aqui las preguntas y sus respuestas.";
  ui.optionsList.innerHTML = `
    <div class="empty-state">
      No hay contenido cargado para este examen.
    </div>
  `;
  ui.progressBar.style.width = "0%";
  state.remainingSeconds = exam.minutes * 60;
  applyTimerMode();
  ui.answeredCount.textContent = "0";
  ui.unansweredCount.textContent = "0";
  ui.flaggedCount.textContent = "0";
  ui.examSummary.textContent = "Cuando empieces a responder, aqui veras tu avance y tus respuestas.";
  ui.backBtn.disabled = true;
  ui.nextBtn.disabled = true;
  ui.flagBtn.disabled = true;
}

function startExam(examKey, modeKey = state.activeMode) {
  const exam = examCatalog[examKey];
  if (!exam) return;

  setActiveMode(modeKey);
  const config = modeConfig[state.activeMode] || modeConfig.practice;

  state.activeExam = exam;
  state.questions = Array.isArray(exam.questions) ? exam.questions.slice() : [];
  state.answers = new Array(state.questions.length).fill(null);
  state.flagged = new Set();
  state.currentIndex = 0;
  state.remainingSeconds = exam.minutes * 60;
  state.hasTimer = config.hasTimer;
  state.finished = false;
  state.startedAt = Date.now();
  state.finishedAt = null;

  showScreen("quizScreen");

  ui.examTypeLabel.textContent = exam.typeLabel;
  ui.examTitle.textContent = exam.title;
  ui.examSummary.textContent = `Examen ${exam.subtitle.toLowerCase()} en ${config.label.toLowerCase()}.`;
  applyTimerMode();

  clearTimer();

  if (!state.questions.length) {
    buildEmptyState(exam);
    return;
  }

  renderQuestion();
  updateCounters();
  updateTimer();

  if (state.hasTimer) {
    state.timerId = window.setInterval(() => {
      state.remainingSeconds -= 1;
      updateTimer();

      if (state.remainingSeconds <= 0) {
        submitExam("Tiempo agotado");
      }
    }, 1000);
  }
}

function renderQuestion() {
  const currentQuestion = state.questions[state.currentIndex];
  if (!currentQuestion) return;

  const selectedIndex = state.answers[state.currentIndex];
  const isFlagged = state.flagged.has(state.currentIndex);

  ui.questionCounter.textContent = `Pregunta ${state.currentIndex + 1} de ${state.questions.length}`;
  ui.flagState.textContent = isFlagged ? "Marcada para revisar" : "Sin marcar";
  ui.questionText.textContent = currentQuestion.prompt;
  ui.questionHelp.textContent = currentQuestion.help || "";
  ui.progressBar.style.width = `${((state.currentIndex + 1) / state.questions.length) * 100}%`;
  ui.flagBtn.textContent = isFlagged ? "Quitar marca" : "Marcar pregunta";
  ui.flagBtn.disabled = false;
  ui.backBtn.disabled = state.currentIndex === 0;
  ui.nextBtn.disabled = state.currentIndex === state.questions.length - 1;

  ui.optionsList.innerHTML = currentQuestion.options
    .map((option, optionIndex) => {
      const selectedClass = selectedIndex === optionIndex ? " is-selected" : "";
      return `
        <button class="option${selectedClass}" data-option="${optionIndex}" type="button">
          <span class="option__letter">${letters[optionIndex]}</span>
          <span class="option__text">${option}</span>
        </button>
      `;
    })
    .join("");

  ui.optionsList.querySelectorAll(".option").forEach((optionButton) => {
    optionButton.addEventListener("click", () => {
      const optionIndex = Number(optionButton.dataset.option);
      state.answers[state.currentIndex] = optionIndex;
      renderQuestion();
      updateCounters();
    });
  });

  updateCounters();
}

function updateTimer() {
  if (!state.hasTimer) {
    applyTimerMode();
    return;
  }

  ui.timerLabel.textContent = "Tiempo restante";
  ui.timerValue.textContent = formatTime(state.remainingSeconds);
}

function updateCounters() {
  const answeredCount = state.answers.filter((answer) => answer !== null).length;
  const unansweredCount = state.questions.length - answeredCount;
  const flaggedCount = state.flagged.size;

  ui.answeredCount.textContent = String(answeredCount);
  ui.unansweredCount.textContent = String(unansweredCount);
  ui.flaggedCount.textContent = String(flaggedCount);

  if (state.questions.length > 0) {
    const percentage = Math.round((answeredCount / state.questions.length) * 100);
    ui.examSummary.textContent = `Has respondido ${answeredCount} de ${state.questions.length} preguntas (${percentage}%).`;
  }
}

function goToPrevious() {
  if (!state.questions.length) return;
  if (state.currentIndex === 0) return;
  state.currentIndex -= 1;
  renderQuestion();
}

function goToNext() {
  if (!state.questions.length) return;
  if (state.currentIndex >= state.questions.length - 1) return;
  state.currentIndex += 1;
  renderQuestion();
}

function toggleFlag() {
  if (!state.questions.length) return;
  if (state.flagged.has(state.currentIndex)) {
    state.flagged.delete(state.currentIndex);
  } else {
    state.flagged.add(state.currentIndex);
  }

  renderQuestion();
}

function submitExam(reason) {
  if (!state.activeExam || state.finished) return;

  state.finished = true;
  state.finishedAt = Date.now();
  clearTimer();

  const report = state.questions.map((question, index) => {
    const selectedIndex = state.answers[index];
    const isBlank = selectedIndex === null || selectedIndex === undefined;
    const isCorrect = !isBlank && selectedIndex === question.correctIndex;
    const isFlagged = state.flagged.has(index);

    return {
      question,
      selectedIndex,
      isBlank,
      isCorrect,
      isFlagged,
    };
  });

  const correctCount = report.filter((entry) => entry.isCorrect).length;
  const blankCount = report.filter((entry) => entry.isBlank).length;
  const wrongCount = report.length - correctCount - blankCount;
  const total = Math.max(1, report.length);
  const score = Math.round((correctCount / total) * 100);
  const durationSeconds = Math.max(0, Math.floor((state.finishedAt - state.startedAt) / 1000));
  const modeLabel = modeConfig[state.activeMode]?.label || "Modo práctica";

  ui.resultTitle.textContent =
    reason === "Tiempo agotado"
      ? "Tiempo agotado"
      : state.hasTimer
        ? "Examen entregado"
        : "Práctica finalizada";
  ui.resultSummary.textContent = `Resultado de ${state.activeExam.title.toLowerCase()} en ${modeLabel.toLowerCase()} tras ${formatTime(durationSeconds)} de trabajo.`;
  ui.resultCorrect.textContent = String(correctCount);
  ui.resultWrong.textContent = String(wrongCount);
  ui.resultBlank.textContent = String(blankCount);
  ui.resultScore.textContent = `${score}%`;
  ui.reviewList.innerHTML = report.length
    ? report
        .map((entry, index) => {
          const selectedLabel =
            entry.selectedIndex === null || entry.selectedIndex === undefined
              ? "Sin respuesta"
              : `${letters[entry.selectedIndex]}. ${entry.question.options[entry.selectedIndex]}`;
          const correctLabel = `${letters[entry.question.correctIndex]}. ${entry.question.options[entry.question.correctIndex]}`;
          const itemClass = entry.isCorrect
            ? "review-item review-item--good"
            : entry.isBlank
              ? "review-item review-item--blank"
              : "review-item review-item--bad";
          const tagClass = entry.isCorrect ? "tag tag--good" : entry.isBlank ? "tag tag--warn" : "tag tag--bad";
          const tagText = entry.isCorrect ? "Correcta" : entry.isBlank ? "Sin responder" : "Incorrecta";
          const flaggedTag = entry.isFlagged ? '<span class="tag tag--flagged">Marcada</span>' : "";

          return `
            <article class="${itemClass}">
              <div class="review-item__top">
                <strong>Pregunta ${index + 1}</strong>
                <div class="review-item__tags">
                  ${flaggedTag}
                  <span class="${tagClass}">${tagText}</span>
                </div>
              </div>
              <p>${entry.question.prompt}</p>
              <ul>
                <li><strong>Tu respuesta:</strong> ${selectedLabel}</li>
                <li><strong>Respuesta correcta:</strong> ${correctLabel}</li>
              </ul>
            </article>
          `;
        })
        .join("")
    : `<div class="empty-state">No hay preguntas cargadas todavia. Cuando me pases los PDFs, aqui saldra la correccion completa.</div>`;

  showScreen("resultsScreen");
}

function resetAndStartSameExam() {
  if (!state.activeExam) return;
  startExam(state.activeExam.key, state.activeMode);
}

function goHome() {
  clearTimer();
  state.activeExam = null;
  state.questions = [];
  state.answers = [];
  state.flagged = new Set();
  state.currentIndex = 0;
  state.remainingSeconds = 0;
  state.startedAt = null;
  state.finishedAt = null;
  state.finished = false;
  showScreen("homeScreen");
}

function handleExamClick(event) {
  const examButton = event.target.closest("[data-exam]");
  if (!examButton) return;

  const examKey = examButton.dataset.exam;
  if (!examCatalog[examKey]) return;

  startExam(examKey, state.activeMode);
}

document.addEventListener("click", handleExamClick);

ui.modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setActiveMode(button.dataset.mode);
    if (state.activeExam) {
      applyTimerMode();
      ui.examSummary.textContent = `Has cambiado a ${modeConfig[state.activeMode].label.toLowerCase()}.`;
    }
  });
});

ui.backBtn.addEventListener("click", goToPrevious);
ui.nextBtn.addEventListener("click", goToNext);
ui.flagBtn.addEventListener("click", toggleFlag);
ui.finishBtn.addEventListener("click", () => submitExam("Entregado por el usuario"));
ui.homeBtn.addEventListener("click", goHome);
ui.restartBtn.addEventListener("click", resetAndStartSameExam);
ui.menuBtn.addEventListener("click", goHome);

setActiveMode("practice");
renderThemePicker();
showScreen("homeScreen");
