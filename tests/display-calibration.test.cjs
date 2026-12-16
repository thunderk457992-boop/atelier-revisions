const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');

const source = readFileSync(join(__dirname, '..', 'revision-iphone.user.js'), 'utf8');
const metaSource = readFileSync(join(__dirname, '..', 'revision-iphone.meta.js'), 'utf8');
const slice = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));

const layoutCode = slice('  function displayLayout(', '  function queueResize(');
const layout = new Function('logicalWidth', 'logicalHeight', `${layoutCode}\nreturn displayLayout;`)(320, 240);

const {execFileSync} = require('node:child_process');
const constantsCode = slice('  const target = {', '  const storageKey');
const preferencesCode = slice('  function migrateDisplaySize(', '  savePreferences();\n');
const within = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
const chapters = new Map([['logarithmes', {}]]);
const mainKey = 'atelier-revisions-iphone.v1';
const displayKey = 'atelier-revisions-iphone.display.v3';

function memoryStorage(entries = {}) {
  const data = new Map(Object.entries(entries).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    json: key => data.has(key) ? JSON.parse(data.get(key)) : null,
  };
}
// Exécute le chargement puis l’enregistrement initial de la version 1.2.6.48.
function run48(storage) {
  return new Function('localStorage', 'storageKey', 'within', 'logicalWidth', 'logicalHeight', 'mathDemoChapters',
    `${constantsCode}\n${preferencesCode}\nsavePreferences();\nreturn {preferences: settings, defaults};`)(
    storage, mainKey, within, 320, 240, chapters);
}
function read(saved) {
  return run48(memoryStorage(saved === null ? {} : {[mainKey]: saved}));
}
// Code de chargement réel de la 1.2.6.47, lu dans l’historique git.
const source47 = execFileSync('git', ['show', '56f7bb5:revision-iphone.user.js'], {cwd: join(__dirname, '..'), encoding: 'utf8'});
function run47(storage) {
  const part = (from, to) => source47.slice(source47.indexOf(from), source47.indexOf(to));
  return new Function('localStorage', 'storageKey', 'within', 'logicalWidth', 'logicalHeight', 'mathDemoChapters',
    `${part('  const target = {', '  const storageKey')}\n${part('  function loadPreferences()', '  const constants =')}\nreturn settings;`)(
    storage, mainKey, within, 320, 240, chapters);
}
const iPhone17PixelsPerMillimeter = 460 / 3 / 25.4;
const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);

test('valeurs par défaut : 57 mm de large sur iPhone 17, ratio 4:3 exact', () => {
  const {defaults} = read(null);
  assert.equal(defaults.width, 344);
  assert.equal(defaults.height, 258);
  assert.equal(defaults.targetWidth, 57);
  assert.equal(defaults.displaySizing, 3);
  close(defaults.width / iPhone17PixelsPerMillimeter, 57, 0.05);
  close(defaults.height / iPhone17PixelsPerMillimeter, 42.75, 0.05);
  close(defaults.width / defaults.height, 4 / 3);
});

test('mise à l’échelle uniforme dans les limites visibles', () => {
  for (const preferredWidth of [344, 408, 1600])
    for (const [w, h] of [[402, 874], [402, 600], [874, 330], [375, 220], [320, 180], [80, 60]])
      for (const [offsetX, offsetY] of [[0, 0], [-1200, 0], [1200, 1200]]) {
        const r = layout({width: preferredWidth, offsetX, offsetY}, w, h);
        close(r.width / r.height, 4 / 3, 1e-10);
        close(r.width, 320 * r.scale);
        assert.ok(r.left >= 0 && r.top >= 0 && r.left + r.width <= w + 1e-9 && r.top + r.height <= h + 1e-9);
      }
});

test('iPhone 17 en portrait : le cadre par défaut n’est pas réduit', () => {
  const r = layout({width: 344, offsetX: 0, offsetY: 0}, 402, 700);
  close(r.scale, 344 / 320);
  close(r.width, 344);
  close(r.height, 258);
  close(r.left, 29);
});

test('migration depuis 1.2.6.46–1.2.6.47', () => {
  const base = {displaySizing: 2, height: 306, offsetX: 12, offsetY: 30, unit: 'DEG',
    history: [{expression: '2+2', value: 4}], mathDemoOptedOut: true, mathDemoChapter: 'logarithmes'};
  const untouched = read({...base, width: 408, targetWidth: 68}).preferences;
  assert.equal(untouched.width, 344);
  assert.equal(untouched.height, 258);
  assert.equal(untouched.targetWidth, 57);
  assert.equal(untouched.offsetX, 12);
  assert.equal(untouched.offsetY, 30);
  assert.equal(untouched.unit, 'DEG');
  assert.equal(untouched.history[0].value, 4);
  assert.equal(untouched.mathDemoEnabled, false);

  const calibrated = read({...base, width: 420, targetWidth: 68}).preferences;
  close(calibrated.width, 420 * 57 / 68);
  close(calibrated.height, calibrated.width * 3 / 4);
  assert.equal(calibrated.targetWidth, 57);

  const customTarget = read({...base, width: 370, targetWidth: 62}).preferences;
  assert.equal(customTarget.width, 370);
  assert.equal(customTarget.targetWidth, 62);
});

test('migration depuis 1.2.6.45 et antérieures', () => {
  const defaultsOld = read({width: 342, height: 258, unit: 'RAD'}).preferences;
  assert.equal(defaultsOld.width, 344);
  const calibratedOld = read({width: 350, height: 270}).preferences;
  assert.equal(calibratedOld.width, 350);
  assert.equal(calibratedOld.height, 262.5);
  assert.equal(calibratedOld.targetWidth, 57);
  assert.equal(calibratedOld.offsetX, 0);
});

test('aller-retour 1.2.6.45 → 1.2.6.46 → 1.2.6.48', () => {
  // La 1.2.6.46 multipliait par 68/57 ; la 1.2.6.48 divise par ce même rapport.
  const width = 350 * 68 / 57;
  close(read({displaySizing: 2, width, targetWidth: 68}).preferences.width, 350, 1e-9);
});

test('les réglages au format actuel sont stables et les valeurs invalides retombent sur les défauts', () => {
  const first = read({displaySizing: 3, width: 360, targetWidth: 57, offsetX: -5, offsetY: 8}).preferences;
  const second = read({...first, mathDemoOptedOut: !first.mathDemoEnabled}).preferences;
  assert.deepEqual(second, first);
  assert.equal(read(null).preferences.width, 344);
  assert.equal(read({width: 'bad'}).preferences.width, 344);
  assert.equal(read({width: 2000, displaySizing: 3}).preferences.width, 344);
  assert.equal(read({width: 1500}).preferences.height, 1125);
});

test('retour à la 1.2.6.47 : sa taille d’origine est intacte, le reste suit', () => {
  for (const original of [
    {width: 408, height: 306, displaySizing: 2, targetWidth: 68, offsetX: 0, offsetY: 0},
    {width: 420, height: 315, displaySizing: 2, targetWidth: 68, offsetX: 10, offsetY: 20},
    {width: 370, height: 277.5, displaySizing: 2, targetWidth: 62, offsetX: -4, offsetY: 6},
  ]) {
    const storage = memoryStorage({[mainKey]: {...original, unit: 'RAD', history: [], mathDemoOptedOut: false,
      mathDemoChapter: 'logarithmes'}});
    const before = run47(memoryStorage({[mainKey]: storage.json(mainKey)}));
    const settings48 = run48(storage).preferences;
    assert.equal(settings48.displaySizing, 3);
    // Utilisation de la 1.2.6.48 : nouveau calcul, unité changée.
    const stored = storage.json(mainKey);
    storage.setItem(mainKey, JSON.stringify({...stored, unit: 'DEG', history: [{expression: '1+1', value: 2}]}));
    const after = run47(storage);
    for (const key of ['width', 'height', 'targetWidth', 'offsetX', 'offsetY']) assert.equal(after[key], before[key], key);
    assert.equal(after.unit, 'DEG');
    assert.equal(after.history[0].value, 2);
  }
});

test('retour à la 1.2.6.48 : son calibrage est gardé, sauf si la 1.2.6.47 a été recalibrée', () => {
  const storage = memoryStorage({[mainKey]: {width: 408, height: 306, displaySizing: 2, targetWidth: 68}});
  run48(storage);
  storage.setItem(displayKey, JSON.stringify({...storage.json(displayKey), width: 360, height: 270}));
  run47(storage); // simple lancement de la 1.2.6.47, sans recalibrage
  assert.equal(run48(storage).preferences.width, 360);
  const main = storage.json(mainKey);
  storage.setItem(mainKey, JSON.stringify({...main, width: 420, height: 315})); // recalibrage en 1.2.6.47
  run47(storage);
  assert.equal(run48(storage).preferences.width, 420 * 57 / 68);
});

test('versions et URL de mise à jour cohérentes', () => {
  const header = text => text.slice(text.indexOf('// ==UserScript=='), text.indexOf('// ==/UserScript==') + 18);
  assert.equal(header(source), header(metaSource));
  const version = /@version\s+(\S+)/u.exec(metaSource)[1];
  assert.equal(version, '1.2.6.48');
  assert.ok(source.includes(`const atelierVersion = '${version}';`));
  const base = 'https://raw.githubusercontent.com/thunderk457992-boop/atelier-revisions/main/';
  assert.match(metaSource, new RegExp(`@updateURL\\s+${base}revision-iphone\\.meta\\.js\\n`, 'u'));
  assert.match(metaSource, new RegExp(`@downloadURL\\s+${base}revision-iphone\\.user\\.js\\n`, 'u'));
});
