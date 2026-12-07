# Changelog

## 1.3.6
- Feste Reihenfolge der Eingänge in der Home-App: Quickline zuerst, dann Apps alphabetisch, dann die Lieblingssender in der konfigurierten Reihenfolge.

## 1.3.5
- README: Hinweis, dass es ein inoffizielles Community-Projekt ist.
- Automatische Veröffentlichung überspringt Versionen, die schon auf npm liegen.

## 1.3.4
- Erste Version über die automatische Veröffentlichung (npm Trusted Publishing).
- README: Installation über die Homebridge-Plugin-Suche.
- Anleitung und Werkzeuge verwenden Platzhalter statt Beispiel-IPs.

## 1.3.3
- Neue Option „Alle getesteten Apps“ (`"apps": ["all"]`).

## 1.3.2
- Play Suisse im App-Katalog (`https://www.playsuisse.ch/de/show`).
- README: ADB-Anleitung zeigt auch die Pfade, die manche Apps verlangen.

## 1.3.1
- KiKA im App-Katalog (`ardkika://kika.de/`, mit dem Link-Finder gefunden).
- Link-Finder probiert zusätzlich Links mit Adresse und Schrägstrich (z.B. `name://name.ch/`).

## 1.3.0
- App-Katalog: Apps in den Einstellungen anhaken statt Links abtippen (Netflix, YouTube, Prime Video, Play SRF, Sky, ZDFtivi, Toggo; ungetestet: Disney+, Spotify, Plex).
- Eingang „Quickline“ ist immer dabei.
- Neues Werkzeug `bin/find-link.js`: findet den Deep Link einer App automatisch.
- README mit Anleitung „Neue App hinzufügen“ und GitHub-Vorlagen für App-Meldungen und Fehler.

## 1.2.1
- Test-Werkzeug: `wait <Sekunden>` für langsam startende Apps.

## 1.2.0
- Eingang „Quickline“ öffnet die Quickline-App direkt über `content://ch.quickline.tv.uhd` (per ADB aus der App ausgelesen).
- Senderwahl öffnet zuerst Quickline und tippt dann die Sendernummer.

## 1.1.4
- Tasten mit Codes ausserhalb der offiziellen Android-Liste können gesendet werden (Betreiber-Tasten).

## 1.1.3
- Test-Werkzeug: Suchlauf `scan` findet den Tastencode, der Quickline öffnet.
- Tastennamen DIGIT_1 bis DIGIT_9.

## 1.1.2
- Eingang „Live TV“ heisst jetzt „Quickline“.
- Neues Test-Werkzeug `bin/send.js`, um Tasten und App-Links direkt an die Box zu schicken.
- Weitere Tastennamen: ESCAPE, LAST_CHANNEL, TV_INPUT, DVR, LIVE_TV.

## 1.1.1
- Apps starten über Deep Links (`https://www.youtube.com`, `https://www.netflix.com/title`) statt über Play-Store-Links; die Quickline-Box trennt bei `market://`-Links die Verbindung.
- Live TV nutzt standardmässig die TV-Taste und wird an der Quickline-App erkannt.

## 1.1.0
- Eigene, robuste Verbindung zur Box statt der Verbindung aus `androidtv-remote`:
  - mehrere oder lange Nachrichten pro Datenpaket werden korrekt verarbeitet (vorher blieb die Verbindung hängen)
  - Fehlermeldungen der Box oder unlesbare Pakete bringen die Child Bridge nicht mehr zum Absturz
  - genau eine Verbindung mit automatischem Wiederverbinden
- `androidtv-remote` wird nur noch für die Kopplung verwendet.

## 1.0.3
- Unvollständige Eingänge aus der Konfiguration werden ignoriert; bleibt keiner übrig, gelten die Standard-Eingänge.
- Eingänge werden beim Start im Log aufgelistet.

## 1.0.2
- „TV-Einstellungen anzeigen“ öffnet die Einstellungen der Box.
- Eingänge lassen sich in der Home-App ein- und ausblenden.
- Ein/Aus-Zustand der Box wird im Log angezeigt.

## 1.0.1
- Live TV startet direkt die Quickline-App (`ch.quickline.tv.uhd`) und wird in Apple Home als aktiver Eingang erkannt.
- Senderwahl öffnet Live TV nur, wenn es nicht schon läuft.

## 1.0.0
- Erste Version: Ein/Aus, Eingänge (Live TV, Apps, Lieblingssender), Fernbedienung, Lautstärke/Stumm.
