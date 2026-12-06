#!/usr/bin/env node
'use strict';

/*
 * Test-Werkzeug: schickt Tasten oder App-Links an die gekoppelte Box und zeigt, welche App danach läuft.
 *
 *   node bin/send.js <IP> <Speicherordner> HOME
 *   node bin/send.js <IP> <Speicherordner> 111 BACK
 *   node bin/send.js <IP> <Speicherordner> link https://www.youtube.com wait 6
 *   node bin/send.js <IP> <Speicherordner> scan [von] [bis]   – sucht die Taste, die Quickline öffnet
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

let currentApp = '';
client.on('app', (app) => { currentApp = app; if (!scanning) console.log(`  → aktuelle App: ${app}`); });
let scanning = false;

const YOUTUBE = 'com.google.android.youtube.tv';
const QUICKLINE = 'ch.quickline.tv.uhd';
// Nicht getestet: Ein/Aus, Schlafmodus, Lautstärke, Anrufe, Kamera, Sprachassistent, TV-Eingänge, Helligkeit
const SKIP = new Set([5, 6, 24, 25, 26, 27, 84, 91, 164, 177, 178, 219, 220, 221, 223, 224, 225, 231, 276]);
for (let k = 230; k <= 258; k += 1) SKIP.add(k);

async function scan(from, to) {
  scanning = true;
  console.log(`Suchlauf über die Tastencodes ${from}–${to}. Das dauert einige Minuten …`);
  for (let code = from; code <= to; code += 1) {
    if (SKIP.has(code)) continue;
    if (currentApp !== YOUTUBE) {
      client.sendAppLink('https://www.youtube.com');
      await wait(3500);
    }
    if (code % 20 === 0) console.log(`  … bei Code ${code}`);
    lastCode = code;
    const before = currentApp;
    try {
      client.sendKey(code);
    } catch (_) {
      continue; // Code kennt das Protokoll nicht
    }
    await wait(1500);
    if (currentApp !== before) {
      console.log(`  Code ${code}: App gewechselt zu ${currentApp}`);
      if (currentApp === QUICKLINE) {
        console.log(`\n*** GEFUNDEN: Tastencode ${code} öffnet Quickline ***`);
        client.close();
        process.exit(0);
      }
    }
  }
  console.log('Suchlauf beendet, kein Code hat Quickline geöffnet.');
  client.close();
  process.exit(0);
}
client.on('power', (on) => console.log(`  → Box ist ${on ? 'an' : 'aus'}`));
let lastCode = 0;
client.on('close', () => {
  console.log('Verbindung geschlossen.');
  if (scanning) console.log(`Weitermachen mit:  ... scan ${lastCode + 1}`);
  process.exit(0);
});

client.on('ready', async () => {
  await wait(800);
  if (args[0] === 'scan') {
    clearTimeout(noAnswer);
    await scan(Number(args[1]) || 1, Number(args[2]) || 304);
    return;
  }
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === 'wait') {
      const sec = Number(args[i + 1]) || 5;
      i += 1;
      await wait(sec * 1000);
      continue;
    }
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
const noAnswer = setTimeout(() => { console.log('Keine Antwort von der Box.'); process.exit(1); }, 20000);
