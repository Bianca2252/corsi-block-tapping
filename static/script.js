// Test Corsi Block Tapping – logica front-end
// Aici se controlează partea de prezentare a secvențelor, răspunsurile utilizatorului și interacțiunea cu backend-ul.

const NUM_BLOCKS = 9;              // 3x3 blocuri, cum e structura clasică pentru Corsi
const DEFAULT_START_LENGTH = 3;    // lungimea minimă a secvenței, recomandată în versiunile standardizate
const DEFAULT_SPEED = 1000;        // durata (ms) cât un bloc stă aprins în faza de prezentare

// stare generală a jocului
let blocks = [];                   // referințe către div-urile vizuale pentru fiecare bloc
let currentSequence = [];          // secvența curentă generată de backend (indexuri de blocuri)
let userSequence = [];             // ce a selectat utilizatorul în proba curentă
let currentLength = DEFAULT_START_LENGTH;  // lungimea curentă a secvenței (crește progresiv)

// contorizare probe
let displayedTrial = 0;     // numărul de probă afișat în UI (crește doar la răspuns corect, ca în testele clinice)
let apiTrialNumber = 0;     // număr de probă intern, trimis la backend pentru salvare

// stări logice ale sesiunii
let isSessionActive = false;
let isShowingSequence = false;
let awaitingInput = false;

let consecutiveErrors = 0;  // câte greșeli consecutive au fost la aceeași lungime
let trialsCount = 0;        // număr total de răspunsuri date (inclusiv repetări)
let currentMode = "forward"; // mod curent: forward sau backward (se trimite la backend)
let responseStartTime = null; // momentul în care utilizatorul începe răspunsul (pt RT)

// referințe spre elementele din UI
const gridEl = document.getElementById("grid");
const startBtn = document.getElementById("start-btn");
const endBtn = document.getElementById("end-btn");
const resultsBtn = document.getElementById("results-btn");
const downloadBtn = document.getElementById("download-btn");

const trialLabel = document.getElementById("trial-label");
const lengthLabel = document.getElementById("length-label");
const countLabel = document.getElementById("count-label");
const feedbackEl = document.getElementById("feedback");
const modeLabel = document.getElementById("mode-label");

const modeForwardBtn = document.getElementById("mode-forward");
const modeBackwardBtn = document.getElementById("mode-backward");

const spanForwardEl = document.getElementById("span-forward");
const spanBackwardEl = document.getElementById("span-backward");
const accGlobalEl = document.getElementById("accuracy-global");
const rtMeanEl = document.getElementById("rt-mean");
const interpretationEl = document.getElementById("interpretation");
const detailsEl = document.getElementById("details");

const scoreChartCanvas = document.getElementById("scoreChart");
const accuracyChartCanvas = document.getElementById("accuracyChart");

let scoreChart = null;
let accuracyChart = null;

// funcții utilitare:

// pauză simplă pe bază de Promise, ca să putem scrie cod secvențial cu async/await
function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// comparăm două array-uri element cu element, pentru a verifica dacă răspunsul e identic cu secvența-țintă
function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

// reset vizual: scapă de highlight-ul de pe toate blocurile
function clearActive() {
  blocks.forEach(b => b.classList.remove("active"));
}

// activare/dezactivare interacțiune cu blocurile (folositor în faza de prezentare a secvenței)
function setBlocksEnabled(enabled) {
  blocks.forEach(b =>
    enabled ? b.classList.remove("disabled") : b.classList.add("disabled")
  );
}

// inițializare grid:

function createGrid() {
  // construim programatic grila 3x3, fiecare bloc având un id numeric (0–8)
  for (let i = 0; i < NUM_BLOCKS; i++) {
    const div = document.createElement("div");
    div.classList.add("block", "disabled");
    div.dataset.id = i;
    div.textContent = i + 1;  // afișăm numerele 1–9 doar ca reper vizual

    // fiecare bloc trimite clickul către handlerul unic onBlockClick
    div.addEventListener("click", onBlockClick);

    gridEl.appendChild(div);
    blocks.push(div);
  }
}

// prezentarea secvenței (stimuli):

async function showSequence() {
  // blocăm inputul în faza de prezentare a stimulilor
  isShowingSequence = true;
  awaitingInput = false;
  userSequence = [];
  setBlocksEnabled(false);
  clearActive();
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";

  // aprindem blocurile pe rând, cu o durată controlată (simulează testul Corsi clasic)
  for (let idx of currentSequence) {
    const block = blocks[idx];
    block.classList.add("active");
    await sleep(DEFAULT_SPEED);
    block.classList.remove("active");
    await sleep(150); // mică pauză între blocuri pentru delimitare vizuală
  }

  clearActive();
  // după ce s-a terminat prezentarea, utilizatorul poate răspunde
  isShowingSequence = false;
  awaitingInput = true;
  setBlocksEnabled(true);
  responseStartTime = performance.now(); // marcăm momentul de început pentru calculul timpului de reacție
}

// cerere secvență nouă de la backend:

async function requestSequence() {
  if (!isSessionActive) isSessionActive = true;

  clearActive();
  setBlocksEnabled(false);

  // trimitem către backend doar lungimea dorită; backend-ul generează o permutare random din 9 blocuri
  const resp = await fetch("/api/generate_sequence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sequence_length: currentLength })
  });

  const data = await resp.json();
  currentSequence = data.sequence;      // secvența efectivă (lista de indexuri)
  apiTrialNumber = data.trial_number;   // id intern de probă, folosit la salvarea în CSV

  lengthLabel.textContent = currentLength;

  await showSequence();
}

// click pe un bloc (răspuns utilizator):

function onBlockClick(e) {
  // ignorăm clickurile dacă testul nu e activ sau dacă încă se arată secvența
  if (!isSessionActive || isShowingSequence || !awaitingInput) return;

  const id = parseInt(e.currentTarget.dataset.id);
  userSequence.push(id);  // salvăm răspunsul în ordine

  // mic feedback vizual pentru apăsare (nu modifică starea logică a secvenței corecte)
  e.currentTarget.classList.add("active");
  setTimeout(() => e.currentTarget.classList.remove("active"), 120);

  // când numărul de clickuri = lungimea secvenței, e timpul să verificăm răspunsul
  if (userSequence.length === currentSequence.length) {
    awaitingInput = false;
    const rt = performance.now() - responseStartTime;
    handleCompletedResponse(rt);
  }
}

// evaluare răspuns + trecere la următoarea probă:

async function handleCompletedResponse(rtMs) {
  clearActive();
  setBlocksEnabled(false);

  // pentru modul backward, inversăm secvența-țintă local, pentru comparație
  let target = [...currentSequence];
  if (currentMode === "backward") target.reverse();

  const correct = arraysEqual(userSequence, target);
  trialsCount += 1;
  countLabel.textContent = trialsCount;

  // trimitem rezultatul la backend (inclusiv timpi și secvențe) pentru log și analiză
  await submitTrial(correct, rtMs, currentMode);

  // prima probă terminată: activăm butonul de descărcare CSV
  if (trialsCount === 1) downloadBtn.disabled = false;

  if (correct) {
    feedbackEl.textContent = "Răspuns corect ✔";
    feedbackEl.className = "feedback correct";

    // resetăm contorul de erori consecutive și creștem dificultatea
    consecutiveErrors = 0;
    currentLength += 1;

    // doar răspunsurile corecte avansează numărul de probă afișat (cum se procedează în testarea clasică)
    displayedTrial += 1;
    trialLabel.textContent = displayedTrial;

    // mic delay, apoi trecem la următoarea secvență
    setTimeout(() => requestSequence(), 800);
    return;
  }

  // dacă răspunsul e greșit, incrementăm numărul de erori consecutive
  consecutiveErrors += 1;
  feedbackEl.textContent = `Greșit ✘ (${consecutiveErrors}/2)`;
  feedbackEl.className = "feedback wrong";

  // regula de oprire: 2 erori consecutive la aceeași lungime de secvență
  if (consecutiveErrors >= 2) {
    feedbackEl.textContent = "Două erori consecutive ❌ Testul se încheie.";
    isSessionActive = false;
    return;
  }

  // prima greșeală: oferim încă o încercare la aceeași lungime (nu creștem dificultatea încă)
  setTimeout(() => requestSequence(), 800);
}

// trimiterea unei probe către backend:

async function submitTrial(isCorrect, rt, mode) {
  // aici logăm cât mai complet fiecare probă pentru analiza ulterioară
  await fetch("/api/submit_trial", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      trial: apiTrialNumber,                 // id de probă generat pe server
      mode: mode,                            // forward / backward
      sequence_length: currentSequence.length,
      is_correct: isCorrect,
      response_time_ms: Math.round(rt),
      sequence_shown: currentSequence,       // stimulii prezentați
      user_sequence: userSequence            // răspunsul efectiv
    })
  });
}

// cerere statistici agregate de la backend:

async function getResults() {
  const resp = await fetch("/api/results");
  const data = await resp.json();

  const stats = data.stats;
  const trials = data.trials;

  if (stats.total_trials === 0) {
    interpretationEl.textContent = "Nu există date în această sesiune.";
    detailsEl.innerHTML = "";
    return;
  }

  // afișăm indicatorii principali: span forward/backward, acuratețe, RT mediu, interpretare clinică
  spanForwardEl.textContent = stats.max_span_forward;
  spanBackwardEl.textContent = stats.max_span_backward;
  accGlobalEl.textContent = stats.overall_accuracy + " %";
  rtMeanEl.textContent = stats.mean_rt;
  interpretationEl.textContent = stats.interpretation;

  // construim tabelul cu statistici pe lungime de secvență și mod
  let html = `
    <table>
      <thead>
        <tr>
          <th>Lungime</th>
          <th>Mod</th>
          <th>Încercări</th>
          <th>Corecte</th>
          <th>Acuratețe (%)</th>
          <th>RT mediu (ms)</th>
        </tr>
      </thead>
      <tbody>
  `;

  stats.attempts_per_length.forEach(r => {
    html += `
      <tr>
        <td>${r.length}</td>
        <td>${r.mode}</td>
        <td>${r.total}</td>
        <td>${r.correct}</td>
        <td>${r.accuracy}</td>
        <td>${r.avg_rt}</td>
      </tr>`;
  });

  html += "</tbody></table>";
  detailsEl.innerHTML = html;

  buildCharts(trials, stats);
}

// construirea graficelor cu Chart.js:

function buildCharts(trials, stats) {
  // grafic linie – evoluția scorului (lungimea secvenței corecte) de-a lungul probelor
  if (scoreChart) scoreChart.destroy();
  const ctx1 = scoreChartCanvas.getContext("2d");
  scoreChart = new Chart(ctx1, {
    type: "line",
    data: {
      labels: trials.map(t => `#${t.trial}`),
      datasets: [{
        label: "Scor (lungime secvență corectă)",
        data: trials.map(t => (t.is_correct ? t.sequence_length : 0))
      }]
    },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });

  // grafic bară – acuratețe pe lungime de secvență + mod (forward/backward)
  if (accuracyChart) accuracyChart.destroy();
  const ctx2 = accuracyChartCanvas.getContext("2d");
  accuracyChart = new Chart(ctx2, {
    type: "bar",
    data: {
      labels: stats.attempts_per_length.map(r => `${r.length} (${r.mode[0].toUpperCase()})`),
      datasets: [{
        label: "Acuratețe (%)",
        data: stats.attempts_per_length.map(r => r.accuracy)
      }]
    },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 100 } } }
  });
}

// descărcare CSV cu toate probele:

function downloadCSV() {
    // ruta e definită în Flask și trimite fișierul scores.csv din folderul data
    window.location.href = "/download_csv";
}

// schimbare mod forward / backward:

modeForwardBtn.addEventListener("click", () => {
  currentMode = "forward";
  modeLabel.textContent = "Forward";
  modeForwardBtn.classList.add("active");
  modeBackwardBtn.classList.remove("active");
});

modeBackwardBtn.addEventListener("click", () => {
  currentMode = "backward";
  modeLabel.textContent = "Backward";
  modeBackwardBtn.classList.add("active");
  modeForwardBtn.classList.remove("active");
});

// control butoane principale (start, end, rezultate, download):

startBtn.addEventListener("click", () => {
  // la începutul unei sesiuni noi resetăm toți indicatorii
  currentLength = DEFAULT_START_LENGTH;
  consecutiveErrors = 0;
  trialsCount = 0;
  displayedTrial = 0;

  trialLabel.textContent = "-";
  lengthLabel.textContent = currentLength;
  countLabel.textContent = "0";

  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";

  isSessionActive = true;
  endBtn.disabled = false;

  requestSequence();
});

endBtn.addEventListener("click", () => {
  // buton explicit pentru a opri sesiunea înainte de regula celor două erori
  isSessionActive = false;
  awaitingInput = false;
  setBlocksEnabled(false);
  endBtn.disabled = true;
});

resultsBtn.addEventListener("click", getResults);
downloadBtn.addEventListener("click", downloadCSV);

// inițializare la încărcarea paginii:

createGrid();
setBlocksEnabled(false);
clearActive();
