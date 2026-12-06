#!/usr/bin/env node
'use strict';

/*
 * Koppelt Homebridge mit der Quickline TV-Box.
 * Aufruf:  node bin/pair.js <IP-der-Box> [Speicherordner]
 * Standard-Speicherordner: ~/.homebridge/quickline-tv
 */

const os = require('os');
const path = require('path');
const readline = require('readline');
const { loadLib, saveCert, certPath } = require('../lib/connection');

async function main() {
  const host = process.argv[2];
  const storageDir = process.argv[3] || path.join(os.homedir(), '.homebridge', 'quickline-tv');
  if (!host) {
    console.log('Aufruf: node bin/pair.js <IP-der-Box> [Speicherordner]');
    process.exit(1);
  }

  const { AndroidRemote } = await loadLib();
  const remote = new AndroidRemote(host, {
    pairing_port: 6467,
    remote_port: 6466,
    service_name: 'Homebridge Quickline',
    cert: {},
  });

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  remote.on('secret', () => {
    rl.question('Code, der jetzt auf dem Fernseher angezeigt wird: ', (code) => {
      remote.sendCode(code.trim().toUpperCase());
    });
  });

  remote.on('ready', () => {
    saveCert(storageDir, host, remote.getCertificate());
    console.log(`\nGekoppelt! Zertifikat gespeichert in ${certPath(storageDir, host)}`);
    console.log('Homebridge verbindet sich innert ca. 10 Sekunden automatisch.');
    rl.close();
    setTimeout(() => process.exit(0), 500);
  });

  remote.on('error', (err) => console.error('Fehler:', err && err.message ? err.message : err));

  console.log(`Verbinde mit ${host} … (Box und Fernseher müssen eingeschaltet sein)`);
  await remote.start();
}

main().catch((err) => {
  console.error('Kopplung fehlgeschlagen:', err.message);
  process.exit(1);
});
