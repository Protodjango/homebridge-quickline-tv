#!/usr/bin/env node
'use strict';

/*
 * Test-Werkzeug: schickt Tasten oder App-Links an die gekoppelte Box und zeigt, welche App danach läuft.
 *
 *   node bin/send.js <IP> <Speicherordner> HOME
 *   node bin/send.js <IP> <Speicherordner> 111 BACK
 *   node bin/send.js <IP> <Speicherordner> link https://www.youtube.com
 */

const { RemoteClient } = require('../lib/remote');
const { loadCert } = require('../lib/connection');
const { resolveKey } = require('../lib/keys');

const [host, storageDir, ...args] = process.argv.slice(2);
if (!host || !storageDir || args.length === 0) {
  console.log('Aufruf: node bin/send.js <IP> <Speicherordner> <Taste|Keycode|link URL> [...]');
  process.exit(1);
}

const cert = loadCert(storageDir, host);
if (!cert) {
  console.log(`Kein Zertifikat in ${storageDir} gefunden – zuerst koppeln (bin/pair.js).`);
  process.exit(1);
}

const log = { debug: () => {}, info: console.log, warn: console.log, error: console.log };
const client = new RemoteClient(host, 6466, cert, log);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

client.on('app', (app) => console.log(`  → aktuelle App: ${app}`));
client.on('power', (on) => console.log(`  → Box ist ${on ? 'an' : 'aus'}`));
client.on('close', () => { console.log('Verbindung geschlossen.'); process.exit(0); });

client.on('ready', async () => {
  await wait(800);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === 'link') {
      const url = args[i + 1];
      i += 1;
      console.log(`Sende Link: ${url}`);
      client.sendAppLink(url);
    } else {
      const code = resolveKey(args[i]);
      if (code === undefined) {
        console.log(`Unbekannte Taste: ${args[i]}`);
        continue;
      }
      console.log(`Sende Taste: ${args[i]} (${code})`);
      client.sendKey(code);
    }
    await wait(2500);
  }
  client.close();
  process.exit(0);
});

console.log(`Verbinde mit ${host} …`);
client.connect();
setTimeout(() => { console.log('Keine Antwort von der Box.'); process.exit(1); }, 20000);
