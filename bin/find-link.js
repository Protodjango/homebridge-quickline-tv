#!/usr/bin/env node
'use strict';

/*
 * Link-Finder: probiert typische Deep Links für eine App durch und meldet den, mit dem sie startet.
 *
 *   node bin/find-link.js <IP> <Speicherordner> <Paketname> <Stichwort> [eigene Links ...]
 *   node bin/find-link.js <IP-der-Box> /var/lib/homebridge/quickline-tv com.plexapp.android plex
 *
 * Den Paketnamen zeigt das Homebridge-Log als „Aktuelle App: …“, wenn die App auf der Box läuft.
 */

const { RemoteClient } = require('../lib/remote');
const { loadCert } = require('../lib/connection');

const QUICKLINE_LINK = 'content://ch.quickline.tv.uhd';
const QUICKLINE_APP = 'ch.quickline.tv.uhd';

const [host, storageDir, pkg, word, ...extra] = process.argv.slice(2);
if (!host || !storageDir || !pkg || !word) {
  console.log('Aufruf: node bin/find-link.js <IP> <Speicherordner> <Paketname> <Stichwort> [eigene Links ...]');
  console.log('Beispiel: node bin/find-link.js <IP-der-Box> /var/lib/homebridge/quickline-tv com.plexapp.android plex');
  process.exit(1);
}

const cert = loadCert(storageDir, host);
if (!cert) {
  console.log(`Kein Zertifikat in ${storageDir} gefunden – zuerst koppeln (bin/pair.js).`);
  process.exit(1);
}

const w = word.toLowerCase();
const candidates = [...new Set([
  ...extra,
  `${w}://`, `${w}://home`, `${w}://start`, `${w}://main`, `${w}://open`,
  `${w}tv://`, `${w}-tv://`, `${w}tv://home`,
  `${w}://${w}.ch/`, `${w}://${w}.de/`, `${w}://${w}.com/`, `${w}://home/`,
  `https://www.${w}.com`, `https://app.${w}.com`, `https://${w}.com`, `https://tv.${w}.com`,
  `https://www.${w}.tv`, `https://app.${w}.tv`, `https://${w}.tv`,
  `https://www.${w}.ch`, `https://app.${w}.ch`, `https://www.${w}.de`,
])];

const log = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Verbindet, öffnet Quickline, schickt den Link und wartet, welche App startet. */
function tryLink(link) {
  return new Promise((resolve) => {
    const client = new RemoteClient(host, 6466, cert, log);
    let app = '';
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      client.close();
      resolve(result);
    };
    client.on('app', (a) => {
      app = a;
      if (a === pkg) finish('ok');
    });
    client.on('close', () => finish('abgelehnt'));
    client.on('ready', async () => {
      await wait(800);
      if (app !== QUICKLINE_APP) {
        client.sendAppLink(QUICKLINE_LINK);
        await wait(4000);
      }
      try { client.sendAppLink(link); } catch (_) { finish('ungültig'); return; }
      await wait(9000);
      finish(app && app !== QUICKLINE_APP ? `öffnet ${app}` : 'nichts');
    });
    setTimeout(() => finish('keine Antwort'), 25000);
    client.connect();
  });
}

(async () => {
  console.log(`Suche einen Link für ${pkg} (${candidates.length} Kandidaten, ca. ${Math.ceil(candidates.length * 15 / 60)} Minuten) …\n`);
  for (const link of candidates) {
    process.stdout.write(`${link}  →  `);
    const result = await tryLink(link);
    console.log(result === 'ok' ? 'FUNKTIONIERT' : result);
    if (result === 'ok') {
      console.log(`\n*** Gefunden! Trag in den Plugin-Einstellungen unter „Eigene Eingänge“ ein:`);
      console.log(`    App-Link:     ${link}`);
      console.log(`    Paketname:    ${pkg}`);
      console.log(`Funktioniert er, melde ihn gern auf GitHub, damit er in den App-Katalog kommt.`);
      process.exit(0);
    }
    await wait(1500);
  }
  console.log('\nKein Link gefunden. Eigene Vermutungen kannst du am Ende des Befehls anhängen, z.B. "plex://library".');
  console.log('Oder per ADB die Links der App auslesen (siehe README).');
  process.exit(0);
})();
