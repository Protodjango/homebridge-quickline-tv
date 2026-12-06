'use strict';

/*
 * Eigene, robuste Umsetzung des Android-TV-Remote-Protokolls (v2, Port 6466).
 * Die Protokolldefinition (proto/remotemessage.proto) stammt aus
 * https://github.com/louis49/androidtv-remote (MIT-Lizenz, © 2021 louis49).
 *
 * Unterschiede zur Bibliothek:
 *  - korrektes Zerlegen des Datenstroms (mehrere oder lange Nachrichten pro Paket)
 *  - keine unbehandelten Fehler: ein kaputtes Paket oder ein Fehler der Box bringt Homebridge nicht zum Absturz
 *  - genau eine Verbindung; das Wiederverbinden steuert der Aufrufer
 */

const tls = require('tls');
const path = require('path');
const { EventEmitter } = require('events');
const protobuf = require('protobufjs');

const root = protobuf.loadSync(path.join(__dirname, 'proto', 'remotemessage.proto'));
const RemoteMessage = root.lookupType('remote.RemoteMessage');
const DIRECTION_SHORT = 3;

/**
 * Events: 'ready', 'power' (bool), 'volume' ({level, maximum, muted}), 'app' (string),
 *         'close' ({ secured: bool, code: string|undefined })
 */
class RemoteClient extends EventEmitter {
  constructor(host, port, cert, log) {
    super();
    this.host = host;
    this.port = port;
    this.cert = cert;
    this.log = log;
    this.socket = undefined;
    this.buffer = Buffer.alloc(0);
    this.ready = false;
  }

  connect() {
    this.buffer = Buffer.alloc(0);
    this.ready = false;
    let secured = false;
    let lastError;

    const socket = tls.connect({
      host: this.host,
      port: this.port,
      key: this.cert.key,
      cert: this.cert.cert,
      rejectUnauthorized: false,
    });
    this.socket = socket;

    // Die Box schickt alle ~5 s einen Ping. Kommt 20 s nichts, ist die Verbindung tot.
    socket.setTimeout(20000);
    socket.on('timeout', () => {
      this.log.debug('Zeitüberschreitung – Verbindung wird neu aufgebaut.');
      socket.destroy();
    });
    socket.on('secureConnect', () => { secured = true; });
    socket.on('data', (chunk) => this.onData(chunk));
    socket.on('error', (err) => { lastError = err; this.log.debug(`Socket-Fehler: ${err.code || err.message}`); });
    socket.on('close', () => {
      if (this.socket !== socket) return; // alte Verbindung
      this.socket = undefined;
      this.ready = false;
      this.emit('close', { secured, code: lastError && lastError.code });
    });
  }

  onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    // Nachrichten sind mit einer Varint-Länge vorangestellt; es können mehrere pro Paket kommen.
    for (;;) {
      if (this.buffer.length === 0) return;
      let len;
      let headerLen;
      try {
        const reader = protobuf.Reader.create(this.buffer);
        len = reader.uint32();
        headerLen = reader.pos;
      } catch (_) {
        return; // Längenangabe noch unvollständig
      }
      if (this.buffer.length < headerLen + len) return; // Nachricht noch unvollständig
      const body = this.buffer.subarray(headerLen, headerLen + len);
      this.buffer = this.buffer.subarray(headerLen + len);
      let msg;
      try {
        msg = RemoteMessage.decode(body);
      } catch (err) {
        this.log.debug(`Unlesbare Nachricht übersprungen: ${err.message}`);
        continue;
      }
      try {
        this.handle(msg);
      } catch (err) {
        this.log.debug(`Fehler beim Verarbeiten: ${err.message}`);
      }
    }
  }

  handle(msg) {
    if (msg.remotePingRequest) {
      this.write({ remotePingResponse: { val1: msg.remotePingRequest.val1 } });
    } else if (msg.remoteConfigure) {
      this.write({
        remoteConfigure: {
          code1: 622,
          deviceInfo: {
            model: 'Homebridge',
            vendor: 'homebridge-quickline-tv',
            unknown1: 1,
            unknown2: '1',
            packageName: 'homebridge-quickline-tv',
            appVersion: '1.0.0',
          },
        },
      });
      this.ready = true;
      this.emit('ready');
    } else if (msg.remoteSetActive) {
      this.write({ remoteSetActive: { active: 622 } });
    } else if (msg.remoteStart) {
      this.emit('power', !!msg.remoteStart.started);
    } else if (msg.remoteImeKeyInject && msg.remoteImeKeyInject.appInfo) {
      this.emit('app', String(msg.remoteImeKeyInject.appInfo.appPackage || ''));
    } else if (msg.remoteSetVolumeLevel) {
      const v = msg.remoteSetVolumeLevel;
      this.emit('volume', { level: v.volumeLevel, maximum: v.volumeMax, muted: !!v.volumeMuted });
    } else if (msg.remoteError) {
      this.log.debug('Die Box hat einen Befehl abgelehnt.');
    }
  }

  write(payload, skipVerify = false) {
    if (!this.socket || this.socket.destroyed) return false;
    const err = skipVerify ? null : RemoteMessage.verify(payload);
    if (err) throw new Error(err);
    this.socket.write(RemoteMessage.encodeDelimited(RemoteMessage.create(payload)).finish());
    return true;
  }

  sendKey(keyCode) {
    // Ohne Prüfung: Betreiber-Tasten können Codes ausserhalb der offiziellen Liste haben.
    return this.write({ remoteKeyInject: { keyCode, direction: DIRECTION_SHORT } }, true);
  }

  sendAppLink(appLink) {
    return this.write({ remoteAppLinkLaunchRequest: { appLink } });
  }

  close() {
    const s = this.socket;
    this.socket = undefined;
    this.ready = false;
    if (s) s.destroy();
  }
}

module.exports = { RemoteClient };
