export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_PROJECTS = 1000;
const MAX_CIRCUITS = 1000;
const MAX_MATERIALS = 5000;
const MAX_HISTORY = 10000;
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const SUPPORTED_CURRENCIES = new Set(['ARS', 'USD', 'EUR', 'CLP', 'UYU']);
const ALLOWED_ROOT = new Set(['schema', 'exportedAt', 'projects', 'profile']);
const ALLOWED_PROJECT = new Set(['id', 'name', 'client', 'siteAddress', 'notes', 'createdAt', 'updatedAt', 'engineVersion', 'normativeProfileSnapshot', 'circuits', 'materials', 'quote', 'history']);
const ALLOWED_CIRCUIT = new Set(['id', 'name', 'system', 'activePowerW', 'voltageV', 'powerFactor', 'efficiency', 'lengthM', 'conductorMaterial', 'resistanceOhmPerKm', 'reactanceOhmPerKm', 'loadedConductors', 'ampacityTable', 'correctionFactors', 'voltageDropLimitPercent', 'protectionRatingsA', 'calculationSnapshot', 'dataSource']);
const ALLOWED_MATERIAL = new Set(['id', 'code', 'description', 'category', 'unit', 'brand', 'supplier', 'unitPriceCents', 'currency', 'updatedAt', 'quantity', 'quantitySource', 'adjustmentReason', 'quantityAdjustmentReason', 'priceProvenance', 'source']);
const ALLOWED_QUOTE = new Set(['currency', 'discountPercent', 'taxPercent', 'marginPercent', 'laborCents', 'additionalCents', 'terms', 'validity', 'notes', 'versions']);
const ALLOWED_VERSION = new Set(['id', 'issuedAt', 'currency', 'lines', 'items', 'totals', 'terms', 'validity', 'notes', 'project', 'profile']);
const ALLOWED_PROFILE = new Set(['company', 'contact', 'email', 'phone', 'license', 'currency']);
const ALLOWED_CALC = new Set(['engineVersion', 'status', 'errors', 'warnings', 'missing', 'checks', 'formulas', 'inputs', 'currentA', 'apparentVA', 'reactiveVar', 'activeW', 'voltageDrop', 'correctionFactorTotal', 'sectionCandidate', 'protectionCandidateA', 'normativeProfile']);
const ALLOWED_CHECK = new Set(['id', 'label', 'passed', 'detail']);
const ALLOWED_DROP = new Set(['volts', 'percent', 'referenceVoltageV', 'model', 'resistanceOhmPerKm', 'reactanceOhmPerKm']);
const ALLOWED_SECTION = new Set(['sectionMm2', 'baseIzA', 'correctedIzA']);
const ALLOWED_TOTALS = new Set(['currency', 'items', 'materialsCents', 'laborCents', 'additionalCents', 'subtotalCents', 'discountPercent', 'discountCents', 'marginPercent', 'marginCents', 'taxPercent', 'taxCents', 'totalCents']);
const ALLOWED_LINE = new Set(['id', 'description', 'quantity', 'unit', 'unitPriceCents', 'lineCents', 'currency']);

function fail(path, reason) { throw new TypeError(`Importación inválida en ${path}: ${reason}. No se modificaron los datos locales.`); }
function record(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) fail(path, 'se esperaba un objeto');
  return value;
}
function allowedKeys(value, allow, path) {
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) fail(`${path}.${key}`, 'clave no permitida');
    if (!allow.has(key)) fail(`${path}.${key}`, 'campo no reconocido para el esquema v1');
  }
}
function stringField(value, key, path, max, required = false) {
  if (!(key in value)) { if (required) fail(`${path}.${key}`, 'campo obligatorio'); return; }
  if (typeof value[key] !== 'string' || value[key].length > max || (required && !value[key].trim())) fail(`${path}.${key}`, `debe ser texto${required ? ' no vacío' : ''} de hasta ${max} caracteres`);
}
function numberField(value, key, path, { min = -1e15, max = 1e15, nullable = false, required = false, integer = false } = {}) {
  if (!(key in value)) { if (required) fail(`${path}.${key}`, 'campo obligatorio'); return; }
  const n = value[key];
  if (nullable && n === null) return;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) fail(`${path}.${key}`, `valor numérico fuera de rango (${min} a ${max})`);
}
function arrayField(value, key, path, max) {
  if (!(key in value)) return undefined;
  if (!Array.isArray(value[key]) || value[key].length > max) fail(`${path}.${key}`, `se esperaba una lista de hasta ${max} elementos`);
  return value[key];
}
function currencyField(value, key, path) {
  if (!(key in value) || value[key] == null) return;
  if (typeof value[key] !== 'string' || !SUPPORTED_CURRENCIES.has(value[key].toUpperCase())) fail(`${path}.${key}`, 'código de moneda no admitido');
}
function dateField(value, key, path) {
  if (!(key in value) || value[key] == null || value[key] === '') return;
  if (typeof value[key] !== 'string' || value[key].length > 40 || !Number.isFinite(Date.parse(value[key]))) fail(`${path}.${key}`, 'fecha inválida');
}
function trimLegacyNestedCalculationSnapshots(project) {
  if (!project || typeof project !== 'object' || !Array.isArray(project.circuits)) return;
  for (const circuit of project.circuits) {
    const inputs = circuit?.calculationSnapshot?.inputs;
    if (inputs && typeof inputs === 'object' && !Array.isArray(inputs) && Object.hasOwn(inputs, 'calculationSnapshot')) delete inputs.calculationSnapshot;
  }
}
function stringList(value, key, path) {
  const items = arrayField(value, key, path, 10000);
  if (items) items.forEach((item, index) => { if (typeof item !== 'string' || item.length > 5000) fail(`${path}.${key}[${index}]`, 'se esperaba texto breve'); });
}
function validateQuoteLine(line, path) {
  record(line, path); allowedKeys(line, ALLOWED_LINE, path);
  if ('id' in line) stringField(line, 'id', path, 200);
  stringField(line, 'description', path, 1000, true); stringField(line, 'unit', path, 200, true);
  numberField(line, 'quantity', path, { min: 0, max: 1e12, required: true });
  numberField(line, 'unitPriceCents', path, { min: 0, max: 1e12, required: true });
  numberField(line, 'lineCents', path, { min: 0, max: 1e15, required: true });
  currencyField(line, 'currency', path);
}
function validateQuoteTotals(totals, path, versionCurrency) {
  record(totals, path); allowedKeys(totals, ALLOWED_TOTALS, path); currencyField(totals, 'currency', path);
  if (!Array.isArray(totals.items) || totals.items.length > MAX_MATERIALS) fail(`${path}.items`, 'se esperaba una lista de líneas comerciales');
  if (versionCurrency && totals.currency && versionCurrency.toUpperCase() !== totals.currency.toUpperCase()) fail(path, 'moneda del snapshot inconsistente');
  totals.items.forEach((line, index) => {
    const linePath = `${path}.items[${index}]`; validateQuoteLine(line, linePath);
    if (line.currency && totals.currency && line.currency.toUpperCase() !== totals.currency.toUpperCase()) fail(linePath, 'moneda del ítem distinta al presupuesto');
  });
  for (const key of ['materialsCents', 'laborCents', 'additionalCents', 'subtotalCents', 'discountCents', 'marginCents', 'taxCents', 'totalCents']) numberField(totals, key, path, { min: 0, max: 1e15, required: true });
  for (const key of ['discountPercent', 'marginPercent', 'taxPercent']) numberField(totals, key, path, { min: 0, max: key === 'marginPercent' ? 1000 : 100, required: true });
}
function validateCalculationSnapshot(snapshot, path) {
  if (snapshot == null) return;
  record(snapshot, path); allowedKeys(snapshot, ALLOWED_CALC, path);
  stringField(snapshot, 'engineVersion', path, 80, true); stringField(snapshot, 'status', path, 30, true);
  if (!['INCOMPLETO', 'NO CONFORME', 'ADVERTENCIA', 'VALIDADO'].includes(snapshot.status)) fail(`${path}.status`, 'estado de cálculo inválido');
  for (const key of ['errors', 'warnings', 'missing', 'formulas']) stringList(snapshot, key, path);
  if (!Array.isArray(snapshot.checks) || snapshot.checks.length > 10000) fail(`${path}.checks`, 'se esperaba una lista de comprobaciones');
  snapshot.checks.forEach((check, index) => {
    const cp = `${path}.checks[${index}]`; record(check, cp); allowedKeys(check, ALLOWED_CHECK, cp);
    stringField(check, 'id', cp, 80, true); stringField(check, 'label', cp, 500, true); stringField(check, 'detail', cp, 5000, true);
    if (typeof check.passed !== 'boolean') fail(`${cp}.passed`, 'se esperaba un booleano');
  });
  if ('inputs' in snapshot) validateSafeTree(snapshot.inputs, `${path}.inputs`);
  for (const key of ['currentA', 'apparentVA', 'reactiveVar', 'activeW', 'correctionFactorTotal', 'protectionCandidateA']) numberField(snapshot, key, path, { min: 0, max: 1e15, nullable: true });
  if ('voltageDrop' in snapshot && snapshot.voltageDrop !== null) {
    const dp = `${path}.voltageDrop`; const drop = record(snapshot.voltageDrop, dp); allowedKeys(drop, ALLOWED_DROP, dp);
    for (const key of ['volts', 'percent', 'referenceVoltageV', 'resistanceOhmPerKm', 'reactanceOhmPerKm']) numberField(drop, key, dp, { min: 0, max: 1e15, nullable: true });
    stringField(drop, 'model', dp, 200, true);
  }
  if ('sectionCandidate' in snapshot && snapshot.sectionCandidate !== null) {
    const sp = `${path}.sectionCandidate`; const section = record(snapshot.sectionCandidate, sp); allowedKeys(section, ALLOWED_SECTION, sp);
    for (const key of ['sectionMm2', 'baseIzA', 'correctedIzA']) numberField(section, key, sp, { min: Number.MIN_VALUE, max: 1e15, required: true });
  }
  if ('normativeProfile' in snapshot && snapshot.normativeProfile !== null) validateSafeTree(snapshot.normativeProfile, `${path}.normativeProfile`);
}
function validateSafeTree(value, path = '$', depth = 0, budget = { nodes: 0 }) {
  budget.nodes += 1;
  if (budget.nodes > 100000 || depth > 16) fail(path, 'estructura demasiado grande o anidada');
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'string') { if (value.length > 100000) fail(path, 'texto demasiado largo'); return; }
  if (typeof value === 'number') { if (!Number.isFinite(value) || Math.abs(value) > 1e15) fail(path, 'número no finito o fuera de rango'); return; }
  if (Array.isArray(value)) {
    if (value.length > 10000) fail(path, 'lista demasiado grande');
    value.forEach((item, index) => validateSafeTree(item, `${path}[${index}]`, depth + 1, budget));
    return;
  }
  const obj = record(value, path);
  if (Object.keys(obj).length > 128) fail(path, 'demasiadas propiedades');
  for (const [key, child] of Object.entries(obj)) {
    if (FORBIDDEN_KEYS.has(key)) fail(`${path}.${key}`, 'clave no permitida');
    validateSafeTree(child, `${path}.${key}`, depth + 1, budget);
  }
}

function validateProfile(profile, path = '$.profile') {
  if (profile == null) return;
  record(profile, path); allowedKeys(profile, ALLOWED_PROFILE, path);
  for (const key of ['company', 'contact', 'email', 'phone', 'license']) stringField(profile, key, path, key === 'license' ? 80 : key === 'email' ? 254 : 120);
  currencyField(profile, 'currency', path);
}
function validateProject(project, index) {
  const path = `$.projects[${index}]`;
  record(project, path); allowedKeys(project, ALLOWED_PROJECT, path);
  stringField(project, 'id', path, 200, true); stringField(project, 'name', path, 120, true);
  stringField(project, 'client', path, 120); stringField(project, 'siteAddress', path, 200); stringField(project, 'notes', path, 1500);
  stringField(project, 'engineVersion', path, 80); dateField(project, 'createdAt', path); dateField(project, 'updatedAt', path);
  const circuits = arrayField(project, 'circuits', path, MAX_CIRCUITS) || [];
  circuits.forEach((circuit, ci) => {
    const cp = `${path}.circuits[${ci}]`; record(circuit, cp); allowedKeys(circuit, ALLOWED_CIRCUIT, cp);
    stringField(circuit, 'id', cp, 200, true); stringField(circuit, 'name', cp, 100, true);
    stringField(circuit, 'system', cp, 10, true);
    if (!['single', 'three'].includes(circuit.system)) fail(`${cp}.system`, 'sistema eléctrico inválido');
    numberField(circuit, 'activePowerW', cp, { min: 0.01, max: 1e12, required: true });
    numberField(circuit, 'voltageV', cp, { min: 1, max: 1e12, required: true });
    for (const key of ['resistanceOhmPerKm', 'reactanceOhmPerKm']) numberField(circuit, key, cp, { min: 0, max: 1e9, nullable: true });
    numberField(circuit, 'loadedConductors', cp, { min: 1, max: 30, required: true, integer: true });
    numberField(circuit, 'voltageDropLimitPercent', cp, { min: Number.MIN_VALUE, max: 10000, nullable: true });
    numberField(circuit, 'lengthM', cp, { min: 0, max: 1e9, nullable: true });
    numberField(circuit, 'efficiency', cp, { min: Number.MIN_VALUE, max: 1, nullable: true });
    numberField(circuit, 'powerFactor', cp, { min: 0.01, max: 1, required: true });
    stringField(circuit, 'conductorMaterial', cp, 20, true);
    if (!['copper', 'aluminium'].includes(circuit.conductorMaterial)) fail(`${cp}.conductorMaterial`, 'material de conductor inválido');
    if ('calculationSnapshot' in circuit) validateCalculationSnapshot(circuit.calculationSnapshot, `${cp}.calculationSnapshot`);
    for (const key of ['correctionFactors', 'protectionRatingsA']) {
      const list = arrayField(circuit, key, cp, 1000) || [];
      list.forEach((n, ni) => { if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 || (key === 'correctionFactors' && n > 1)) fail(`${cp}.${key}[${ni}]`, 'valor de lista inválido'); });
    }
    const table = arrayField(circuit, 'ampacityTable', cp, 1000) || [];
    table.forEach((row, ri) => { const rp = `${cp}.ampacityTable[${ri}]`; record(row, rp); allowedKeys(row, new Set(['sectionMm2', 'ampacityA']), rp); numberField(row, 'sectionMm2', rp, { min: Number.MIN_VALUE }); numberField(row, 'ampacityA', rp, { min: Number.MIN_VALUE }); });
  });
  const materials = arrayField(project, 'materials', path, MAX_MATERIALS) || [];
  const quoteCurrency = project.quote?.currency ? String(project.quote.currency).toUpperCase() : null;
  let materialCurrency = null;
  materials.forEach((material, mi) => {
    const mp = `${path}.materials[${mi}]`; record(material, mp); allowedKeys(material, ALLOWED_MATERIAL, mp);
    stringField(material, 'id', mp, 200, true); stringField(material, 'description', mp, 1000, true);
    for (const key of ['code', 'category', 'unit', 'brand', 'supplier', 'quantitySource', 'adjustmentReason', 'quantityAdjustmentReason']) stringField(material, key, mp, key === 'adjustmentReason' || key === 'quantityAdjustmentReason' ? 500 : 200);
    numberField(material, 'quantity', mp, { min: 0 }); numberField(material, 'unitPriceCents', mp, { min: 0, max: 1e12 });
    currencyField(material, 'currency', mp); dateField(material, 'updatedAt', mp);
    if (material.currency) {
      const currentCurrency = String(material.currency).toUpperCase();
      if ((quoteCurrency && currentCurrency !== quoteCurrency) || (materialCurrency && currentCurrency !== materialCurrency)) fail(mp, 'mezcla monedas incompatibles');
      materialCurrency = currentCurrency;
    }
  });
  if ('quote' in project && project.quote != null) {
    const quote = record(project.quote, `${path}.quote`); allowedKeys(quote, ALLOWED_QUOTE, `${path}.quote`); currencyField(quote, 'currency', `${path}.quote`);
    for (const key of ['laborCents', 'additionalCents']) numberField(quote, key, `${path}.quote`, { min: 0, max: 1e12 });
    numberField(quote, 'discountPercent', `${path}.quote`, { min: 0, max: 100 });
    numberField(quote, 'taxPercent', `${path}.quote`, { min: 0, max: 100 });
    numberField(quote, 'marginPercent', `${path}.quote`, { min: 0, max: 1000 });
    for (const key of ['terms', 'validity', 'notes']) stringField(quote, key, `${path}.quote`, 5000);
    const versions = arrayField(quote, 'versions', `${path}.quote`, 2000) || [];
    versions.forEach((version, vi) => {
      const vp = `${path}.quote.versions[${vi}]`; record(version, vp); allowedKeys(version, ALLOWED_VERSION, vp);
      stringField(version, 'id', vp, 200, true); dateField(version, 'issuedAt', vp); currencyField(version, 'currency', vp);
      for (const key of ['terms', 'validity', 'notes']) stringField(version, key, vp, 5000);
      for (const key of ['lines', 'items']) { const rows = arrayField(version, key, vp, MAX_MATERIALS) || []; rows.forEach((row, ri) => validateQuoteLine(row, `${vp}.${key}[${ri}]`)); }
      if ('totals' in version) validateQuoteTotals(version.totals, `${vp}.totals`, version.currency);
      if ('project' in version) { const snapshot = record(version.project, `${vp}.project`); allowedKeys(snapshot, new Set(['name', 'client', 'siteAddress']), `${vp}.project`); for (const key of ['name', 'client', 'siteAddress']) stringField(snapshot, key, `${vp}.project`, 200); }
      if ('profile' in version) validateProfile(version.profile, `${vp}.profile`);
    });
  }
  const history = arrayField(project, 'history', path, MAX_HISTORY) || [];
  history.forEach((item, hi) => { const hp = `${path}.history[${hi}]`; record(item, hp); allowedKeys(item, new Set(['id', 'action', 'message', 'at']), hp); stringField(item, 'id', hp, 200, true); stringField(item, 'action', hp, 80, true); stringField(item, 'message', hp, 1000); dateField(item, 'at', hp); });
  if ('normativeProfileSnapshot' in project && project.normativeProfileSnapshot != null) validateSafeTree(project.normativeProfileSnapshot, `${path}.normativeProfileSnapshot`);
}

export function validateImportPayload(payload) {
  record(payload, '$');
  if (Array.isArray(payload.projects)) payload.projects.forEach(trimLegacyNestedCalculationSnapshots);
  validateSafeTree(payload);
  allowedKeys(payload, ALLOWED_ROOT, '$');
  if (payload.schema !== 'electropro-export/v1') fail('$.schema', 'versión de exportación no reconocida');
  if (!Array.isArray(payload.projects) || payload.projects.length > MAX_PROJECTS) fail('$.projects', `se esperaba una lista de hasta ${MAX_PROJECTS} proyectos`);
  dateField(payload, 'exportedAt', '$'); validateProfile(payload.profile);
  payload.projects.forEach(validateProject);
  return payload;
}

export function parseImportJson(text) {
  if (typeof text !== 'string') throw new TypeError('El archivo de importación debe ser texto JSON.');
  if (text.length > MAX_IMPORT_BYTES) throw new RangeError(`El archivo supera el límite de ${Math.floor(MAX_IMPORT_BYTES / 1024 / 1024)} MiB.`);
  if (new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES) throw new RangeError(`El archivo supera el límite de ${Math.floor(MAX_IMPORT_BYTES / 1024 / 1024)} MiB.`);
  let payload;
  try { payload = JSON.parse(text); } catch { throw new TypeError('El archivo no contiene JSON válido.'); }
  return validateImportPayload(payload);
}

export function validateStoredProject(project) {
  trimLegacyNestedCalculationSnapshots(project);
  validateSafeTree(project);
  validateProject(project, 0);
  return project;
}

export function validateStoredProfile(profile) {
  validateSafeTree(profile);
  validateProfile(profile);
  return profile;
}
