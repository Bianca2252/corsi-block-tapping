Corsi Block Tapping – Web Cognitive Assessment

Acest proiect implementează o versiune web a testului Corsi Block Tapping, utilizat în mod frecvent pentru evaluarea memoriei vizuo-spațiale și a funcțiilor executive. Aplicația este dezvoltată ca prototip pentru activități de cercetare și permite atât testarea individuală, cât și colectarea de date în studii experimentale.

Funcționalități principale
– Prezentarea secvențelor de blocuri în mod forward și backward
– Oprire automată după două erori consecutive
– Calcul automat pentru: span Corsi forward/backward, acuratețe globală, timp mediu de reacție
– Dashboard cu grafice interactive (Chart.js)
– Salvarea rezultatelor în data/scores.csv
– Generarea unei interpretări euristice bazate pe patternuri clinice raportate în literatură

Structura proiectului
/static – script.js și style.css
/templates – index.html
/data – scores.csv (generat automat)
app.py – backend Flask
README.txt

Instalare și rulare

1. Instalați dependințele:
   pip install -r requirements.txt

2. Rulați aplicația:
   python app.py

3. Deschideți în browser:
   [http://127.0.0.1:5000/](http://127.0.0.1:5000/)

Requirements
Flask==3.0.0
itsdangerous==2.1.2
Jinja2==3.1.2
Werkzeug==3.0.1

Tehnologii utilizate
– Python + Flask (backend)
– HTML / CSS / JavaScript (frontend)
– Chart.js pentru grafice
– CSV storage pentru rezultatele brute

Mențiuni
Acest prototip este realizat pentru activități de practică și cercetare în cadrul unui institut. Interpretările generate sunt orientative și nu substituie o evaluare clinică realizată de un specialist.
