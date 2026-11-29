const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const {runInNewContext} = require('node:vm');

const source = readFileSync(join(__dirname, '..', 'revision-iphone.user.js'), 'utf8');
const start = source.indexOf('  const calcStandbyDelay = ');
const end = source.indexOf('  function isCalculatorTouch(', start);
assert.ok(start >= 0 && end > start, 'Le bloc de veille du script doit être présent.');
const standbySource = source.slice(start, end);

function calculator(testContext) {
  testContext.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 0});
  const frames = new Map();
  const attributes = new Map();
  const wake = Object.assign(new EventTarget(), {hidden: true});
  const window = Object.assign(new EventTarget(), {setTimeout, clearTimeout});
  const document = Object.assign(new EventTarget(), {hidden: false});
  let nextFrameId = 0;

  const arm = runInNewContext(`${standbySource}\narmCalculatorStandby;`, {
    app: {hidden: false},
    calculatorView: {hidden: false},
    calibrationForm: {hidden: true},
    calcWake: wake,
    calcEdit: {focus: () => assert.fail('Un appui tactile doit laisser le clavier fermé.')},
    expression: {blur() {}},
    screen: new EventTarget(),
    display: {
      setAttribute: attributes.set.bind(attributes),
      removeAttribute: attributes.delete.bind(attributes),
    },
    document,
    window,
    performance: {now: () => Date.now()},
    requestAnimationFrame(callback) {
      const id = ++nextFrameId;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame: id => frames.delete(id),
  });

  function paint() {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback();
  }

  function tap() {
    const click = new Event('click');
    Object.defineProperty(click, 'detail', {value: 1});
    wake.dispatchEvent(click);
  }

  function assertAsleep(asleep) {
    assert.equal(wake.hidden, !asleep);
    assert.equal(attributes.has('data-calc-standby'), asleep);
  }

  return {arm, paint, tap, assertAsleep, document};
}

test('le réveil relance les dix secondes même sans nouvelle image', context => {
  const {arm, paint, tap, assertAsleep} = calculator(context);
  const advance = ms => context.mock.timers.tick(ms);

  advance(60_000);
  assertAsleep(false);
  arm();
  advance(10_000);
  assertAsleep(false);
  paint();
  paint();

  // Aucune image n’est servie après le premier affichage du retour.
  for (let cycle = 0; cycle < 10; cycle++) {
    advance(9_999);
    assertAsleep(false);
    advance(1);
    assertAsleep(true);
    tap();
    assertAsleep(true);
    advance(150);
    tap();
    assertAsleep(false);
  }

  advance(10_000);
  assertAsleep(true);
});

test('mettre la page en arrière-plan annule le délai qui suit le réveil', context => {
  const {arm, paint, tap, assertAsleep, document} = calculator(context);
  const advance = ms => context.mock.timers.tick(ms);
  arm();
  paint();
  paint();
  advance(10_000);
  assertAsleep(true);
  tap();
  advance(150);
  tap();
  assertAsleep(false);

  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  advance(30_000);
  assertAsleep(false);
});
