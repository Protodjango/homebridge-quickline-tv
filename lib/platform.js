'use strict';

const path = require('path');
const { QuicklineConnection, certPath } = require('./connection');
const { KEY, resolveKey } = require('./keys');
const { APPS, DEFAULT_APPS } = require('./apps');
const { displayOrder } = require('./tlv');

const PLUGIN_NAME = 'homebridge-quickline-tv';
const PLATFORM_NAME = 'QuicklineTV';

// Paketname der Quickline-TV-App auf der Sagemcom M387_QL
const QUICKLINE_APP = 'ch.quickline.tv.uhd';

// Die Quickline-App selbst (per ADB ausgelesener Link). Steht immer als erster Eingang da.
const QUICKLINE_INPUT = { name: 'Quickline', type: 'app', appLink: 'content://ch.quickline.tv.uhd', package: QUICKLINE_APP };

class QuicklinePlatform {
  constructor(log, config, api) {
    this.log = log;
    this.config = config || {};
    this.api = api;
    this.storageDir = path.join(api.user.storagePath(), 'quickline-tv');
    this.boxes = [];

    api.on('didFinishLaunching', () => this.setup());
    api.on('shutdown', () => this.boxes.forEach((b) => b.connection.stop()));
  }

  // Wird nur für gecachte Accessories aufgerufen; TV-Accessories sind extern und nicht gecacht.
  configureAccessory() {}

  setup() {
    const devices = Array.isArray(this.config.devices) ? this.config.devices : [];
    if (devices.length === 0) {
      this.log.warn('Keine Quickline TV-Box konfiguriert ("devices" ist leer).');
      return;
    }
    const accessories = [];
    for (const device of devices) {
      if (!device || !device.host) {
        this.log.warn('Eintrag ohne "host" (IP-Adresse) wird übersprungen.');
        continue;
      }
      const box = new QuicklineBox(this, device);
      this.boxes.push(box);
      accessories.push(box.accessory);
    }
    if (accessories.length) {
      this.api.publishExternalAccessories(PLUGIN_NAME, accessories);
    }
  }
}

class QuicklineBox {
  constructor(platform, device) {
    this.platform = platform;
    this.api = platform.api;
    this.device = device;
    this.name = device.name || 'Quickline TV';
    this.log = {
      info: (m) => platform.log.info(`[${this.name}] ${m}`),
      warn: (m) => platform.log.warn(`[${this.name}] ${m}`),
      error: (m) => platform.log.error(`[${this.name}] ${m}`),
      debug: (m) => platform.log.debug(`[${this.name}] ${m}`),
    };

    this.state = { power: false, muted: false, input: 1, app: '' };
    this.inputs = this.buildInputs(device);
    this.infoKey = resolveKey(device.infoButton || 'INFO') || KEY.INFO;

    this.log.info(`Eingänge: ${this.inputs.map((i) => i.name).join(', ') || '(keine)'}`);
    this.connection = new QuicklineConnection(device.host, platform.storageDir, this.log);
    this.createAccessory();
    this.bindConnection();
    this.connection.start();
  }

  buildInputs(device) {
    const list = [{ ...QUICKLINE_INPUT }];

    // Apps aus dem Katalog (Häkchen in den Einstellungen)
    const chosen = Array.isArray(device.apps) ? device.apps : DEFAULT_APPS;
    // „all“ = alle getesteten Apps; ungetestete können zusätzlich einzeln gewählt werden.
    const apps = chosen.includes('all')
      ? APPS.filter((a) => a.tested || chosen.includes(a.id))
      : chosen.map((id) => APPS.find((a) => a.id === id)).filter(Boolean);
    for (const app of apps) {
      list.push({ name: app.name, type: 'app', appLink: app.appLink, package: app.package });
    }

    // Eigene Eingänge
    const own = Array.isArray(device.inputs) ? device.inputs : [];
    for (const i of own) {
      if (!i || !i.name || !(i.appLink || i.package || i.key)) continue;
      if (list.some((x) => x.name.toLowerCase() === String(i.name).toLowerCase())) continue;
      const type = i.type || (i.appLink || i.package ? 'app' : 'key');
      if (type === 'app' && !i.appLink) {
        this.log.warn(`Eingang "${i.name}" hat keinen App-Link. Die Quickline-Box startet Apps nur über einen Deep Link (siehe README).`);
      }
      list.push({ ...i, type });
    }

    const channels = Array.isArray(device.channels) ? device.channels : [];
    for (const c of channels) {
      if (!c || !c.name || c.number === undefined) continue;
      list.push({ name: c.name, type: 'channel', number: String(c.number) });
    }
    // Reihenfolge: Quickline zuerst, dann Apps und eigene Eingänge alphabetisch, dann Sender wie konfiguriert.
    const [quickline, ...rest] = list;
    const appInputs = rest.filter((i) => i.type !== 'channel')
      .sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
    const sender = rest.filter((i) => i.type === 'channel');
    const ordered = [quickline, ...appInputs, ...sender];
    // HomeKit erlaubt nicht beliebig viele Eingänge pro TV.
    return ordered.slice(0, 50).map((i, idx) => ({ ...i, id: idx + 1 }));
  }

  createAccessory() {
    const { Service, Characteristic, Categories, uuid } = this.api.hap;
    const accessory = new this.api.platformAccessory(this.name, uuid.generate(`quickline-tv:${this.device.host}`), Categories.TV_SET_TOP_BOX);
    this.accessory = accessory;

    accessory.getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, 'Quickline')
      .setCharacteristic(Characteristic.Model, 'Quickline TV-Box (Android TV)')
      .setCharacteristic(Characteristic.SerialNumber, this.device.host)
      .setCharacteristic(Characteristic.FirmwareRevision, require('../package.json').version);

    // --- Fernseher-Service ---
    const tv = accessory.addService(Service.Television, this.name);
    this.tvService = tv;
    tv.setCharacteristic(Characteristic.ConfiguredName, this.name);
    tv.setCharacteristic(Characteristic.SleepDiscoveryMode, Characteristic.SleepDiscoveryMode.ALWAYS_DISCOVERABLE);

    tv.getCharacteristic(Characteristic.Active)
      .onGet(() => (this.state.power ? 1 : 0))
      .onSet((value) => this.setPower(value === 1));

    tv.getCharacteristic(Characteristic.ActiveIdentifier)
      .onGet(() => this.state.input)
      .onSet((value) => this.selectInput(value));

    tv.getCharacteristic(Characteristic.RemoteKey).onSet((value) => this.remoteKey(value));

    tv.getCharacteristic(Characteristic.PowerModeSelection).onSet(() => this.connection.sendKey(KEY.SETTINGS));

    // --- Eingänge (Live TV, Apps, Lieblingssender) ---
    for (const input of this.inputs) {
      const s = accessory.addService(Service.InputSource, input.name, `input-${input.id}`);
      s.setCharacteristic(Characteristic.Identifier, input.id)
        .setCharacteristic(Characteristic.ConfiguredName, input.name)
        .setCharacteristic(Characteristic.Name, input.name)
        .setCharacteristic(Characteristic.IsConfigured, Characteristic.IsConfigured.CONFIGURED)
        .setCharacteristic(Characteristic.CurrentVisibilityState, Characteristic.CurrentVisibilityState.SHOWN)
        .setCharacteristic(Characteristic.TargetVisibilityState, Characteristic.TargetVisibilityState.SHOWN)
        .setCharacteristic(
          Characteristic.InputSourceType,
          input.type === 'app' ? Characteristic.InputSourceType.APPLICATION : Characteristic.InputSourceType.TUNER,
        );
      s.getCharacteristic(Characteristic.TargetVisibilityState).onSet((v) => {
        s.updateCharacteristic(Characteristic.CurrentVisibilityState, v);
      });
      tv.addLinkedService(s);
    }
    // Reihenfolge der Eingänge in der Home-App festlegen
    tv.setCharacteristic(Characteristic.DisplayOrder, displayOrder(this.inputs.map((i) => i.id)));

    // --- Lautstärke (Steuerung über die Fernbedienungs-App im Kontrollzentrum) ---
    const speaker = accessory.addService(Service.TelevisionSpeaker, `${this.name} Lautsprecher`, 'speaker');
    this.speaker = speaker;
    speaker
      .setCharacteristic(Characteristic.Active, Characteristic.Active.ACTIVE)
      .setCharacteristic(Characteristic.VolumeControlType, Characteristic.VolumeControlType.RELATIVE);
    speaker.getCharacteristic(Characteristic.VolumeSelector).onSet((v) => {
      this.connection.sendKey(v === Characteristic.VolumeSelector.INCREMENT ? KEY.VOLUME_UP : KEY.VOLUME_DOWN);
    });
    speaker.getCharacteristic(Characteristic.Mute)
      .onGet(() => this.state.muted)
      .onSet((muted) => {
        if (!!muted !== this.state.muted) this.connection.sendKey(KEY.VOLUME_MUTE);
      });
    tv.addLinkedService(speaker);
  }

  bindConnection() {
    const { Characteristic } = this.api.hap;
    const c = this.connection;

    c.on('unpaired', () => this.waitForPairing());
    c.on('power', (on) => {
      if (on !== this.state.power) this.log.info(`Box ist ${on ? 'eingeschaltet' : 'ausgeschaltet'}.`);
      this.state.power = on;
      this.tvService.updateCharacteristic(Characteristic.Active, on ? 1 : 0);
    });
    c.on('volume', (v) => {
      if (v && typeof v.muted === 'boolean') {
        this.state.muted = v.muted;
        this.speaker.updateCharacteristic(Characteristic.Mute, v.muted);
      }
    });
    c.on('app', (app) => {
      this.state.app = app;
      this.log.info(`Aktuelle App: ${app}`);
      const match = this.inputs.find((i) => i.package && i.package === app)
        || this.inputs.find((i) => i.livePackage && i.livePackage === app);
      if (match) {
        this.state.input = match.id;
        this.tvService.updateCharacteristic(Characteristic.ActiveIdentifier, match.id);
      }
    });
  }

  waitForPairing() {
    if (this.pairingTimer) return;
    const file = certPath(this.platform.storageDir, this.device.host);
    this.log.warn(
      'Noch nicht mit der Box gekoppelt. Öffne in der Homebridge-Oberfläche das Terminal und führe aus:\n'
      + `  node "${path.join(__dirname, '..', 'bin', 'pair.js')}" ${this.device.host} "${this.platform.storageDir}"\n`
      + `Danach wird die Verbindung automatisch hergestellt (Zertifikat: ${file}).`,
    );
    this.connection.stop();
    this.pairingTimer = setInterval(() => {
      if (this.connection.isPaired()) {
        clearInterval(this.pairingTimer);
        this.pairingTimer = undefined;
        this.log.info('Kopplung gefunden – verbinde …');
        this.connection.start();
      }
    }, 10000);
  }

  setPower(on) {
    if (on === this.state.power) return;
    // Die Box kennt nur einen Ein/Aus-Umschalter.
    if (this.connection.sendKey(KEY.POWER)) {
      this.state.power = on;
    }
  }

  async selectInput(id) {
    const input = this.inputs.find((i) => i.id === id);
    if (!input) return;
    this.state.input = id;
    this.log.info(`Wechsle zu: ${input.name}`);

    if (!this.state.power) {
      this.setPower(true);
      await new Promise((r) => setTimeout(r, 3000));
    }

    switch (input.type) {
      case 'app': {
        const link = input.appLink || `market://launch?id=${input.package}`;
        this.connection.sendAppLink(link);
        break;
      }
      case 'channel': {
        // Zuerst zu Live-TV, dann Sendernummer eintippen.
        if (this.state.app !== QUICKLINE_APP) {
          this.connection.sendAppLink(QUICKLINE_INPUT.appLink);
          await new Promise((r) => setTimeout(r, 3500));
        }
        const digits = input.number.replace(/\D/g, '').split('').map((d) => KEY.DIGIT_0 + Number(d));
        await this.connection.sendKeys(digits, 300);
        if (this.device.confirmChannelWithOk) {
          await new Promise((r) => setTimeout(r, 300));
          this.connection.sendKey(KEY.DPAD_CENTER);
        }
        break;
      }
      default: {
        const keys = (Array.isArray(input.key) ? input.key : [input.key]).map(resolveKey).filter((k) => k !== undefined);
        if (keys.length === 0) {
          this.log.warn(`Eingang "${input.name}" hat keine gültige Taste.`);
          return;
        }
        await this.connection.sendKeys(keys);
      }
    }
  }

  remoteKey(value) {
    const RK = this.api.hap.Characteristic.RemoteKey;
    const map = {
      [RK.REWIND]: KEY.MEDIA_REWIND,
      [RK.FAST_FORWARD]: KEY.MEDIA_FAST_FORWARD,
      [RK.NEXT_TRACK]: KEY.CHANNEL_UP,
      [RK.PREVIOUS_TRACK]: KEY.CHANNEL_DOWN,
      [RK.ARROW_UP]: KEY.DPAD_UP,
      [RK.ARROW_DOWN]: KEY.DPAD_DOWN,
      [RK.ARROW_LEFT]: KEY.DPAD_LEFT,
      [RK.ARROW_RIGHT]: KEY.DPAD_RIGHT,
      [RK.SELECT]: KEY.DPAD_CENTER,
      [RK.BACK]: KEY.BACK,
      [RK.EXIT]: KEY.HOME,
      [RK.PLAY_PAUSE]: KEY.MEDIA_PLAY_PAUSE,
      [RK.INFORMATION]: this.infoKey,
    };
    const code = map[value];
    if (code !== undefined) this.connection.sendKey(code);
  }
}

module.exports = { QuicklinePlatform, PLATFORM_NAME, PLUGIN_NAME };
