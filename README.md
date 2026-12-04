# homebridge-quickline-tv

Bringt die **Quickline TV-Box** (Android-TV-Generation) als TV-Accessory in Apple Home:

- Ein/Aus (auch in Szenen und Automationen)
- Eingänge: Live TV, Apps (Netflix, YouTube, …) und **Lieblingssender** per Sendernummer
- Fernbedienung im iPhone-Kontrollzentrum (Pfeile, OK, Zurück, Play/Pause, Info)
- Lautstärke & Stummschalten über die Lautstärketasten des iPhones
- Sender hoch/runter über die Vor-/Zurück-Tasten

Das Plugin nutzt das **Android-TV-Remote-Protokoll** (wie die Google-TV-App auf dem Handy).
Auf der Box muss dafür **nichts** freigeschaltet werden, kein Entwicklermodus.

## Voraussetzungen

- Quickline TV-Box mit Android TV (Box zeigt beim Start „Android TV“)
- Homebridge ≥ 1.6, Node.js ≥ 18.15
- Box und Homebridge im selben Netzwerk, Ports 6466/6467 erreichbar
- Feste IP-Adresse für die Box (im Router reservieren)

## Installation

```bash
# im Ordner dieses Plugins
npm install
sudo npm install -g .
```

Oder den Ordner als `.tgz` packen (`npm pack`) und in der Homebridge-Oberfläche installieren:
`sudo npm install -g ./homebridge-quickline-tv-1.0.0.tgz`

## Konfiguration

Minimal in `config.json`:

```json
{
  "platforms": [
    {
      "platform": "QuicklineTV",
      "name": "Quickline TV",
      "devices": [
        {
          "name": "Quickline TV",
          "host": "192.168.1.100",
          "channels": [
            { "name": "SRF 1", "number": 1 },
            { "name": "SRF zwei", "number": 2 },
            { "name": "3+", "number": 10 }
          ]
        }
      ]
    }
  ]
}
```

Die Sendernummern sind die aus deiner Quickline-Senderliste.

Weitere Apps als Eingänge:

```json
"inputs": [
  { "name": "Live TV", "type": "key", "key": "TV" },
  { "name": "Netflix", "type": "app", "package": "com.netflix.ninja" },
  { "name": "Disney+", "type": "app", "package": "com.disney.disneyplus" },
  { "name": "Spotify", "type": "app", "package": "com.spotify.tv.android" }
]
```

Den Paketnamen einer App findest du so: App auf der Box öffnen, dann im Homebridge-Log nach
`Aktuelle App: …` schauen. Das gleiche Log zeigt auch den Paketnamen der Quickline-TV-App;
trag ihn beim Eingang „Live TV“ als `"livePackage"` ein, dann zeigt Apple Home Live TV korrekt als aktiven Eingang.

## Koppeln (einmalig)

1. Homebridge mit dem Plugin neu starten. Im Log erscheint ein Befehl wie
   `node ".../bin/pair.js" <IP-der-Box> "/var/lib/homebridge/quickline-tv"`.
2. Fernseher und Box einschalten.
3. In der Homebridge-Oberfläche das **Terminal** öffnen und den Befehl aus dem Log ausführen.
4. Den 6-stelligen Code eingeben, der auf dem Fernseher erscheint.
5. Fertig. Homebridge verbindet sich innert ca. 10 Sekunden von selbst.

## In Apple Home hinzufügen

TV-Accessories werden separat hinzugefügt: Home-App → **+** → *Gerät hinzufügen* →
*Weitere Optionen…* → „Quickline TV“ wählen → Homebridge-PIN eingeben (steht im Log bzw. in der Oberfläche).

## Tipps & Grenzen

- **Ein/Aus** ist eine Umschalttaste. Weicht der Zustand einmal ab, schaltet sich Apple Home nach dem nächsten
  Statusupdate der Box wieder richtig.
- **Lautstärke** steuert, was die Box steuert: Ist die Quickline-Fernbedienung auf deinen Fernseher eingerichtet
  (HDMI-CEC), regelt sie dessen Lautstärke.
- Falls `Live TV` mit der Taste `TV` bei dir nicht greift, versuche `"key": "HOME"` oder trage den Paketnamen der
  Quickline-App als `"type": "app"` ein.
- Funktioniert nur mit Boxen, auf denen Android TV läuft.

Unterstützte Tastennamen: `HOME, BACK, MENU, INFO, GUIDE, TV, CHANNEL_UP, CHANNEL_DOWN, DPAD_CENTER, MEDIA_PLAY_PAUSE`
oder jede Android-Keycode-Nummer.
