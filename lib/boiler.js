'use strict';

// Pure logica voor ketelstatus en feature-verversing, los van Homey testbaar.

const { findItem } = require('./aristonClient');

const FEATURES_MAX_AGE_MS = 6 * 60 * 60 * 1000;

function hasValue(item) {
  return Boolean(item) && item.value !== null && item.value !== undefined;
}

// IsFlameOn heeft voorrang. Een warmtepomp geeft die niet terug maar wel
// IsHeatingPumpOn (0/1): daar valt de status op terug. Geen van beide: null.
function boilerActiveFromData(data) {
  const flame = findItem(data, 'IsFlameOn');
  if (hasValue(flame)) return Boolean(flame.value);
  const pump = findItem(data, 'IsHeatingPumpOn');
  if (hasValue(pump)) return Boolean(pump.value);
  return null;
}

// Run listener van de trigger ariston_boiler_status_changed.
function boilerStateMatches(args, state) {
  return Boolean(args) && Boolean(state) && args.state === state.state;
}

// Features opnieuw ophalen als ze leeg zijn of ouder dan de maximumleeftijd.
function featuresNeedRefresh(features, fetchedAt, now) {
  if (!features || Object.keys(features).length === 0) return true;
  return now - (fetchedAt || 0) >= FEATURES_MAX_AGE_MS;
}

module.exports = {
  FEATURES_MAX_AGE_MS,
  boilerActiveFromData,
  boilerStateMatches,
  featuresNeedRefresh,
};
