import os
import csv
import random
import statistics
from datetime import datetime

from flask import Flask, render_template, request, jsonify, send_file

# Aplicație Flask pentru implementarea testului Corsi Block Tapping în variantă web.
# Backend-ul se ocupă de generarea secvențelor, salvarea datelor brute (CSV)
# și calculul indicatorilor statistici + interpretare orientativă.

app = Flask(__name__)

# Folderul unde salvăm toate rezultatele sesiunii curente
DATA_DIR = "data"
CSV_PATH = os.path.join(DATA_DIR, "scores.csv")

os.makedirs(DATA_DIR, exist_ok=True)  # ne asigurăm că folderul există

# TRIALS ține în memorie toate probele din sesiunea curentă (server-side)
TRIALS = []
TRIAL_COUNTER = 0  # contor simplu de probe, folosit ca id intern


# Salvare probă în CSV (log de date brute pentru analiză ulterioară):
def save_trial_to_csv(trial):
    """
    Salvează o probă în fișierul CSV.
    Structura fișierului permite analiză ulterioară în Python / R / Excel.
    """
    file_exists = os.path.isfile(CSV_PATH)
    with open(CSV_PATH, mode="a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        # dacă fișierul nu există, scriem header-ul o singură dată
        if not file_exists:
            writer.writerow([
                "trial",
                "mode",
                "sequence_length",
                "is_correct",
                "response_time_ms",
                "timestamp",
                "sequence_shown",
                "user_sequence",
            ])
        # valorile sunt serializate simplu, iar secvențele sunt unite cu "-"
        writer.writerow([
            trial["trial"],
            trial["mode"],
            trial["sequence_length"],
            trial["is_correct"],
            trial["response_time_ms"],
            trial["timestamp"],
            "-".join(map(str, trial["sequence_shown"])),
            "-".join(map(str, trial["user_sequence"])),
        ])


# Calcul statistici + interpretare clinică orientativă:
def calculate_stats():
    """
    Calculează indicatorii principali pentru Corsi:
    - număr total de probe
    - acuratețe globală
    - timp de reacție mediu
    - span Corsi forward / backward
    - statistici pe lungime de secvență
    - interpretare textuală, inclusiv pattern-uri clinice orientative
    """
    if not TRIALS:
        return {
            "total_trials": 0,
            "overall_accuracy": 0.0,
            "mean_rt": 0,
            "max_span_forward": 0,
            "max_span_backward": 0,
            "attempts_per_length": [],
            "interpretation": "Nu există date pentru această sesiune."
        }

    total_trials = len(TRIALS)
    correct_trials = sum(t["is_correct"] for t in TRIALS)
    overall_accuracy = round((correct_trials / total_trials) * 100, 1)

    mean_rt = round(sum(t["response_time_ms"] for t in TRIALS) / total_trials)

    # separăm statisticile pentru forward și backward pentru comparații
    forward_trials = [t for t in TRIALS if t["mode"] == "forward"]
    backward_trials = [t for t in TRIALS if t["mode"] == "backward"]

    def mode_stats(trials):
        """
        Returnează acuratețe și timp de reacție mediu pentru un subset de probe (forward sau backward).
        """
        if not trials:
            return {"acc": 0.0, "rt_mean": 0}
        acc = round(sum(t["is_correct"] for t in trials) / len(trials) * 100, 1)
        rt = round(sum(t["response_time_ms"] for t in trials) / len(trials))
        return {"acc": acc, "rt_mean": rt}

    f_stats = mode_stats(forward_trials)
    b_stats = mode_stats(backward_trials)

    # Span forward/backward + agregare pentru tabel/grafice
    max_span_forward = 0
    max_span_backward = 0
    attempts_per_len = {}

    for t in TRIALS:
        length = t["sequence_length"]
        mode = t["mode"]
        key = (length, mode)

        if key not in attempts_per_len:
            attempts_per_len[key] = {"total": 0, "correct": 0, "rt_list": []}

        attempts_per_len[key]["total"] += 1
        if t["is_correct"]:
            attempts_per_len[key]["correct"] += 1
            # actualizăm span-ul maxim atins pentru fiecare mod
            if mode == "forward" and length > max_span_forward:
                max_span_forward = length
            if mode == "backward" and length > max_span_backward:
                max_span_backward = length

        attempts_per_len[key]["rt_list"].append(t["response_time_ms"])

    # transformăm tentativa agregată într-o listă de rânduri mai ușor de folosit în front-end
    rows = []
    for (length, mode), data in sorted(attempts_per_len.items(), key=lambda x: (x[0][0], x[0][1])):
        total = data["total"]
        correct = data["correct"]
        acc = round((correct / total) * 100, 1)
        avg_rt = round(sum(data["rt_list"]) / len(data["rt_list"]))
        rows.append({
            "length": length,
            "mode": mode,
            "total": total,
            "correct": correct,
            "accuracy": acc,
            "avg_rt": avg_rt,
        })

    # Interpretare clinică avansată – pe baza span-ului și a pattern-urilor din date:
    interp = []

    # interpretarea span-ului forward – memorie vizuo-spațială de bază
    if max_span_forward >= 7:
        interp.append("Span Corsi forward peste medie (memorie vizuo-spațială superioară).")
    elif max_span_forward >= 5:
        interp.append("Span Corsi forward în zona medie pentru populația adultă.")
    elif max_span_forward > 0:
        interp.append("Span Corsi forward sub medie (posibile dificultăți vizuo-spațiale).")

    # interpretarea span-ului backward – control executiv / memorie de lucru
    if max_span_backward >= 6:
        interp.append("Span Corsi backward ridicat (control executiv solid).")
    elif max_span_backward >= 4:
        interp.append("Span Corsi backward în zona medie.")
    elif max_span_backward > 0:
        interp.append("Span Corsi backward redus (posibile dificultăți executive).")

    # ne uităm la variabilitatea răspunsurilor (0/1) ca indicator de stabilitate a performanței
    perf_seq = [t["is_correct"] for t in TRIALS]
    perf_std = statistics.pstdev(perf_seq) if len(perf_seq) > 1 else 0

    # variabilitatea timpilor de reacție poate sugera inconsistență sau oboseală
    rt_values = [t["response_time_ms"] for t in TRIALS]
    rt_std = statistics.pstdev(rt_values) if len(rt_values) > 1 else 0

    flags = []

    # Pattern: performanță global scăzută – posibil risc neurodegenerativ sau afectare cognitivă generalizată
    if max_span_forward <= 4 and max_span_backward <= 3 and overall_accuracy < 60 and mean_rt > 2000:
        flags.append(
            "Performanță global scăzută (span forward ≤4, backward ≤3, acuratețe <60%, RT >2000 ms), "
            "pattern compatibil cu afectare cognitivă generalizată sau procese neurodegenerative."
        )

    # Pattern: afectare executivă – forward bun, backward marcat mai slab
    if max_span_forward >= 5 and max_span_backward <= 3 and (f_stats["acc"] - b_stats["acc"] >= 20):
        flags.append(
            f"Diferență mare între forward și backward (span {max_span_forward} vs {max_span_backward}), "
            "profil sugestiv pentru afectare executivă (lob frontal)."
        )

    # Pattern: ADHD-like – variabilitate ridicată a performanței
    if perf_std >= 0.4:
        flags.append(
            f"Variabilitate ridicată a performanței (STD ≈ {round(perf_std,2)}), "
            "pattern frecvent în ADHD sau dificultăți de atenție susținută."
        )

    # Pattern: impulsivitate – timpi foarte rapizi cu acuratețe slabă
    if mean_rt < 900 and overall_accuracy < 60:
        flags.append(
            "Răspunsuri rapide dar inexacte — profil impulsiv, asociat cu ADHD-HI sau autocontrol scăzut."
        )

    # Pattern: strategie compensatorie sau anxietate – timpi mari dar acuratețe bună
    if mean_rt > 2000 and overall_accuracy >= 70:
        flags.append(
            "RT foarte crescut >2000 ms, dar acuratețe bună — strategie compensatorie sau anxietate."
        )

    # dacă nu se activează niciun pattern specific, considerăm profilul nesemnificativ afectat
    if not flags:
        flags.append(
            "Nu se conturează un pattern clinic specific. Profilul pare în limite normale sau nesemnificativ afectat."
        )

    # avertisment clar că interpretarea este doar orientativă
    flags.append("Interpretarea este orientativă și nu reprezintă un diagnostic medical.")

    interpretation = " ".join(interp + flags)

    return {
        "total_trials": total_trials,
        "overall_accuracy": overall_accuracy,
        "mean_rt": mean_rt,
        "max_span_forward": max_span_forward,
        "max_span_backward": max_span_backward,
        "attempts_per_length": rows,
        "interpretation": interpretation,
    }


# Rute Flask – interfața dintre front-end și logica de testare:
@app.route("/")
def index():
    """
    Încărcarea paginii principale (UI-ul testului).
    """
    return render_template("index.html")


@app.route("/api/generate_sequence", methods=["POST"])
def generate_sequence():
    """
    Generează o secvență nouă random de lungime dată.
    Se folosește o permutare din cei 9 stimuli (blocurile din grilă).
    """
    global TRIAL_COUNTER
    data = request.get_json()
    length = int(data.get("sequence_length", 3))

    indices = list(range(9))
    random.shuffle(indices)
    seq = indices[:length]

    TRIAL_COUNTER += 1

    return jsonify({
        "sequence": seq,
        "trial_number": TRIAL_COUNTER
    })


@app.route("/api/submit_trial", methods=["POST"])
def submit_trial():
    """
    Primește o probă de la front-end:
    - secvența prezentată
    - răspunsul utilizatorului
    - timpul de reacție
    - corect / greșit
    și salvează totul în memorie + CSV.
    """
    data = request.get_json()
    mode = data.get("mode", "forward")

    trial = {
        "trial": int(data["trial"]),
        "mode": mode,
        "sequence_length": int(data["sequence_length"]),
        "is_correct": 1 if data["is_correct"] else 0,
        "response_time_ms": int(data["response_time_ms"]),
        "timestamp": datetime.now().isoformat(),
        "sequence_shown": data["sequence_shown"],
        "user_sequence": data["user_sequence"],
    }

    TRIALS.append(trial)
    save_trial_to_csv(trial)

    return jsonify({"status": "ok"})


@app.route("/api/results", methods=["GET"])
def api_results():
    """
    Returnează către front-end:
    - statistici agregate
    - lista de probe brute (TRIALS), pentru grafice și analiză detaliată.
    """
    stats = calculate_stats()
    return jsonify({
        "stats": stats,
        "trials": TRIALS,
        "csv_path": CSV_PATH.replace("\\", "/")
    })


# Descărcarea fișierului CSV cu toate rezultatele:
@app.route("/download_csv")
def download_csv():
    """
    Permite descărcarea fișierului scores.csv din folderul data/.
    Util pentru analiză offline (Excel, SPSS, Python etc.).
    """
    if not os.path.isfile(CSV_PATH):
        return "CSV file not found.", 404
    return send_file(CSV_PATH, as_attachment=True)


# Pornirea aplicației Flask în modul debug (dezvoltare):
if __name__ == "__main__":
    app.run(debug=True)
