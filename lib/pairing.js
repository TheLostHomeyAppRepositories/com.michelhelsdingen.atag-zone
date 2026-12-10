'use strict';

// Zoekt bij het koppelen het merk-portal waar het account inlogt, en logt
// elke poging. Voorheen kwam alleen een geslaagde login in het log, zodat
// een diagnoserapport van een gebruiker bij wie het koppelen mislukte niets
// liet zien. Wachtwoorden en e-mailadressen komen nooit in het log.

const { AristonAuthError, AristonConnectionError } = require('./aristonClient');

// Velis- en Lydos-boilers staan niet onder remote/plants maar onder
// velis/plants. Die ondersteunt de app niet; we tellen ze alleen om de
// gebruiker een duidelijke melding te kunnen geven.
async function telVelisPlants(client) {
  try {
    const result = await client._request('GET', 'velis/plants');
    return Array.isArray(result) ? result.length : 0;
  } catch (err) {
    return 0;
  }
}

async function zoekAccount({ brands, makeClient, log }) {
  let verbindingsfout = null;

  for (const brand of brands) {
    const client = makeClient(brand);
    try {
      await client.login();
    } catch (err) {
      if (err instanceof AristonAuthError) {
        log(`Pairing: ${brand.name} weigert de login`);
        continue;
      }
      if (err instanceof AristonConnectionError) {
        log(`Pairing: ${brand.name} niet bereikbaar: ${err.message}`);
        verbindingsfout = err;
        continue;
      }
      log(`Pairing: ${brand.name} onverwachte fout bij inloggen: ${err.message}`);
      throw err;
    }

    let plants;
    try {
      plants = (await client.getPlants()) || [];
    } catch (err) {
      log(`Pairing: ${brand.name} ingelogd, maar installaties ophalen mislukt: ${err.message}`);
      throw err;
    }

    if (plants.length === 0) {
      const velis = await telVelisPlants(client);
      log(`Pairing: ${brand.name} ingelogd, 0 installaties (Velis/Lydos-boilers: ${velis})`);
      return { status: 'geen_installaties', brand, velis };
    }

    log(`Pairing: ${brand.name} ingelogd, ${plants.length} installatie(s) gevonden`);
    return { status: 'ok', brand, plants, client };
  }

  if (verbindingsfout) {
    return { status: 'verbinding', error: verbindingsfout };
  }
  log('Pairing: geen enkel portal accepteert deze inloggegevens');
  return { status: 'auth' };
}

module.exports = { zoekAccount };
