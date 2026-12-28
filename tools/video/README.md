# Vorschauvideos neu erzeugen (nicht Teil der App)

Im Repo-Ordner `python3 -m http.server 8765` starten, dann hier:

    node capture.js phone de && python3 render.py phone de
    node capture.js phone en && python3 render.py phone en
    node capture.js ipad de && python3 render.py ipad de
    node capture.js ipad en && python3 render.py ipad en

Die fertigen Videos liegen in `out/` (nicht im Repo, je rund 37 MB).
`node capture.js phone de fall,wdh` nimmt nur einzelne Szenen neu auf, `titel` nur die Überschriften.
Überschriften stehen oben in `capture.js`, die Reihenfolge der Szenen in `render.py`.

Braucht Node mit Playwright, Python mit NumPy und ffmpeg. Der Ton nutzt nur `tools/klang` (CC0).
