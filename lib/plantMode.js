'use strict';

// Pure logica voor de systeemstand (PlantMode), los van Homey testbaar.
//
// PlantMode is de stand van de hele installatie (zone 0), ZoneMode die van de
// thermostaat in een zone. Codes uit fustom/python-ariston-api (const.py).
// Welke codes een toestel kent staat per toestel in PlantMode.options.

const { findItem } = require('./aristonClient');

const PLANT_MODES = {
  0: 'summer',
  1: 'winter',
  2: 'heating_only',
  3: 'cooling',
  4: 'cooling_only',
  5: 'off',
  6: 'holiday',
};

// De stand die nu actief is, of null als die ontbreekt of onbekend is.
function plantModeFromData(data) {
  const item = findItem(data, 'PlantMode');
  if (!item || item.value === null || item.value === undefined) return null;
  return PLANT_MODES[Number(item.value)] || null;
}

// De standen die dit toestel aanbiedt. De actieve stand hoort er altijd bij,
// anders kan Homey hem niet tonen.
function offeredPlantModes(data) {
  const item = findItem(data, 'PlantMode');
  if (!item || !Array.isArray(item.options)) return [];
  const active = plantModeFromData(data);
  return Object.entries(PLANT_MODES)
    .filter(([code, id]) => item.options.map(Number).includes(Number(code)) || id === active)
    .map(([, id]) => id);
}

// De code om te schrijven. Gooit een fout als dat niet kan of niet mag, zodat er
// nooit een code naar de cloud gaat die het toestel zelf niet aanbiedt.
function plantModeCode(data, id) {
  if (id === 'holiday') {
    throw new Error('Vakantie stel je in via de app van de fabrikant, die vraagt ook een einddatum.');
  }
  const entry = Object.entries(PLANT_MODES).find(([, mode]) => mode === id);
  if (!entry) throw new Error(`Onbekende systeemstand: ${id}`);

  const item = findItem(data, 'PlantMode');
  if (!item) {
    throw new Error('De systeemstand is nog niet bekend, probeer het na de volgende verversing opnieuw.');
  }
  const code = Number(entry[0]);
  if (!(item.options || []).map(Number).includes(code)) {
    throw new Error('Dit toestel kent deze systeemstand niet.');
  }
  return code;
}

module.exports = { offeredPlantModes, plantModeCode, plantModeFromData };
