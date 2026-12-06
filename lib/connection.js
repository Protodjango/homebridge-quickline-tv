'use strict';

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { RemoteClient } = require('./remote');

let libPromise;
/** Die Bibliothek androidtv-remote wird nur noch für die Kopplung (bin/pair.js) gebraucht. */
function loadLib() {
  if (!libPromise) {
    libPromise = import('androidtv-remote').then((m) => (m.default && m.default.AndroidRemote ? m.default : m));
  }
  return libPromise;
}

function certPath(storageDir, host) {
  return path.join(storageDir, `${host.replace(/[^a-zA-Z0-9.-]/g, '_')}.json`);
}

function loadCert(storageDir, host) {
  try {
    const data = JSON.parse(fs.readFileSync(certPath(storageDir, host), 'utf8'));
    if (data && data.key && data.cert) return data;
  } catch (_) { /* noch nicht gekoppelt */ }
  return undefined;
}

function saveCert(storageDir, host, cert) {
  fs.mkdirSync(storageDir, { recursive: true });
  fs.writeFileSync(certPath(storageDir, host), JSON.stringify(cert, null, 2), { mode: 0o600 });
}

const MIN_DELAY = 2000;
const MAX_DELAY = 30000;

/**
 * Hält genau eine Verbindung zur Box und baut sie bei Bedarf neu auf.
 * Events: 'ready', 'power' (bool), 'volume' ({level, maximum, muted}), 'app' (string), 'unpaired'
 */
class QuicklineConnection extends EventEmitter {
  constructor(host, storageDir, log) {
    super();
    this.host = host;
    this.storageDir = storageDir;
    this.log = log;
    this.client = undefined;
    this.retryTimer = undefined;
    this.retryDelay = MIN_DELAY;
    this.rejections = 0;
    this.stopped = true;
    this.wasReady = false;
  }

  get ready() {
    return !!(this.client && this.client.ready);
  }

  isPaired() {
    return !!loadCert(this.storageDir, this.host);
  }

  start() {
    this.stopped = false;
    const cert = loadCert(this.storageDir, this.host);
    if (!cert) {
      this.emit('unpaired');
      return;
    }
    if (this.client) this.client.close();

    const client = new RemoteClient(this.host, 6466, cert, this.log);
    this.client = client;
    client.on('ready', () => {
      this.retryDelay = MIN_DELAY;
      this.rejections = 0;
      if (!this.wasReady) this.log.info('Verbunden.');
      this.wasReady = true;
      this.emit('ready');
    });
    client.on('power', (on) => this.emit('power', on));
    client.on('volume', (v) => this.emit('volume', v));
    client.on('app', (app) => this.emit('app', app));
    client.on('close', ({ secured, code }) => this.onClose(client, secured, code));
    try {
      client.connect();
    } catch (err) {
      this.log.warn(`Verbindungsaufbau fehlgeschlagen: ${err.message}`);
      this.scheduleRetry();
    }
  }

  onClose(client, secured, code) {
    if (client !== this.client || this.stopped) return;
    if (this.wasReady) {
      this.log.warn(`Verbindung zur Box getrennt${code ? ` (${code})` : ''}. Verbinde neu …`);
      this.wasReady = false;
      this.emit('power', false);
    }
    // Lehnt die Box die Verschlüsselung mehrmals ab, ist das Zertifikat ungültig → neu koppeln.
    if (!secured && code === 'ECONNRESET') {
      this.rejections += 1;
      if (this.rejections >= 5) {
        this.log.warn('Die Box lehnt die Kopplung ab.');
        this.rejections = 0;
        this.emit('unpaired');
        return;
      }
    }
    this.scheduleRetry();
  }

  scheduleRetry() {
    if (this.stopped || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      if (!this.stopped) this.start();
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, MAX_DELAY);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    if (this.client) this.client.close();
    this.client = undefined;
  }

  sendKey(code) {
    if (!this.ready) {
      this.log.warn('Box ist nicht verbunden – Befehl verworfen.');
      return false;
    }
    try {
      return this.client.sendKey(code);
    } catch (err) {
      this.log.warn(`Senden fehlgeschlagen: ${err.message}`);
      return false;
    }
  }

  async sendKeys(codes, gapMs = 250) {
    for (const code of codes) {
      if (!this.sendKey(code)) return false;
      await new Promise((r) => setTimeout(r, gapMs));
    }
    return true;
  }

  sendAppLink(link) {
    if (!this.ready) {
      this.log.warn('Box ist nicht verbunden – App-Start verworfen.');
      return false;
    }
    try {
      return this.client.sendAppLink(link);
    } catch (err) {
      this.log.warn(`App-Start fehlgeschlagen: ${err.message}`);
      return false;
    }
  }
}

module.exports = { QuicklineConnection, loadLib, loadCert, saveCert, certPath };
