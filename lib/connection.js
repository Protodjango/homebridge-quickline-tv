'use strict';

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

let libPromise;
/** androidtv-remote ist ein ES-Modul, deshalb dynamischer Import. */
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

/**
 * Hält die Verbindung zur Box und meldet Zustandsänderungen.
 * Events: 'ready', 'power' (bool), 'volume' ({level, maximum, muted}), 'app' (string), 'unpaired'
 */
class QuicklineConnection extends EventEmitter {
  constructor(host, storageDir, log) {
    super();
    this.host = host;
    this.storageDir = storageDir;
    this.log = log;
    this.remote = undefined;
    this.ready = false;
    this.retryTimer = undefined;
    this.retryDelay = 5000;
    this.stopped = false;
  }

  isPaired() {
    return !!loadCert(this.storageDir, this.host);
  }

  async start() {
    this.stopped = false;
    const cert = loadCert(this.storageDir, this.host);
    if (!cert) {
      this.emit('unpaired');
      return;
    }
    let lib;
    try {
      lib = await loadLib();
    } catch (err) {
      this.log.error(`Abhängigkeit "androidtv-remote" fehlt: ${err.message}`);
      return;
    }
    this.Direction = lib.RemoteDirection;

    const remote = new lib.AndroidRemote(this.host, {
      pairing_port: 6467,
      remote_port: 6466,
      name: 'Homebridge Quickline',
      cert,
    });
    this.remote = remote;

    remote.on('secret', () => {
      // Zertifikat wurde von der Box nicht (mehr) akzeptiert.
      this.ready = false;
      this.emit('unpaired');
    });
    remote.on('ready', () => {
      this.ready = true;
      this.retryDelay = 5000;
      // Die Box kann das Zertifikat erneuern – immer aktuell speichern.
      try { saveCert(this.storageDir, this.host, remote.getCertificate()); } catch (_) { /* egal */ }
      this.emit('ready');
    });
    remote.on('powered', (on) => this.emit('power', !!on));
    remote.on('volume', (v) => this.emit('volume', v));
    remote.on('current_app', (app) => this.emit('app', String(app || '')));
    remote.on('error', (err) => {
      this.log.debug(`Verbindungsfehler: ${err && err.message ? err.message : err}`);
    });
    remote.on('unpaired', () => {
      this.ready = false;
      this.emit('unpaired');
    });

    try {
      await remote.start();
    } catch (err) {
      this.log.warn(`Box unter ${this.host} nicht erreichbar (${err && err.message ? err.message : err}). Neuer Versuch folgt.`);
      this.scheduleRetry();
    }
  }

  scheduleRetry() {
    if (this.stopped || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      this.restart();
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, 60000);
  }

  restart() {
    this.ready = false;
    try { if (this.remote && this.remote.stop) this.remote.stop(); } catch (_) { /* egal */ }
    this.remote = undefined;
    this.start();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    try { if (this.remote && this.remote.stop) this.remote.stop(); } catch (_) { /* egal */ }
  }

  sendKey(code) {
    if (!this.remote || !this.ready) {
      this.log.warn('Box ist nicht verbunden – Befehl verworfen.');
      return false;
    }
    try {
      this.remote.sendKey(code, this.Direction.SHORT);
      return true;
    } catch (err) {
      this.log.warn(`Senden fehlgeschlagen: ${err.message}`);
      this.scheduleRetry();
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
    if (!this.remote || !this.ready) {
      this.log.warn('Box ist nicht verbunden – App-Start verworfen.');
      return false;
    }
    try {
      this.remote.sendAppLink(link);
      return true;
    } catch (err) {
      this.log.warn(`App-Start fehlgeschlagen: ${err.message}`);
      return false;
    }
  }
}

module.exports = { QuicklineConnection, loadLib, loadCert, saveCert, certPath };
