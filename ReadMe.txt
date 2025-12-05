# Corsi Block Tapping – aplicație web pentru evaluare cognitivă

Proiectul implementează în format digital testul Corsi Block Tapping, folosit frecvent în neuropsihologie pentru evaluarea memoriei vizuo-spațiale și a funcțiilor executive. Aplicația a fost realizată în cadrul practicii la ICI București și are rolul de a oferi o variantă modernă, accesibilă și ușor de extins a testului clasic.

Am urmărit să reproduc cât mai fidel logica testului standard, dar și să profit de avantajele mediului web: generare automată a secvențelor, înregistrare completă a răspunsurilor și a timpilor de reacție, precum și generarea unor statistici și grafice care ajută la interpretarea rezultatelor.


## Funcționalități
- Afișarea secvențelor în modurile **forward** și **backward**  
- Creșterea automată a dificultății în funcție de răspunsuri  
- Oprire după două greșeli consecutive (criteriu standard în Corsi)  
- Înregistrarea fiecărei probe: secvență, răspuns, corectitudine, timp de reacție  
- Dashboard cu:
  - span forward și backward  
  - acuratețe globală  
  - timp de reacție mediu  
  - tabele + grafice (Chart.js)  
- Export automat în **CSV** pentru analize suplimentare


## De ce este util acest test în format digital

Versiunea web permite un control mai bun asupra condițiilor de prezentare și o colectare mult mai precisă a timpilor de reacție, lucru important mai ales în contextul evaluării pacienților cu tulburări neurocognitive.  
Datele colectate pot fi analizate ulterior pentru a observa pattern-uri precum variabilitatea răspunsurilor, diferențele între modurile forward/backward sau evoluția span-ului în timp.


## Tehnologii folosite
- **Python (Flask)** – backend, generarea secvențelor și API-urile aplicației  
- **HTML, CSS, JavaScript** – interfața și logica interactivă  
- **Chart.js** – generarea graficelor  
- **CSV** – format de export pentru datele testului


## Cum se rulează aplicația

1. Instalați dependențele:
In terminal: 
pip install flask


2. Rulați aplicația:

In terminal:
python app.py


3. Deschideți browserul și accesați:

http://127.0.0.1:5000/


## Structura proiectului


/static
    script.js      – logica interactivă a testului
    style.css      – stilizarea interfeței
/templates
    index.html     – structura paginii
/data
    scores.csv     – fișierul cu rezultatele (generat automat)
app.py             – backend Flask
README.txt



## Datele generate

Fiecare probă este salvată în format CSV și conține:

* numărul probei
* modul (forward/backward)
* lungimea secvenței
* corect/greșit
* timpul de reacție
* secvența prezentată
* răspunsul utilizatorului

Acest format permite prelucrarea ulterioară în Python, Excel, R etc.

## Notă

Proiectul are scop experimental și educațional. Interpretările din aplicație sunt orientative și nu pot fi folosite ca instrument de diagnostic clinic.
