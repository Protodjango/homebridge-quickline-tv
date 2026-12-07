# homebridge-quickline-tv

> Inoffizielles Community-Projekt. Nicht verbunden mit, unterstützt oder geprüft von der Quickline AG.
> „Quickline“ ist eine Marke der jeweiligen Inhaberin.

Bringt die **Quickline TV-Box** (Android TV, Sagemcom M387_QL) als TV-Gerät in Apple Home:

- Ein/Aus, auch in Szenen und Automationen
- Eingänge: **Quickline** (Live TV), **Apps** aus einem Katalog zum Anhaken und **Lieblingssender** per Sendernummer
- Fernbedienung im iPhone-Kontrollzentrum (Pfeile, OK, Zurück, Play/Pause, Info)
- Lautstärke und Stummschalten über die Lautstärketasten des iPhones
- Sender hoch/runter über die Vor-/Zurück-Tasten der Fernbedienung im Kontrollzentrum

Das Plugin spricht das **Android-TV-Remote-Protokoll**, wie die Google-TV-App auf dem Handy.
Auf der Box muss dafür nichts freigeschaltet werden.

## Voraussetzungen

- Quickline TV-Box mit Android TV (getestet mit der Sagemcom M387_QL)
- Homebridge 1.6 oder neuer (auch 2.x), Node.js 18.15 oder neuer
- Box und Homebridge im selben Netzwerk
- Eine feste IP-Adresse für die Box (im Router reservieren)

## Installation

In der Homebridge-Oberfläche unter **Plugins** nach **„Quickline“** suchen und **homebridge-quickline-tv** installieren.

Oder im Terminal:

```bash
# Homebridge-Docker / Raspberry-Pi-Image (Homebridge-Terminal)
hb-service add homebridge-quickline-tv
# sonst
sudo npm install -g homebridge-quickline-tv
```

## Einrichten

In den Befehlen unten steht `<IP-der-Box>` für die IP-Adresse deiner Quickline-Box, zum Beispiel `192.168.1.100`.
Ersetze den Platzhalter samt spitzen Klammern durch deine Adresse.

1. **Plugin konfigurieren:** In den Plugin-Einstellungen eine Box hinzufügen, Name und IP-Adresse eintragen,
   Apps anhaken und auf Wunsch Lieblingssender eintragen. Speichern und Homebridge neu starten.
2. **Koppeln (einmalig):** Fernseher und Box einschalten. Im Homebridge-Log steht ein Befehl wie
   ```bash
   node "/homebridge/node_modules/homebridge-quickline-tv/bin/pair.js" <IP-der-Box> "/var/lib/homebridge/quickline-tv"
   ```
   Diesen im Homebridge-Terminal ausführen und den Code eingeben, der auf dem Fernseher erscheint.
   Homebridge verbindet sich danach innert ca. 10 Sekunden von selbst.
3. **In Apple Home hinzufügen:** Home-App → **+** → *Gerät hinzufügen* → *Weitere Optionen…* →
   das Gerät mit dem **Fernseher-Symbol** wählen. Der Code dafür steht im Log in der Zeile
   `Please add [… ] manually in Home app. Setup Code: …`.
   Läuft das Plugin als Child Bridge, erscheint ein zweiter Eintrag mit Punkte-Symbol. Den braucht es nicht.

## App-Katalog

Die Quickline-Box startet Apps **nur über einen Deep Link**. Play-Store-Links (`market://…`) lehnt sie ab.
Darum bringt das Plugin einen Katalog mit erprobten Links mit. In den Einstellungen hakst du an, was du installiert hast,
oder wählst **„Alle getesteten Apps“** (in der `config.json`: `"apps": ["all"]`):

| App | Link | Status |
|---|---|---|
| Quickline | `content://ch.quickline.tv.uhd` | ✅ immer dabei |
| Netflix | `https://www.netflix.com/title` | ✅ getestet |
| YouTube | `https://www.youtube.com` | ✅ getestet |
| Prime Video | `https://app.primevideo.com` | ✅ getestet |
| Play Suisse | `https://www.playsuisse.ch/de/show` | ✅ getestet (öffnet ggf. die Anmeldeseite) |
| Play SRF | `playsrf://home` | ✅ getestet |
| Sky | `sky-ch-tv://entry-point` | ✅ getestet |
| ZDFtivi | `zdftivi://` | ✅ getestet |
| Toggo | `toggo://` | ✅ getestet |
| KiKA | `ardkika://kika.de/` | ✅ getestet |
| Disney+ | `https://www.disneyplus.com` | ❔ ungetestet |
| Spotify | `spotify://` | ❔ ungetestet |
| Plex | `plex://` | ❔ ungetestet |

Bisher **ohne funktionierenden Link**: blue TV, YouTube Music. Hinweise sind willkommen.

## Neue App hinzufügen

Steht eine App nicht im Katalog, trägst du sie unter **Eigene Eingänge** mit Name und App-Link ein.
So findest du den Link:

1. **Bekannte Links nachschlagen:** Viele Links sind im
   [Home-Assistant-Leitfaden zu App-Links](https://community.home-assistant.io/t/android-tv-remote-app-links-deep-linking-guide/567921) gesammelt.
2. **Link-Finder:** Öffne die App einmal von Hand auf der Box. Im Homebridge-Log steht dann `Aktuelle App: <Paketname>`.
   Danach im Homebridge-Terminal, mit dem Paketnamen und einem Stichwort (meist der App-Name):
   ```bash
   node /homebridge/node_modules/homebridge-quickline-tv/bin/find-link.js <IP-der-Box> /var/lib/homebridge/quickline-tv com.plexapp.android plex
   ```
   Das Werkzeug probiert typische Links durch (`plex://`, `plex://home`, `https://app.plex.tv`, …) und meldet den,
   mit dem die App startet. Eigene Vermutungen kannst du am Ende anhängen. Tipp: Manche Apps brauchen eine
   Adresse samt Schrägstrich hinter dem `://`, KiKA zum Beispiel `ardkika://kika.de/`.
3. **Per ADB auslesen** (für Fortgeschrittene): Auf der Box unter Geräteeinstellungen → Info 7× auf „Build“ klicken,
   in den Entwickleroptionen USB-Debugging einschalten, dann am PC:
   ```bash
   adb connect <IP-der-Box>:5555
   adb shell dumpsys package <Paketname> | grep -E "Scheme:|Authority:|Path:"
   ```
   Die Ausgabe zeigt die Link-Bestandteile, auf die die App reagiert. Stehen dort `Path:`-Zeilen, braucht der Link
   diesen Pfad, bei Play Suisse etwa `https://www.playsuisse.ch/de/show`. Zum Testen:
   ```bash
   node /homebridge/node_modules/homebridge-quickline-tv/bin/send.js <IP-der-Box> /var/lib/homebridge/quickline-tv link "plex://" wait 8
   ```
   USB-Debugging danach wieder ausschalten.

**Funktionierenden Link gefunden?** Melde ihn bitte als
[Issue auf GitHub](https://github.com/Protodjango/homebridge-quickline-tv/issues), mit App-Name, Paketname und Link.
Dann kommt er in den Katalog der nächsten Version.

## Beispiel `config.json`

```json
{
  "platform": "QuicklineTV",
  "name": "Quickline TV",
  "devices": [
    {
      "name": "Quickline TV",
      "host": "192.168.1.100",
      "apps": ["netflix", "youtube", "playsrf", "sky"],
      "inputs": [
        { "name": "Plex", "type": "app", "appLink": "plex://", "package": "com.plexapp.android" }
      ],
      "channels": [
        { "name": "SRF 1", "number": 1 },
        { "name": "SRF zwei", "number": 2 }
      ]
    }
  ]
}
```

Die Sendernummern sind die aus deiner Quickline-Senderliste.

## Tipps & Grenzen

- **Ein/Aus** ist eine Umschalttaste. Weicht der Zustand einmal ab, korrigiert er sich beim nächsten Statusupdate der Box.
- **Lautstärke** regelt, was die Box regelt. Ist die Quickline-Fernbedienung auf deinen Fernseher eingerichtet
  (HDMI-CEC), ist es dessen Lautstärke.
- **Reihenfolge der Eingänge:** Quickline zuerst, dann die Apps alphabetisch, dann die Lieblingssender in der Reihenfolge der Einstellungen.
- **Neue oder umbenannte Eingänge** übernimmt die Home-App manchmal erst, wenn man das Gerät entfernt und neu hinzufügt.
- Tasten für eigene Eingänge: `HOME, BACK, MENU, INFO, GUIDE, SETTINGS, CHANNEL_UP, CHANNEL_DOWN, DPAD_CENTER, MEDIA_PLAY_PAUSE`
  oder eine Android-Keycode-Nummer.

## Danksagung

Die Protokolldefinition (`lib/proto/remotemessage.proto`) und die Kopplung stammen aus
[androidtv-remote](https://github.com/louis49/androidtv-remote) von louis49 (MIT-Lizenz).
