# STREAKER – Low Effort Health Streaks

Eine kleine Web-App (PWA) für eine bewusst leichte tägliche Routine: Aufwärmen auf dem Indoor-Bike, ein paar Kraftübungen, sanftes Stretching. Die App zählt die Tage, an denen alles erledigt ist, und zeigt sie in einem Kalender.

**Offline, kein Tracking, keine Cookies, kein Server, keine externen Requests.** Alle Daten bleiben in `localStorage` auf deinem Gerät. Es gibt keine Push-Benachrichtigungen, keine Ranglisten und keine Texte, die dir ein schlechtes Gewissen machen.

> [!IMPORTANT]
> **Keine medizinische Beratung.** Die Standard-Routine wurde für eine Person mit verschraubter Lendenwirbelsäule und Stent-Vorgeschichte zusammengestellt: neutraler Rücken, keine Rotation, kein Rundrücken, kein Hohlkreuz, keine Pressatmung. Ob sie für dich passt, klärst du mit deiner Ärztin, deinem Arzt oder deiner Physiotherapie. Bei Schmerz, Brustenge, Atemnot oder Schwindel sofort aufhören.

## Funktionen

| | |
| --- | --- |
| **Tägliche Routine** | Drei Blöcke: Aufwärmen (Timer), Kraft (Abhaken), Stretching (Timer). Der Tag zählt erst, wenn alle drei erledigt sind. |
| **Mini-Tag** | Kurze Variante für schlechte Tage. Zählt für die Streak und wird im Kalender nur umrandet statt gefüllt. |
| **Timer** | Große Ziffern, aus 2 m lesbar. Automatischer Wechsel zwischen den Übungen, kurzer Ton zwischen den Teilen, Ansage beim Seitenwechsel. Am Ende Ton und Vibration. Der Bildschirm bleibt an, solange der Timer läuft (Screen Wake Lock). |
| **Streak-Joker** | 1 Joker pro Woche (Mo–So). Er überbrückt automatisch einen einzelnen verpassten Tag. Joker-Tage halten die Streak, zählen aber nicht als Trainingstag. |
| **Kalender** | Monatsansicht mit aktueller und längster Streak. Am Desktop drei Monate nebeneinander. |
| **Desktop und Handy** | Für große Bildschirme optimiert: links Streak und Kalender, rechts die Routine, Timer im Vollbild mit Tastatur (Leertaste Pause, → Überspringen, Esc Beenden). Am Handy einspaltig mit großen Buttons. |
| **Einstellungen** | Übungen, Anleitungen, Dauer, Wiederholungen und Hinweise anpassen. Tagesgrenze einstellbar (Standard 04:00, für Nachteulen). |
| **Export/Import** | Alle Daten als JSON sichern und wieder einlesen. |

## Standard-Routine

**1. Aufwärmen:** 5 Min Indoor-Bike, locker.

**2. Kraft** · *Weiteratmen, nicht pressen. Rücken gerade.*
- Kniebeugen, 8 Wdh., nur so tief wie angenehm, Hände am Bike
- Liegestütze am Bike-Lenker oder an der Wand, 8 Wdh.
- Bein nach hinten strecken im Stehen (Po anspannen, kein Hohlkreuz), je Seite 8 Wdh.
- Wadenheben, 12 Wdh.

**3. Stretching, 3 Min** · *Nur leichtes Ziehen, nie Schmerz, nicht wippen.*
- Brust/Schultern: Arm seitlich ans Bike oder an die Wand, Körper leicht wegdrehen ohne Rücken zu verdrehen, je Seite 15 s
- Nacken: Ohr Richtung Schulter, je Seite 15 s
- Hüftbeuger: kleiner Ausfallschritt, Oberkörper aufrecht, Becken leicht nach vorn kippen, je Seite 15 s
- Oberschenkel vorn: Ferse zum Po, am Bike festhalten, je Seite 15 s
- Waden: Ausfallschritt, hintere Ferse am Boden, je Seite 15 s
- Abschluss: aufrecht stehen, Schultern locker, 30 s langes Ausatmen (länger aus als ein)

**Mini-Tag:** 2 Min Rad, Kniebeugen und Liegestütze je 5 Wdh., 1 Min Stretching (Nacken und Abschluss-Atmung).

Vor jeder Timer-Übung gibt es standardmäßig 5 Sekunden Vorlauf zum Umstellen und Seitenwechseln. In den Einstellungen lässt sich das auf 0 setzen.

## Installieren (Android)

1. Die Seite in Chrome öffnen.
2. Menü → **Zum Startbildschirm hinzufügen** bzw. **App installieren**.
3. Danach läuft STREAKER auch ohne Internet.

Neue Versionen werden im Hintergrund geladen. Auf der Startseite erscheint dann ein Knopf zum Aktualisieren, damit nichts mitten in einer Übung neu lädt.

## Datenschutz

- Kein Server, keine Analyse, keine Cookies, keine Fonts oder Skripte von außen. Eine Content-Security-Policy verbietet Verbindungen zu anderen Adressen.
- Die Sprachansage nutzt nur Stimmen, die lokal auf dem Gerät installiert sind. Online-Stimmen würden Text an Dritte senden und werden deshalb übergangen. Ohne lokale deutsche Stimme kommt stattdessen ein Doppelton.
- Daten liegen in `localStorage`. Wer die Browserdaten löscht, löscht auch die Streak. Für ein Backup: Einstellungen → **Als JSON exportieren**.

## Entwicklung

Reines HTML, CSS und JavaScript, kein Build-Schritt:

```
index.html            Gerüst
app.css               Stil (Variablen und Klassen aus ANXIETY.OS)
app.js                Logik: Routine, Timer, Streak, Kalender, Einstellungen
sw.js                 Service Worker für den Offline-Betrieb
manifest.webmanifest  PWA-Manifest
```

Lokal starten: `python3 -m http.server` im Ordner, dann `http://localhost:8000` öffnen. Wer eine Datei ändert, erhöht `VERSION` in `sw.js`, damit installierte Apps das Update bekommen.

Veröffentlicht wird über GitHub Pages (`.github/workflows/pages.yml`). Voraussetzung: Settings → Pages → Source: „GitHub Actions“.

## Lizenz

[MIT](LICENSE)
