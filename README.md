<p align="center">
  <img src="docs/banner.svg" alt="STREAKER – Kleine Schritte, jeden Tag" width="100%">
</p>

<p align="center">
  <a href="https://zen-zer0-null.github.io/streaker-healthapp/"><img src="https://img.shields.io/badge/Zur_App-öffnen-cba6f7?style=for-the-badge&labelColor=1e1e2e" alt="Zur App"></a>
</p>

<p align="center">
  <a href="https://github.com/ZEN-ZER0-NULL/streaker-healthapp/actions/workflows/pages.yml"><img src="https://github.com/ZEN-ZER0-NULL/streaker-healthapp/actions/workflows/pages.yml/badge.svg" alt="Veröffentlichung"></a>
  <img src="https://img.shields.io/badge/kostenlos-ohne_Anmeldung-cba6f7?labelColor=1e1e2e" alt="Kostenlos, ohne Anmeldung">
  <img src="https://img.shields.io/badge/funktioniert-offline-cba6f7?labelColor=1e1e2e" alt="Funktioniert offline">
  <img src="https://img.shields.io/badge/Tracking-keins-cba6f7?labelColor=1e1e2e" alt="Kein Tracking">
  <img src="https://img.shields.io/badge/Code-MIT-6c7086?labelColor=1e1e2e" alt="Code: MIT">
</p>

<p align="center">
  <em>Diese App wurde gebaut, damit Bewegung auch an schlechten Tagen machbar bleibt:<br>eine leichte Routine, ein ruhiger Timer und ein Kalender, der zählt, ohne zu drängen.</em>
</p>

---

**STREAKER** – Low Effort Health Streaks.

Eine kleine Web-App (PWA) für eine bewusst leichte tägliche Routine: Aufwärmen auf dem Indoor-Bike, ein paar Kraftübungen, sanftes Stretching. Die App zählt die Tage, an denen alles erledigt ist, und zeigt sie in einem Kalender.

**Offline, kein Tracking, keine Cookies, kein Server, keine externen Requests.** Alle Daten bleiben in `localStorage` auf deinem Gerät. Es gibt keine Push-Benachrichtigungen, keine Ranglisten und keine Texte, die dir ein schlechtes Gewissen machen.

> [!IMPORTANT]
> **Keine medizinische Beratung.** Die Standard-Routine wurde für eine Person mit verschraubter Lendenwirbelsäule und Stent-Vorgeschichte zusammengestellt: neutraler Rücken, keine Rotation, kein Rundrücken, kein Hohlkreuz, keine Pressatmung. Ob sie für dich passt, klärst du mit deiner Ärztin, deinem Arzt oder deiner Physiotherapie. Bei Schmerz, Brustenge, Atemnot oder Schwindel sofort aufhören.

## Funktionen

| | |
| --- | --- |
| **Ein Knopf** | Die Startseite zeigt nur die aktuelle Streak, den Stand von heute (z. B. 0/2) und einen Start-Knopf. Mini-Durchgang für schlechte Tage per unauffälligem Link. Der Durchgang läuft Aufwärmen, Kraft und Stretching am Stück mit Timer, Pause jederzeit. Nach einem Abbruch geht es mit dem ersten offenen Block weiter. |
| **2 Durchgänge pro Tag** | Standard sind zwei Durchgänge, frei über den Tag verteilt (einstellbar 1–3). Mit allen Durchgängen ist der Tag voll erledigt. Klappt nur einer, wird der Tag im Kalender halb markiert, zählt aber nicht für die Streak. Eine Lücke kann der Wochen-Joker füllen. In den Einstellungen lässt sich umstellen, dass ein Durchgang als Mini-Tag zählt. |
| **Mini** | Kurze Variante für schlechte Tage, pro Durchgang wählbar. Ist ein Durchgang mini, zählt der Tag als Mini-Tag und wird im Kalender nur umrandet statt gefüllt. |
| **Kraft geführt** | Jede Wiederholung läuft in wenigen Aufrufen mit Timer und großem Kommando-Wort, z. B. Wadenheben „Hoch und halten 3“ · „Runter 2“, Kniebeugen „Runter und halten 3“ · „Hoch 2“. Dazu passende Atmung: beim Anstrengen ausatmen, beim Zurückgehen einatmen, nie Luft anhalten. Einseitige Übungen erst links, dann Seitenwechsel, dann rechts. Ablauf pro Übung in den Einstellungen änderbar (z. B. `Hoch und halten 3 ausatmen · Runter 2 einatmen`), alternativ eigenes Tempo mit „Fertig“-Knopf. |
| **Atmung geführt** | Beim Dehnen ruhiger Rhythmus 4 s ein · 6 s aus, beim Abschluss mit Atem-Kreis. Ansage per Stimme (nur Gerätestimmen) oder ohne Stimme mit Atem-Ton: aufsteigend = einatmen, absteigend = ausatmen. |
| **Übungsbilder** | Zu jeder Standard-Übung eine selbst gezeichnete Strichfigur, die sich im Takt bewegt: Kniebeugen und Liegestütze am Bike, Dehnungen gleiten langsam in die Position und bleiben dort. Gestrichelte Linie am Rücken zeigt: Rücken gerade. Zweite Seite wird gespiegelt. Reines SVG im Code, nichts wird nachgeladen. |
| **Timer** | Große Ziffern, aus 2 m lesbar. Automatischer Wechsel zwischen den Übungen, kurzer Ton zwischen den Teilen, Ansage beim Seitenwechsel. Am Ende Ton und Vibration. Der Bildschirm bleibt an, solange der Timer läuft (Screen Wake Lock). |
| **Streak-Joker** | 1 Joker pro Woche (Mo–So). Er überbrückt automatisch einen einzelnen verpassten Tag. Joker-Tage halten die Streak, zählen aber nicht als Trainingstag. |
| **Kalender** | Monatsansicht mit aktueller und längster Streak. Am Desktop drei Monate nebeneinander. |
| **Desktop und Handy** | Für große Bildschirme optimiert: Startseite mit großer Streak-Zahl und Start-Knopf, Kalender in drei Monaten, Timer im Vollbild mit Tastatur (Leertaste Pause, → Überspringen, Esc Beenden). Am Handy einspaltig mit großen Buttons. |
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
- Abschluss: aufrecht stehen, Schultern locker, 30 s langes Ausatmen (länger aus als ein). Geführt mit Atem-Kreis: Einatmen 4 s · Ausatmen 6 s, ohne Luftanhalten (einstellbar)

**Mini-Tag:** 2 Min Rad, Kniebeugen und Liegestütze je 5 Wdh., 1 Min Stretching (Nacken und Abschluss-Atmung).

Zwischen Rad, Kraft und Stretching gibt es 30 Sekunden Pause zum Wechseln, vor jeder Übung 5 Sekunden Vorlauf zum Umstellen und Seitenwechseln. Beides ist in den Einstellungen änderbar.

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
