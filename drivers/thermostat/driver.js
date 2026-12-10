'use strict';

// Driver voor de Ariston NET / ATAG Zone / Chaffoteaux / ELCO
// boiler/thermostaat.
//
// Pairing gebruikt de ingebouwde schermen van Homey: login_credentials
// voor e-mail en wachtwoord, daarna list_devices en add_devices. Er zijn
// dus geen eigen HTML-pagina's meer; die gaven problemen en zijn hier ook
// niet nodig. Credentials komen alleen in het device-object ("store"),
// nooit in "data" (dat wordt door de API van het apparaat geexposeerd).
//
// Het merk wordt niet aan de gebruiker gevraagd. De ingebouwde
// inlogpagina heeft daar geen veld voor, en de gebruiker weet meestal
// niet welke portal achter zijn account zit. We proberen de merken
// daarom op volgorde tot er een inlogt.
//
// Deze merken delen hetzelfde remotethermo cloudplatform (bevestigd in
// NOTES.md voor Ariston/ATAG: zelfde account, byte-identieke data via
// beide portals), alleen de merk-portal (domeinnaam) verschilt. Het
// gekozen merk wordt daarom ook in de device store bewaard, zodat
// device.js steeds de juiste base-URL gebruikt.

const Homey = require('homey');
const { buildZoneDevices } = require('../../lib/zones');
const { zoekAccount } = require('../../lib/pairing');
const {
  BRANDS,
  DEFAULT_BRAND_ID,
  AristonClient,
  getBrand,
} = require('../../lib/aristonClient');

class AristonThermostatDriver extends Homey.Driver {
  async onInit() {
    this.log('AristonThermostatDriver initialized');
  }

  async onPair(session) {
    const pairState = {
      username: '',
      password: '',
      brandId: DEFAULT_BRAND_ID,
      plants: [],
      client: null,
    };

    // Probeer de merken op volgorde; het merk dat inlogt wint. Het
    // standaardmerk gaat voorop, dat scheelt de meeste gebruikers drie
    // mislukte pogingen.
    const merkVolgorde = [
      getBrand(DEFAULT_BRAND_ID),
      ...BRANDS.filter((b) => b.id !== DEFAULT_BRAND_ID),
    ];

    session.setHandler('login', async (data) => {
      const username = ((data && data.username) || '').trim();
      const password = (data && data.password) || '';

      if (!username || !password) {
        throw new Error(this.homey.__('errors.empty_fields'));
      }

      const result = await zoekAccount({
        brands: merkVolgorde,
        makeClient: (brand) => new AristonClient(username, password, brand.apiUrl),
        log: (msg) => this.log(msg),
      });

      if (result.status === 'ok') {
        pairState.username = username;
        pairState.password = password;
        pairState.brandId = result.brand.id;
        pairState.plants = result.plants;
        pairState.client = result.client;
        return true;
      }
      if (result.status === 'geen_installaties') {
        throw new Error(this.homey.__(result.velis > 0 ? 'errors.water_heater_only' : 'errors.no_plants'));
      }
      if (result.status === 'verbinding') {
        throw new Error(this.homey.__('errors.connection', { message: result.error.message }));
      }
      return false;
    });

    session.setHandler('list_devices', async () => {
      const devices = await Promise.all(pairState.plants.map(async (plant) => {
        const store = {
          username: pairState.username,
          password: pairState.password,
          brand_id: pairState.brandId,
        };
        try {
          const features = await pairState.client.getFeatures(plant.gw);
          return buildZoneDevices(plant, features, store);
        } catch (err) {
          this.log(`Features niet op te halen voor ${plant.gw}: ${err.message}`);
          return buildZoneDevices(plant, null, store);
        }
      }));
      const lijst = devices.flat();
      this.log(`Pairing: ${lijst.length} apparaat/apparaten aangeboden`);
      return lijst;
    });
  }

}

module.exports = AristonThermostatDriver;
