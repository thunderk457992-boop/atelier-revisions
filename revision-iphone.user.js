// ==UserScript==
// @name         Atelier Révisions
// @namespace    local.atelier-revisions-iphone
// @version      1.2.6.11
// @description  Calculatrice de révision et mode ChatGPT pour Safari sur iPhone.
// @match        https://chatgpt.com/*
// @run-at       document-end
// @inject-into  content
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/thunderk457992-boop/atelier-revisions/main/revision-iphone.meta.js
// @downloadURL  https://raw.githubusercontent.com/thunderk457992-boop/atelier-revisions/main/revision-iphone.user.js
// ==/UserScript==

(() => {
  'use strict';

  if (window.top !== window.self || location.origin !== 'https://chatgpt.com' || !document.body) return;

  const tag = 'atelier-revisions-iphone';
  if (document.querySelector(tag)) return;

  const atelierVersion = '1.2.6.11';
  const logicalWidth = 320;
  const logicalHeight = 240;
  const caretSize = 10;
  const target = { width: 57, height: 43 };
  const defaults = { width: 342, height: 258, unit: 'RAD', history: [], mathDemoEnabled: true, mathDemoChapter: 'logarithmes' };
  const storageKey = 'atelier-revisions-iphone.v1';
  const activeAttribute = 'data-atelier-revisions-active';
  const shortcut = '#revision';
  const authenticationPage = () => /^\/(?:auth|login|logout|signup|sign-in|sign-up)(?:\/|$)/u.test(location.pathname);
  const viewport = window.visualViewport;
  const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const format = value => String(Number(value.toPrecision(11)));
  const fail = message => { throw new Error(message); };

  const mathDemoChapters = new Map([
    ['logarithmes', {label: 'Logarithmes népériens', operation: logarithmDemo}],
    ['exponentielles', {label: 'Exponentielles', operation: exponentialDemo}],
    ['fractions', {label: 'Fractions', operation: fractionDemo}],
    ['puissances', {label: 'Puissances', operation: powerDemo}],
    ['racines', {label: 'Racines carrées', operation: squareRootDemo}],
    ['suites', {label: 'Suites', operation: sequenceDemo}],
    ['trigonometrie', {label: 'Trigonométrie', operation: trigonometryDemo}],
    ['second-degre', {label: 'Équations du second degré', operation: quadraticDemo}],
  ]);

  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
      return {
        width: within(saved.width, 80, 1200) ? saved.width : defaults.width,
        height: within(saved.height, 80, 1200) ? saved.height : defaults.height,
        unit: saved.unit === 'DEG' ? 'DEG' : defaults.unit,
        history: Array.isArray(saved.history) ? saved.history.filter(row =>
          row && typeof row.expression === 'string' && Number.isFinite(row.value)).slice(0, 60) : [],
        mathDemoEnabled: saved.mathDemoOptedOut !== true,
        mathDemoChapter: mathDemoChapters.has(saved.mathDemoChapter) ? saved.mathDemoChapter : defaults.mathDemoChapter,
      };
    } catch {
      return { ...defaults, history: [] };
    }
  }

  const settings = loadPreferences();
  function savePreferences() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({...settings, mathDemoOptedOut: !settings.mathDemoEnabled}));
    } catch {
      // Le mode Révisions continue avec les réglages en mémoire.
    }
  }

  const constants = new Map([['pi', Math.PI], ['π', Math.PI], ['e', Math.E]]);
  const trigInput = value => settings.unit === 'DEG' ? value * Math.PI / 180 : value;
  const trigOutput = value => settings.unit === 'DEG' ? value * 180 / Math.PI : value;
  const functions = new Map(Object.entries({
    sin: value => Math.sin(trigInput(value)),
    cos: value => Math.cos(trigInput(value)),
    tan: value => {
      const angle = trigInput(value);
      return Math.abs(Math.cos(angle)) < 1e-14 ? NaN : Math.tan(angle);
    },
    asin: value => trigOutput(Math.asin(value)),
    acos: value => trigOutput(Math.acos(value)),
    atan: value => trigOutput(Math.atan(value)),
    sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs,
    floor: Math.floor, ceil: Math.ceil, round: Math.round,
  }));

  function compile(source, variables = []) {
    const expression = source.trim().replace(/[×÷−]/gu, mark => ({ '×': '*', '÷': '/', '−': '-' })[mark])
      .replace(/√/gu, 'sqrt').replace(/²/gu, '^2');
    if (!expression) fail('Saisissez une expression.');
    if (expression.length > 260) fail('Expression trop longue.');
    const lexer = /\s+|(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?|[a-z]+|π|[+*/^!()-]/iy;
    const tokens = [];
    while (lexer.lastIndex < expression.length) {
      const offset = lexer.lastIndex;
      const match = lexer.exec(expression);
      if (!match) fail(`Caractère inattendu à la position ${offset + 1}.`);
      if (match[0].trim()) tokens.push(match[0].toLowerCase());
    }
    let cursor = 0;
    const peek = () => tokens[cursor];
    function eat(mark) {
      if (peek() !== mark) return false;
      cursor++;
      return true;
    }
    function expect(mark) {
      if (!eat(mark)) fail(`Attendu « ${mark} ».`);
    }
    function primary() {
      if (eat('(')) {
        const inner = sum();
        expect(')');
        return inner;
      }
      const token = tokens[cursor++];
      if (!token) fail('Expression incomplète.');
      if (/^[\d.,]/u.test(token)) {
        const number = Number(token.replace(',', '.'));
        if (!Number.isFinite(number)) fail('Nombre hors limites.');
        return () => number;
      }
      if (constants.has(token)) return () => constants.get(token);
      if (variables.includes(token)) return scope => scope[token];
      if (!functions.has(token)) fail(`Élément inconnu « ${token} ».`);
      expect('(');
      const argument = sum();
      expect(')');
      const operation = functions.get(token);
      return scope => operation(argument(scope));
    }
    function power() {
      let base = primary();
      while (eat('!')) {
        const operand = base;
        base = scope => {
          const value = operand(scope);
          if (!Number.isInteger(value) || !within(value, 0, 170)) return NaN;
          let factorial = 1;
          for (let factor = 2; factor <= value; factor++) factorial *= factor;
          return factorial;
        };
      }
      if (!eat('^')) return base;
      const exponent = unary();
      return scope => base(scope) ** exponent(scope);
    }
    function unary() {
      if (eat('+')) return unary();
      if (eat('-')) {
        const operand = unary();
        return scope => -operand(scope);
      }
      return power();
    }
    function product() {
      let result = unary();
      while (peek() === '*' || peek() === '/' ||
             (peek() !== undefined && /^[a-zπ(]/u.test(peek()))) {
        const op = eat('/') ? '/' : '*';
        if (op === '*' && peek() === '*') cursor++;
        const left = result;
        const right = unary();
        result = op === '*' ? scope => left(scope) * right(scope) : scope => left(scope) / right(scope);
      }
      return result;
    }
    function sum() {
      let result = product();
      while (peek() === '+' || peek() === '-') {
        const op = tokens[cursor++];
        const left = result;
        const right = product();
        result = op === '+' ? scope => left(scope) + right(scope) : scope => left(scope) - right(scope);
      }
      return result;
    }
    const result = sum();
    if (cursor !== tokens.length) fail(`Élément inattendu « ${peek()} ».`);
    return result;
  }

  function finite(value) {
    if (!Number.isFinite(value)) fail('Résultat indéfini ou hors limites.');
    return value;
  }

  const pageStyle = document.createElement('style');
  pageStyle.textContent = `
    @font-face {
      font-family: 'Atelier VT323';
      src: url('data:font/woff;base64,${matrixFont()}') format('woff');
      font-display: swap;
    }
    html[${activeAttribute}], html[${activeAttribute}] body {
      overflow: hidden !important;
      overscroll-behavior: none !important;
      background: #ecefe5 !important;
    }
    html[${activeAttribute}] body > :not(${tag}) { display: none !important; }
  `;
  document.head.append(pageStyle);

  const host = document.createElement(tag);
  const shadow = host.attachShadow({mode: 'open'});
  shadow.innerHTML = `
    <style>
      :host {
        all: initial !important; position: fixed !important; inset: 0 !important;
        display: block !important; z-index: 2147483647 !important; pointer-events: none !important;
        font: 15px/1.4 system-ui, sans-serif !important;
        -webkit-text-size-adjust: 100% !important; color-scheme: light !important;
      }
      *, *::before, *::after { box-sizing: border-box; }
      [hidden] { display: none !important; }
      button, input, select { font: inherit; }
      button, input, select { border: 1px solid #ccd7c5; border-radius: 8px; }
      button {
        background: #f9fbf6; color: #152d26; padding: 5px 10px; min-height: 44px;
        cursor: pointer; touch-action: manipulation;
      }
      button:active { background: #d4e2cd; }
      :focus-visible { outline: 2px solid #b64622; outline-offset: 1px; }
      #launch {
        pointer-events: auto; position: absolute; right: max(4px, env(safe-area-inset-right, 0px));
        top: 43%; background: #193e33; color: #f4f9ed; border-color: #193e33;
      }
      #app {
        position: absolute; overflow: hidden; background: #ecefe5; color: #183027;
        overscroll-behavior: contain; pointer-events: auto;
        --safe-side: max(env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
        padding: env(safe-area-inset-top, 0px) var(--safe-side) max(16px, env(safe-area-inset-bottom, 0px));
        scrollbar-width: thin;
      }
      .display {
        position: relative; margin: 0 auto; flex: none; overflow: hidden; width: 320px; height: 240px;
        background: #16352d; color: #e6f5db; box-shadow: 0 4px 16px #172e2526;
      }
      .display::after {
        content: ""; position: absolute; inset: 0; border: 1px solid #84aa87; pointer-events: none;
      }
      #screen {
        position: absolute; top: 0; left: 0; width: 320px; height: 240px; transform-origin: top left;
        --screen-bar: 32px;
      }
      #display[data-screen="calc"] #screen { --screen-bar: 26px; }
      #screen button { min-height: 27px; padding: 2px 7px; font-size: 12px; border-radius: 5px; }
      .view, .overlay-panel {
        position: absolute; inset: var(--screen-bar) 0 0; overflow: auto; overscroll-behavior: contain;
      }
      .screen-pad { padding: 6px 9px; }
      .screen-kicker { color: #b7d6ac; font: 600 12px/1.4 ui-monospace, monospace; }
      #display[data-screen="calc"]::after { border-color: #8e9cba; }
      #calc { background: #f1f6ff; color: #142f51; font-family: 'Atelier VT323', monospace; }
      .calc-status { display: none; white-space: nowrap; }
      .calc-expression-label {
        position: absolute; width: 1px; height: 1px; overflow: hidden;
        clip-path: inset(50%); white-space: nowrap;
      }
      .calc-battery {
        display: none; position: relative; flex: none; margin-inline-start: 2px; width: 11px; height: 15px; padding: 1px;
        border: 2px solid #ffad42; border-radius: 2px;
        background: #77d94d content-box;
      }
      .calc-battery::before {
        content: ""; position: absolute; bottom: 100%; left: 1px; right: 1px;
        height: 4px; background: #ffad42; border-radius: 1px 1px 0 0;
      }
      .calc-workspace { display: flex; align-items: center; flex-wrap: wrap; padding: 0 4px; }
      .calc-entry { position: relative; flex: 1 1 0; min-width: 0;
        --text-inset: 6px; font-size: 24px; line-height: 1.12; }
      #expression {
        display: block; width: 100%; min-height: 28px; padding: 0 var(--text-inset);
        padding-right: calc(var(--text-inset) + ${caretSize}px);
        border: 0; border-radius: 0;
        -webkit-appearance: none; appearance: none;
        background: transparent; color: inherit; font: inherit; direction: ltr;
      }
      #expression[data-square-caret] { caret-color: transparent; }
      #calc-caret-track {
        position: absolute; inset: 0 var(--text-inset);
        overflow: hidden; pointer-events: none;
      }
      #calc-caret {
        position: absolute; top: 50%; transform: translateY(-50%);
        width: ${caretSize}px; height: ${caretSize}px; background: #000;
        animation: calc-caret-blink 1s step-end infinite;
      }
      @keyframes calc-caret-blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
      }
      @media (prefers-reduced-motion: reduce) { #calc-caret { animation: none; } }
      #calc-caret-measure { position: absolute; visibility: hidden; white-space: pre; }
      #answer {
        display: block; max-width: 48%; margin: 0 6px;
        font: 23px/1.1 'Atelier VT323', monospace; text-align: right; overflow-wrap: anywhere;
      }
      #answer:empty { display: none; }
      #calc-note { flex: 0 0 100%; margin: 0 0 3px; padding-inline: 6px;
        color: #314d73; font: 17px/1.12 'Atelier VT323', monospace; }
      #calc-note:empty { display: none; }
      #calc[data-math-demo] { display: flex; flex-direction: column; }
      #calc[data-math-demo] > :not(#math-demo) { flex-shrink: 0; }
      #math-demo {
        display: flex; flex-direction: column; flex: 1 0 96px; min-height: 0; padding: 0 7px 2px;
        font: 16px/1 'Atelier VT323', monospace;
      }
      .math-demo-heading {
        display: flex; justify-content: space-between; gap: 5px; color: #314d73;
        font-weight: 400; font-size: 14px; padding-block: 2px;
      }
      #math-demo-title { flex: none; }
      #math-demo-caption { text-align: end; }
      #math-demo-results { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
      #math-demo-operations { list-style: none; margin: 0; padding: 0; }
      #math-demo-operations li { display: flex; align-items: baseline; gap: 7px; padding: 1px 0; overflow-wrap: anywhere; }
      #math-demo-operations li + li { border-top: 1px dotted #8195b6; }
      .math-demo-operation { flex: 1; min-width: 0; }
      .math-demo-result { max-width: 58%; text-align: end; }
      #math-demo-settings { margin-top: 8px; font-size: 12px; }
      #calculator-tools { font-size: 12px; }
      #calculator-tools summary { padding-block: 3px; cursor: pointer; }
      #calculator-tools nav { margin-top: 3px; }
      #calculator-tools[hidden] + #math-demo-settings { display: none; }
      .math-demo-settings-row { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
      #math-demo-settings label { display: block; }
      #math-demo-enabled { margin: 0 4px 0 0; vertical-align: middle; }
      #math-demo-chapter { max-width: 100%; }
      .screen-note { margin: 8px 0 0; color: #c2dbbd; font-size: 13px; }
      #graph-output { position: relative; }
      canvas { display: block; width: 240px; height: 180px; margin-inline: auto; }
      #graph-message { position: absolute; bottom: 6px; left: 6px; padding: 4px 6px; background: #16352d; }
      .tool-settings { margin-bottom: 4px; padding: 0 6px; }
      .tool-settings summary { min-height: 24px; padding: 2px 0; cursor: pointer; font-size: 13px; }
      .tool-settings .panel { background: #f9fbf6; color: #183027; padding: 5px; border-radius: 6px; }
      table { width: 100%; border-collapse: collapse; font: 13px/1.35 ui-monospace, monospace; }
      th, td { text-align: left; padding: 6px; border-bottom: 1px solid #567b69; overflow-wrap: anywhere; }
      thead { position: sticky; top: 0; background: #16352d; }
      .history { padding: 0; margin: 0; list-style: none; }
      .history button {
        display: block; width: 100%; text-align: left; color: #e6f5db; background: #26483b;
        margin-bottom: 5px; border-color: #608574; overflow-wrap: anywhere; font-family: ui-monospace, monospace;
      }
      #chat { overflow: hidden; }
      #chat[aria-hidden="true"] { visibility: hidden; pointer-events: none; }
      #chat iframe {
        position: absolute; display: block; top: 0; left: 0; width: 375px; height: 243.75px;
        border: 0; transform: scale(0.8533333333); transform-origin: top left; background: white;
      }
      #chat-message { position: relative; z-index: 1; pointer-events: none; margin: 8px;
        padding: 6px; color: #f3f8e9; background: #16352d; border-radius: 5px; }
      #chat-camera-menu {
        position: absolute; z-index: 2; bottom: 9px; left: 9px; right: 9px;
        display: flex; align-items: center; gap: 6px; padding: 6px;
        background: #f9fbf6; border: 1px solid #a9bbad; border-radius: 9px;
        box-shadow: 0 3px 10px #12332840;
      }
      #chat-camera-menu button:first-child { flex: 1; }
      #chat-photo-status, #chat-reading-status { position: absolute; z-index: 1; margin: 0;
        padding: 3px 6px; background: #16352d; color: #fff; border-radius: 4px; font-size: 11px; pointer-events: none; }
      #chat-photo-status { inset: 4px 4px auto; }
      #chat-reading-status { inset: auto 4px 4px; }
      #camera { display: grid; grid-template-rows: minmax(0, 1fr) auto auto; overflow: hidden;
        background: #101721; color: #f3f7ff; }
      #camera-preview { position: relative; min-height: 0; overflow: hidden; }
      #display[data-screen="camera"]::after { border-color: #7084a1; }
      #camera-video, #camera-photo {
        display: block; width: 100%; height: 100%; object-fit: contain;
      }
      #camera-video { pointer-events: none; }
      #camera-placeholder {
        position: absolute; inset: 0; display: grid; margin: 0;
        place-items: center; pointer-events: none; background: #101721;
      }
      .camera-feedback {
        max-height: 48px; overflow: auto; overscroll-behavior: contain;
        background: #101721; font-size: 11px;
      }
      .camera-feedback p { margin: 0; padding: 2px 5px; }
      #camera-panel { padding: 3px; margin: 0; }
      #camera-panel .toolbar { margin: 0; gap: 3px; }
      #camera-panel button { flex: 1 1 auto; }
      #camera-status, #camera-diagnostic, #chat-photo-status { overflow-wrap: anywhere; }
      #camera-diagnostic { flex: 0 0 100%; margin: 0; font-size: 12px; }
      .mode-switch {
        position: absolute; top: 0; left: 0; right: 0; height: var(--screen-bar); z-index: 5;
        display: flex; align-items: stretch; gap: 3px; padding: 2px 3px;
        background: #ecefe5;
      }
      .mode-switch button { flex: 0 0 auto; font-weight: 600; }
      #screen-menu-toggle { margin-inline-start: auto; }
      .calc-auto-label, .calc-menu-icon { display: none; }
      #display[data-screen="calc"] .mode-switch {
        align-items: center; justify-content: space-between; gap: 2px; padding: 2px 6px 2px 7px;
        background: #385a91; color: #fff; font: 16px/1 'Atelier VT323', monospace;
      }
      #display[data-screen="calc"] .mode-switch button {
        min-height: 22px; padding: 0 2px; border: 0; background: transparent; color: inherit; font: inherit;
      }
      #display[data-screen="calc"] .mode-switch [data-mode="calc"] { display: none; }
      #display[data-screen="calc"] .calc-auto-label { display: inline; }
      #display[data-screen="calc"] .mode-ai-label { color: #d4f1b8; font-size: 11px; }
      #display[data-screen="calc"] .calc-status { display: contents; }
      #display[data-screen="calc"] .calc-battery { display: block; }
      #display[data-screen="calc"] #screen-menu-toggle { margin-inline-start: 0; min-width: 24px; }
      #display[data-screen="calc"] .screen-menu-label { display: none; }
      #display[data-screen="calc"] .calc-menu-icon { display: inline; font: 19px/1 system-ui, sans-serif; }
      #display:not([data-screen="chat"]) #chat-reading-toggle { display: none; }
      .mode-switch [data-mode="calc"][aria-pressed="true"] {
        background: #385a91; color: #fff; border-color: #385a91;
      }
      .tabs, .toolbar, .field-row { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
      .tabs button { flex: 1 1 auto; }
      .mode-switch [data-mode="chat"][aria-pressed="true"], .tabs button[aria-pressed="true"], .primary {
        background: #214b3a; color: #f2f9ed; border-color: #214b3a;
      }
      .toolbar { margin-top: 5px; }
      form.panel, .panel { margin: 0; }
      .keys { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 3px; }
      #calc-keypad { padding: 3px 4px; }
      #screen .keys button { padding: 0; min-width: 0; min-height: 23px; font: 600 13px/1 ui-monospace, monospace; }
      .keys .number { background: #fff; }
      .keys .number:active, .keys .secondary:active { background: #d4e2cd; }
      .keys .secondary { background: #dae6d4; }
      .keys .equals { grid-column: span 2; background: #eac38c; border-color: #c6a070; color: #302416; }
      #function-keys { margin-top: 7px; }
      .field-row label { flex: 1 1 95px; min-width: 0; }
      .field-row label.narrow { flex-basis: 66px; }
      form.panel label { display: block; margin-bottom: 5px; font-size: 13px; }
      .field, select {
        display: block; width: 100%; min-height: 29px; margin-top: 2px; padding: 3px 5px;
        font-size: 16px; background: #fff; color: #183027;
      }
      .panel p { margin: 0 0 8px; }
      .error { color: #852e18; margin: 6px 0 0; }
      .overlay-panel { z-index: 4; padding: 7px; background: #f7faf2; color: #183027; }
      .overlay-panel p { font-size: 12px; }
      .overlay-panel .toolbar { margin-top: 6px; }
      #atelier-version { margin: 0 0 5px; font-weight: 600; }
    </style>

    <button id="launch" type="button">Révisions</button>
    <main id="app" aria-label="Atelier Révisions" hidden>
      <div class="display" id="display" data-screen="calc">
        <div id="screen">
          <nav class="mode-switch" aria-label="Mode principal">
            <button type="button" data-mode="calc" aria-pressed="true">Calculatrice</button>
            <div class="calc-status">
              <span title="Notation normale">NORMAL</span>
              <span title="Précision flottante">FLOTT</span>
            </div>
            <button type="button" data-mode="chat" aria-pressed="false" aria-label="ChatGPT" title="Ouvrir ChatGPT"><span class="calc-auto-label">AUTO</span> <span class="mode-ai-label">IA</span></button>
            <div class="calc-status">
              <span title="Calcul dans les réels">RÉEL</span>
              <span id="unit-label"></span>
              <span title="Présentation mathématique">MP</span>
            </div>
            <button type="button" id="camera-open" class="primary" hidden>Caméra</button>
            <button type="button" id="chat-reading-toggle" hidden>Lecture</button>
            <button type="button" id="screen-menu-toggle" aria-label="Menu" aria-controls="screen-menu" aria-expanded="false"><span class="screen-menu-label">Menu</span><span class="calc-menu-icon" aria-hidden="true">⋯</span></button>
            <span class="calc-battery" aria-hidden="true"></span>
          </nav>
          <section id="calc" class="view" aria-label="Écran des calculs">
            <label for="expression" class="calc-expression-label">Calcul scientifique</label>
            <div class="calc-workspace">
              <div class="calc-entry">
                <input id="expression" type="text" autocomplete="off" spellcheck="false" maxlength="260"
                  enterkeyhint="done" aria-describedby="calc-note">
                <div id="calc-caret-track" aria-hidden="true">
                  <span id="calc-caret-measure"></span><span id="calc-caret" hidden></span>
                </div>
              </div>
              <output id="answer" for="expression" aria-live="polite"></output>
              <p class="screen-note" id="calc-note"></p>
            </div>
            <div id="calc-panel" class="panel">
              <div id="calc-keypad" aria-label="Clavier scientifique" role="group" hidden>
                <div class="keys" id="keys" aria-label="Touches de calcul"></div>
                <div class="toolbar">
                  <button type="button" id="functions-toggle" aria-expanded="false" aria-controls="function-keys">Fonctions</button>
                  <button type="button" id="angle">DEG</button>
                </div>
                <div class="keys" id="function-keys" aria-label="Fonctions scientifiques" hidden></div>
              </div>
            </div>
            <section id="math-demo" aria-labelledby="math-demo-title" hidden>
              <div class="math-demo-heading">
                <span id="math-demo-title">Démo auto</span>
                <span id="math-demo-caption"></span>
              </div>
              <div id="math-demo-results" role="region" aria-label="Opérations et résultats" tabindex="0">
                <ol id="math-demo-operations" role="list" aria-live="polite" aria-relevant="additions"></ol>
              </div>
            </section>
          </section>
          <section id="graph" class="view" aria-label="Écran graphique" hidden>
            <details class="tool-settings">
              <summary>Réglages du graphe</summary>
              <form id="graph-panel" class="panel" hidden>
                <div class="field-row">
                  <label>f(x)<input class="field" name="first" value="x^2" maxlength="260" spellcheck="false"></label>
                  <label>g(x)<input class="field" name="second" placeholder="Facultative" maxlength="260" spellcheck="false"></label>
                </div>
                <div class="field-row">
                  <label class="narrow">x min<input class="field" name="xmin" type="number" step="any" required value="-5"></label>
                  <label class="narrow">x max<input class="field" name="xmax" type="number" step="any" required value="5"></label>
                  <label class="narrow">y min<input class="field" name="ymin" type="number" step="any" required value="-5"></label>
                  <label class="narrow">y max<input class="field" name="ymax" type="number" step="any" required value="10"></label>
                </div>
                <button class="primary" type="submit">Tracer</button>
                <p id="graph-error" class="error" role="status" hidden></p>
              </form>
            </details>
            <div id="graph-output">
              <canvas id="chart" width="320" height="240" role="img" aria-label="Graphique de fonctions"></canvas>
              <p class="screen-note" id="graph-message" role="status" hidden></p>
            </div>
          </section>
          <section id="sequence" class="view screen-pad" aria-label="Termes de la suite" tabindex="0" hidden>
            <details class="tool-settings">
              <summary>Réglages de la suite</summary>
              <form id="sequence-panel" class="panel" hidden>
                <label>Définition<select name="kind"><option value="explicit">Explicite u(n)</option>
                  <option value="recursive">Récurrence u(n+1)</option></select></label>
                <div class="field-row">
                  <label>Expression<input class="field" name="formula" value="2*n+1" maxlength="260" spellcheck="false"></label>
                  <label id="initial-label" hidden>Valeur initiale<input class="field" name="initial" value="1" maxlength="80"></label>
                </div>
                <div class="field-row">
                  <label>Premier indice<input class="field" name="start" type="number" min="0" max="1000000" required value="0"></label>
                  <label>Nombre de termes<input class="field" name="count" type="number" min="1" max="100" required value="10"></label>
                </div>
                <p id="sequence-hint">n désigne l’indice du terme.</p>
                <button class="primary" type="submit">Calculer les termes</button>
                <p id="sequence-error" class="error" role="status" hidden></p>
              </form>
            </details>
            <div class="screen-kicker">Suite numérique</div>
            <table><thead><tr><th scope="col">n</th><th scope="col">u(n)</th></tr></thead>
              <tbody id="terms"></tbody></table>
          </section>
          <section id="stats" class="view screen-pad" aria-label="Résultats statistiques" tabindex="0" hidden>
            <details class="tool-settings">
              <summary>Série statistique</summary>
              <form id="stats-panel" class="panel" hidden>
                <label>Valeurs<input class="field" name="values" maxlength="3000" value="1 2 3 4 5" spellcheck="false"
                  aria-describedby="stats-hint"></label>
                <p id="stats-hint">Séparez les valeurs par des espaces ou des points-virgules. Exemple : 1,5 2 3.</p>
                <button class="primary" type="submit">Analyser</button>
                <p id="stats-error" class="error" role="status" hidden></p>
              </form>
            </details>
            <div class="screen-kicker">Statistiques descriptives</div>
            <table><tbody id="statistics"></tbody></table>
          </section>
          <section id="history" class="view screen-pad" aria-label="Historique des calculs" hidden>
            <div class="screen-kicker">Historique des calculs</div>
            <ol id="history-list" class="history"></ol>
            <p id="history-empty" class="screen-note">Aucun calcul enregistré.</p>
          </section>
          <section id="chat" class="view" aria-label="Écran ChatGPT" aria-hidden="true" inert>
            <p id="chat-message" role="status" hidden></p>
            <p id="chat-photo-status" role="status" hidden></p>
            <p id="chat-reading-status" role="status" hidden></p>
            <div id="chat-camera-menu" role="group" aria-label="Caméra web Atelier" hidden>
              <button id="chat-menu-camera" type="button" class="primary">Caméra web · Atelier</button>
              <button id="chat-menu-close" type="button">Fermer</button>
            </div>
          </section>
          <section id="camera" class="view" aria-label="Aperçu photo pour ChatGPT" hidden>
            <div id="camera-preview">
              <video id="camera-video" autoplay muted playsinline webkit-playsinline disablepictureinpicture
                aria-label="Aperçu en direct" hidden></video>
              <img id="camera-photo" alt="Photo à joindre à ChatGPT" hidden>
              <p id="camera-placeholder">Aperçu de la caméra</p>
            </div>
            <div class="camera-feedback">
              <p id="camera-status" role="status" hidden></p>
              <p id="camera-dimensions" hidden></p>
            </div>
            <div id="camera-panel" class="panel" hidden>
              <div class="toolbar">
                <button id="camera-start" type="button" hidden>Activer la caméra</button>
                <button id="camera-play" type="button" hidden>Démarrer l’aperçu</button>
                <button id="camera-capture" type="button" class="primary" disabled>Capturer</button>
                <button id="camera-attach" type="button" class="primary" hidden>Joindre</button>
                <button id="camera-redo" type="button" hidden>Refaire</button>
                <button id="camera-cancel" type="button">Annuler</button>
              </div>
              <input id="camera-file" type="file" accept="image/*" capture="environment" hidden>
            </div>
          </section>

          <section id="screen-menu" class="overlay-panel" aria-label="Menu Atelier" hidden>
            <p id="atelier-version">Atelier Révisions ${atelierVersion}</p>
            <details id="calculator-tools">
              <summary>Outils de calcul</summary>
              <nav class="tabs" aria-label="Outils de calcul">
                <button type="button" data-mode="graph" aria-pressed="false">Graphes</button>
                <button type="button" data-mode="sequence" aria-pressed="false">Suites</button>
                <button type="button" data-mode="stats" aria-pressed="false">Stats</button>
                <button type="button" data-mode="history" aria-pressed="false">Historique</button>
              </nav>
            </details>
            <div id="math-demo-settings">
              <div class="math-demo-settings-row">
                <label><input id="math-demo-enabled" type="checkbox"> Démo automatique</label>
                <button id="math-demo-playback" type="button">Pause</button>
              </div>
              <label for="math-demo-chapter">Chapitre de maths</label>
              <select id="math-demo-chapter" class="field"></select>
            </div>
            <div id="chat-actions" class="toolbar" hidden>
              <button id="chat-full" type="button">Ouvrir en plein écran</button>
              <button id="chat-photo-save" type="button" hidden>Enregistrer la photo</button>
            </div>
            <div id="camera-actions" class="toolbar" hidden>
              <button id="camera-native" type="button">Appareil photo iOS (plein écran)</button>
              <button id="camera-save" type="button" hidden>Enregistrer la photo</button>
              <p id="camera-diagnostic" hidden></p>
            </div>
            <div class="toolbar">
              <button id="keypad-toggle" type="button" aria-controls="calc-keypad" aria-expanded="false">Clavier scientifique</button>
              <button id="calibration-toggle" type="button" aria-controls="calibration-panel" aria-expanded="false">Calibrer</button>
              <button id="exit" type="button">Quitter Révisions</button>
            </div>
          </section>
          <form id="calibration-panel" class="panel overlay-panel" aria-label="Calibrage de l’écran" hidden>
            <p>Au zoom normal, mesurez les bords du cadre à la règle. Indiquez les mesures en millimètres pour obtenir 57 × 43 mm.</p>
            <div class="field-row">
              <label>Largeur mesurée (mm)<input class="field" name="width" inputmode="decimal" required placeholder="57"></label>
              <label>Hauteur mesurée (mm)<input class="field" name="height" inputmode="decimal" required placeholder="43"></label>
            </div>
            <div class="toolbar">
              <button class="primary" type="submit">Appliquer</button>
              <button id="calibration-close" type="button">Fermer</button>
              <button id="reset-size" type="button">Réinitialiser</button>
            </div>
            <p id="calibration-error" class="error" role="status" hidden></p>
          </form>
        </div>
      </div>

    </main>
  `;

  const get = id => shadow.getElementById(id);
  const app = get('app');
  const display = get('display');
  const screen = get('screen');
  const expression = get('expression');
  const caret = get('calc-caret');
  const caretTrack = get('calc-caret-track');
  const caretMeasure = get('calc-caret-measure');
  const canvas = get('chart');
  const graphForm = get('graph-panel');
  const sequenceForm = get('sequence-panel');
  const statsForm = get('stats-panel');
  const calibrationForm = get('calibration-panel');
  const modes = ['calc', 'graph', 'sequence', 'stats', 'history', 'chat', 'camera'];
  const cameraVideo = get('camera-video');
  const cameraImage = get('camera-photo');
  const cameraFile = get('camera-file');
  const chatBase = new URL('/', location.origin).href;
  let mode = 'calc';
  let ans = settings.history[0]?.value ?? 0;
  let justEvaluated = false;
  let chatFrame = null;
  let disconnectChatCamera = null;
  let dismissChatCamera = null;
  let disconnectChatReading = null;
  let revealChatComposer = null;
  let stream = null;
  let cameraRun = 0;
  let cameraStarting = false;
  let capturing = false;
  let photo = null;
  let photoAttached = false;
  let attachmentCheck = null;
  let lastAttachmentTransfer = null;
  let photoURL = null;
  let calibrationSample = null;
  let layoutPending = false;
  let routeWatcher = 0;
  let caretFrame = 0;
  let composing = false;

  function updateCaret() {
    caretFrame = 0;
    if (app.hidden || mode !== 'calc') return;

    const start = expression.selectionStart;
    let visible = !composing && start === expression.selectionEnd;
    if (visible) {
      caretMeasure.textContent = expression.value.slice(0, start);
      const column = caretMeasure.offsetWidth;
      const limit = Math.max(0, caretTrack.clientWidth - caretSize);
      if (shadow.activeElement !== expression) {
        // Les touches tactiles déplacent la sélection sans ouvrir le clavier iOS.
        const offset = column - expression.scrollLeft;
        if (offset > limit) expression.scrollLeft = column - limit;
        if (offset < 0) expression.scrollLeft = column;
      }
      const position = column - expression.scrollLeft;
      visible = position >= 0 && position <= caretTrack.clientWidth;
      caret.style.left = `${Math.min(position, limit)}px`;
    }
    caret.hidden = !visible;
    expression.toggleAttribute('data-square-caret', visible);
  }

  function queueCaret() {
    if (!caretFrame && !app.hidden && mode === 'calc') caretFrame = requestAnimationFrame(updateCaret);
  }

  function showMessage(id, message) {
    const element = get(id);
    element.textContent = message;
    element.hidden = !message;
  }

  function resize() {
    layoutPending = false;
    if (app.hidden) return;
    const width = viewport?.width ?? innerWidth;
    const height = viewport?.height ?? innerHeight;
    Object.assign(app.style, {
      left: `${viewport?.offsetLeft ?? 0}px`, top: `${viewport?.offsetTop ?? 0}px`,
      width: `${width}px`, height: `${height}px`,
    });
    const style = getComputedStyle(app);
    const availableWidth = app.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availableHeight = app.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const visibleWidth = Math.max(1, Math.min(settings.width, availableWidth));
    const visibleHeight = Math.max(1, Math.min(settings.height, availableHeight));
    display.style.width = `${visibleWidth}px`;
    display.style.height = `${visibleHeight}px`;
    screen.style.transform = `scale(${visibleWidth / logicalWidth}, ${visibleHeight / logicalHeight})`;
  }

  function queueResize() {
    if (layoutPending || app.hidden) return;
    layoutPending = true;
    requestAnimationFrame(resize);
  }

  function updateUnit() {
    get('angle').textContent = settings.unit;
    get('angle').setAttribute('aria-label', `Angle en ${settings.unit === 'DEG' ? 'degrés' : 'radians'}. Changer d’unité`);
    get('unit-label').textContent = settings.unit;
  }

  const mathDemoSeriesLength = 30;
  const mathDemoSeriesCount = 4;
  const mathDemoOpeningSize = 6;
  const mathDemoDelay = 60_000;

  function logarithmDemo(series, row) {
    const a = 2 + series + Math.floor(row / 6);
    const b = a + 1 + series;
    const power = 2 + series;
    return [
      `ln((e^${a})²/e^${b}) = ${2 * a - b}`,
      `ln(${a}^${power}/${b}²) = ${power} × ln(${a}) − 2 × ln(${b})`,
      `2 × ln(${a}) + ln(${b}) − ln(${a} × ${b}) = ln(${a})`,
      `ln((${a}/${b})³) + 2 × ln(${b}/${a}) = ln(${a}/${b})`,
      `ln(√(${a} × ${b})) − ln(${a})/2 = ln(${b})/2`,
      `ln((${b}² − ${a}²)/(${b} − ${a})) = ln(${a + b})`,
    ][row % 6];
  }

  function exponentialDemo(series, row) {
    const a = 2 + series + Math.floor(row / 6);
    const b = a + 1 + series;
    return [
      `(e^${a} × e^${b})²/e^${b} = e^${2 * a + b}`,
      `e^(${a} − ${b}) × e^(${b} + ${a}) = e^${2 * a}`,
      `e^(ln(${a}) + 2 × ln(${b})) = ${a * b ** 2}`,
      `e^(3 × ln(${a}) − ln(${b})) = ${reducedFraction(a ** 3, b)}`,
      `(e^(−${a})/e^${b})² = 1/e^${2 * (a + b)}`,
      `(e^${a} − e^${b})/e^${a} = 1 − e^${b - a}`,
    ][row % 6];
  }

  function reducedFraction(numerator, denominator) {
    let a = Math.abs(numerator);
    let b = denominator;
    while (b) [a, b] = [b, a % b];
    const n = numerator / a;
    const d = denominator / a;
    return d === 1 ? String(n) : `${n}/${d}`;
  }

  function fractionDemo(series, row) {
    const a = 1 + Math.floor(row / 6);
    const b = a + 2;
    const c = 3 + series;
    const d = c + 1;
    const sum = a * d + c * b;
    const difference = a * d - c * b;
    return [
      `(${a}/${b} + ${c}/${d}) × ${b}/${d} = ${reducedFraction(sum, d ** 2)}`,
      `(${a}/${b} − ${c}/${d}) ÷ (${a}/${b} + ${c}/${d}) = ${reducedFraction(difference, sum)}`,
      `1/(${a}/${b} + ${c}/${d}) = ${reducedFraction(b * d, sum)}`,
      `(${a}/${b})² − (${c}/${d})² = ${reducedFraction(difference * sum, (b * d) ** 2)}`,
      `(1 − ${a}/${b}) ÷ (1 + ${c}/${d}) = ${reducedFraction((b - a) * d, b * (d + c))}`,
      `(${a}/${b} + ${c}/${d})² = ${reducedFraction(sum ** 2, (b * d) ** 2)}`,
    ][row % 6];
  }

  function powerDemo(series, row) {
    const a = 2 + series;
    const p = 2 + Math.floor(row / 6);
    return [
      `(${a}^${p + 1} × ${a}^${p - 1})/${a}^${p} = ${a}^${p} = ${a ** p}`,
      `(${a}^${p}/${a}^${p - 1})³ = ${a}³ = ${a ** 3}`,
      `(${a}^${p})² × ${a}^(−${p + 1}) = ${a}^${p - 1} = ${a ** (p - 1)}`,
      `(${a}^(−${p}))² × ${a}^${p + 1} = 1/${a}^${p - 1} = 1/${a ** (p - 1)}`,
      `(${a}^${p + 1} − ${a}^${p})/${a}^${p - 1} = ${a} × (${a} − 1) = ${a * (a - 1)}`,
      `(${a}^${p} × ${a}^(−2))² = ${a}^${2 * p - 4} = ${a ** (2 * p - 4)}`,
    ][row % 6];
  }

  function squareRootDemo(series, row) {
    const m = 2 + Math.floor(row / 5);
    const k = 2 + series;
    const d = [2, 3, 5, 7][series];
    const product = m * m * d;
    return [
      `√(${m * m}) = ${m}`,
      `√(${product}) = ${m} × √(${d})`,
      `√(${product})/√(${d}) = ${m}`,
      `√(${product}) × √(${d}) = ${m * d}`,
      `√(${product}) + √(${k * k * d}) = ${m + k} × √(${d})`,
    ][row % 5];
  }

  function sequenceDemo(series, row) {
    const term = 1 + (series + 1) * 2 ** row;
    const subscript = number => String(number).replace(/\d/gu, digit => '₀₁₂₃₄₅₆₇₈₉'[digit]);
    return `u${subscript(row + 1)} = 2 × u${subscript(row)} − 1 = 2 × ${term} − 1 = ${2 * term - 1}`;
  }

  const demoAngles = [
    ['π/6', '1/2', '√(3)/2'], ['π/4', '√(2)/2', '√(2)/2'], ['π/3', '√(3)/2', '1/2'],
    ['π/2', '1', '0'], ['2π/3', '√(3)/2', '−1/2'], ['3π/4', '√(2)/2', '−√(2)/2'],
    ['5π/6', '1/2', '−√(3)/2'], ['π', '0', '−1'], ['7π/6', '−1/2', '−√(3)/2'],
    ['5π/4', '−√(2)/2', '−√(2)/2'], ['4π/3', '−√(3)/2', '−1/2'], ['3π/2', '−1', '0'],
  ];

  function trigonometryDemo(series, row) {
    const [angle, sine, cosine] = demoAngles[(3 * series + Math.floor(row / 5)) % demoAngles.length];
    const oppositeSine = sine.startsWith('−') ? sine.slice(1) : (sine === '0' ? '0' : `−${sine}`);
    return [
      `sin(${angle}) = ${sine}`,
      `cos(${angle}) = ${cosine}`,
      `sin(−(${angle})) = ${oppositeSine}`,
      `cos(−(${angle})) = ${cosine}`,
      `sin(${angle})² + cos(${angle})² = 1`,
    ][row % 5];
  }

  function quadraticDemo(series, row) {
    const a = 1 + series + Math.floor(row / 5);
    const b = a + 2;
    return [
      `x² − ${a + b}x + ${a * b} = 0 ⇒ x ∈ {${a} ; ${b}}`,
      `x² + ${b - a}x − ${a * b} = 0 ⇒ x ∈ {−${b} ; ${a}}`,
      `x² − ${a * a} = 0 ⇒ x ∈ {−${a} ; ${a}}`,
      `x² − ${2 * a}x + ${a * a} = 0 ⇒ x = ${a}`,
      `x² + ${a * a} = 0 ⇒ S = ∅ dans ℝ`,
    ][row % 5];
  }

  const mathDemoPanel = get('math-demo');
  const mathDemoResults = get('math-demo-results');
  const mathDemoOperations = get('math-demo-operations');
  const mathDemoPlayback = get('math-demo-playback');
  const mathDemoEnabled = get('math-demo-enabled');
  const mathDemoChapter = get('math-demo-chapter');
  const calculatorView = get('calc');
  let demoSeries = 0;
  let demoRow = 0;
  let demoPaused = false;
  let demoTimer = null;
  let demoStepStarted = 0;
  let demoRemaining = mathDemoDelay;

  function suspendMathDemo() {
    if (demoTimer === null) return;
    window.clearTimeout(demoTimer);
    demoTimer = null;
    demoRemaining = Math.max(0, demoRemaining - (performance.now() - demoStepStarted));
  }

  function resetMathDemo() {
    suspendMathDemo();
    demoSeries = 0;
    demoRow = 0;
    demoPaused = false;
    demoRemaining = mathDemoDelay;
    mathDemoOperations.replaceChildren();
    mathDemoResults.scrollTop = 0;
  }

  function appendDemoOperations(count = 1) {
    if (demoRow === mathDemoSeriesLength) {
      demoRow = 0;
      demoSeries = (demoSeries + 1) % mathDemoSeriesCount;
      mathDemoOperations.replaceChildren();
      mathDemoResults.scrollTop = 0;
    }
    const following = count === 1 && mathDemoResults.scrollHeight - mathDemoResults.scrollTop - mathDemoResults.clientHeight <= 4;
    const {label, operation} = mathDemoChapters.get(settings.mathDemoChapter);
    const operations = document.createDocumentFragment();
    for (let index = 0; index < count; index++) {
      const item = document.createElement('li');
      const line = operation(demoSeries, demoRow++).replace(/-/gu, '−');
      const separator = line.indexOf(' ⇒ ');
      const split = separator === -1 ? line.lastIndexOf(' = ') : separator;
      const expressionCell = document.createElement('span');
      expressionCell.className = 'math-demo-operation';
      expressionCell.textContent = line.slice(0, split);
      const resultCell = document.createElement('span');
      resultCell.className = 'math-demo-result';
      resultCell.textContent = line.slice(split + 1);
      item.append(expressionCell, ' ', resultCell);
      operations.append(item);
    }
    mathDemoOperations.append(operations);
    get('math-demo-caption').textContent = `${label} · Série ${demoSeries + 1} · ${demoRow}/${mathDemoSeriesLength}`;
    if (following) mathDemoResults.scrollTop = mathDemoResults.scrollHeight;
  }

  function mathDemoCanRun() {
    return settings.mathDemoEnabled && !demoPaused && !app.hidden && !calculatorView.hidden && !document.hidden;
  }

  function syncMathDemo() {
    mathDemoPanel.hidden = !settings.mathDemoEnabled;
    calculatorView.toggleAttribute('data-math-demo', settings.mathDemoEnabled);
    mathDemoPlayback.disabled = !settings.mathDemoEnabled;
    mathDemoPlayback.textContent = demoPaused ? 'Reprendre' : 'Pause';
    get('math-demo-title').textContent = demoPaused ? 'Démo en pause' : 'Démo auto';
    if (settings.mathDemoEnabled && !app.hidden && !calculatorView.hidden && demoRow === 0) {
      appendDemoOperations(mathDemoOpeningSize);
    }
    if (!mathDemoCanRun()) {
      suspendMathDemo();
      return;
    }
    if (demoTimer !== null) return;

    demoStepStarted = performance.now();
    demoTimer = window.setTimeout(() => {
      demoTimer = null;
      demoRemaining = 0;
      if (!mathDemoCanRun()) return;
      appendDemoOperations();
      demoRemaining = mathDemoDelay;
      syncMathDemo();
    }, demoRemaining);
  }

  mathDemoEnabled.checked = settings.mathDemoEnabled;
  for (const [value, {label}] of mathDemoChapters) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    mathDemoChapter.append(option);
  }
  mathDemoChapter.value = settings.mathDemoChapter;
  mathDemoEnabled.addEventListener('change', () => {
    settings.mathDemoEnabled = mathDemoEnabled.checked;
    resetMathDemo();
    savePreferences();
    syncMathDemo();
  });
  mathDemoChapter.addEventListener('change', () => {
    if (!mathDemoChapters.has(mathDemoChapter.value) || mathDemoChapter.value === settings.mathDemoChapter) return;
    settings.mathDemoChapter = mathDemoChapter.value;
    resetMathDemo();
    savePreferences();
    syncMathDemo();
  });
  mathDemoPlayback.addEventListener('click', () => {
    demoPaused = !demoPaused;
    syncMathDemo();
  });

  const mathDemoVisibility = new MutationObserver(syncMathDemo);
  for (const view of [app, calculatorView]) mathDemoVisibility.observe(view, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('visibilitychange', syncMathDemo);
  window.addEventListener('pagehide', suspendMathDemo);
  window.addEventListener('pageshow', syncMathDemo);

  function calculate() {
    const source = expression.value.trim();
    expression.blur();
    get('calc').scrollTop = 0;
    try {
      const value = finite(compile(source, ['ans'])({ans}));
      ans = value;
      justEvaluated = true;
      get('answer').textContent = format(value);
      showMessage('calc-note', '');
      settings.history.unshift({expression: source, value});
      settings.history.length = Math.min(settings.history.length, 60);
      savePreferences();
    } catch (error) {
      get('answer').textContent = 'Erreur';
      showMessage('calc-note', error.message);
      justEvaluated = false;
    }
  }

  const keypad = [
    ['(', '('], [')', ')'], ['π', 'π'], ['⌫', 'delete', 'Effacer un caractère'], ['AC', 'clear', 'Tout effacer'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷'], ['√', 'sqrt('],
    ['4', '4'], ['5', '5'], ['6', '6'], ['×', '×'], ['xʸ', '^'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['−', '−'], ['Ans', 'Ans'],
    ['0', '0'], [',', ','], ['+', '+'], ['=', 'equals', 'Calculer'],
  ];
  const functionKeys = [
    ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['log', 'log('], ['ln', 'ln('],
    ['asin', 'asin('], ['acos', 'acos('], ['atan', 'atan('], ['exp', 'exp('], ['Abs', 'abs('],
    ['e', 'e'], ['x!', '!'],
  ];

  function useKey(key) {
    if (key === 'equals') {
      calculate();
      return;
    }
    if (key === 'clear') {
      expression.value = '';
      get('answer').textContent = '';
      showMessage('calc-note', '');
      justEvaluated = false;
      return;
    }
    if (justEvaluated && key !== 'delete') {
      expression.value = /^[+−×÷^!]/u.test(key) ? 'Ans' : '';
      expression.setSelectionRange(expression.value.length, expression.value.length);
    }
    justEvaluated = false;
    const start = expression.selectionStart;
    const end = expression.selectionEnd;
    if (key === 'delete') {
      expression.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
    } else if (expression.value.length - (end - start) + key.length <= expression.maxLength) {
      expression.setRangeText(key, start, end, 'end');
    }
  }

  for (const [container, keys] of [[get('keys'), keypad], [get('function-keys'), functionKeys]]) {
    for (const [label, key, accessibleLabel] of keys) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.dataset.key = key;
      button.className = key === 'equals' ? 'equals' : (/^\d$/u.test(key) ? 'number' : 'secondary');
      if (accessibleLabel) button.setAttribute('aria-label', accessibleLabel);
      container.append(button);
    }
  }

  function setCalcKeypad(open) {
    get('calc-keypad').hidden = !open;
    const toggle = get('keypad-toggle');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Masquer le clavier' : 'Clavier scientifique';
    if (!open) get('calc').scrollTop = 0;
  }

  get('keypad-toggle').addEventListener('click', () => {
    setCalcKeypad(get('calc-keypad').hidden);
    setScreenMenu(false);
    get('screen-menu-toggle').focus({preventScroll: true});
  });

  get('calc-panel').addEventListener('click', event => {
    const button = event.target.closest('button[data-key]');
    if (button) {
      useKey(button.dataset.key);
      queueCaret();
    }
  });
  get('functions-toggle').addEventListener('click', event => {
    const keys = get('function-keys');
    keys.hidden = !keys.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!keys.hidden));
    if (!keys.hidden) keys.scrollIntoView({block: 'nearest'});
  });
  expression.addEventListener('input', () => {
    justEvaluated = false;
    queueCaret();
  });
  for (const event of ['click', 'focus', 'blur', 'select', 'keyup', 'scroll', 'selectionchange']) {
    expression.addEventListener(event, queueCaret);
  }
  document.addEventListener('selectionchange', () => {
    if (shadow.activeElement === expression) queueCaret();
  });
  expression.addEventListener('compositionstart', () => {
    composing = true;
    queueCaret();
  });
  expression.addEventListener('compositionend', () => {
    composing = false;
    queueCaret();
  });
  expression.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      calculate();
    }
  });
  get('angle').addEventListener('click', () => {
    settings.unit = settings.unit === 'DEG' ? 'RAD' : 'DEG';
    updateUnit();
    savePreferences();
  });

  function niceStep(span) {
    const approximate = span / 6;
    const magnitude = 10 ** Math.floor(Math.log10(approximate));
    return ([1, 2, 5, 10].find(factor => factor * magnitude >= approximate) ?? 10) * magnitude;
  }

  function drawGraph() {
    const data = graphForm.elements;
    const xmin = data.xmin.valueAsNumber;
    const xmax = data.xmax.valueAsNumber;
    const ymin = data.ymin.valueAsNumber;
    const ymax = data.ymax.valueAsNumber;
    const xspan = xmax - xmin;
    const yspan = ymax - ymin;
    if (![xmin, xmax, ymin, ymax].every(value => within(value, -1e12, 1e12)) ||
        !within(xspan, 1e-9, 2e12) || !within(yspan, 1e-9, 2e12)) {
      fail('Vérifiez que chaque minimum est inférieur au maximum et que la fenêtre est dans les limites.');
    }

    const curves = [
      {label: 'f', source: data.first.value.trim(), color: '#c8ef86', offset: 10},
      {label: 'g', source: data.second.value.trim(), color: '#ffd193', offset: 165},
    ].filter(curve => curve.source).map(curve => ({ ...curve, evaluate: compile(curve.source, ['x']) }));
    if (!curves.length) fail('Saisissez au moins une fonction de x.');

    const ctx = canvas.getContext('2d');
    const plot = { left: 43, right: 309, top: 22, bottom: 209 };
    const px = x => plot.left + (x - xmin) / xspan * (plot.right - plot.left);
    const py = y => plot.bottom - (y - ymin) / yspan * (plot.bottom - plot.top);
    ctx.fillStyle = '#16352d';
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);
    ctx.font = '10px monospace';
    ctx.lineWidth = 1;

    const xstep = niceStep(xspan);
    for (let i = 0; i < 18; i++) {
      const value = (Math.ceil(xmin / xstep) + i) * xstep;
      if (value > xmax) break;
      const x = px(value);
      ctx.strokeStyle = Math.abs(value) < xstep * 1e-6 ? '#a3bb9f' : '#406153';
      ctx.beginPath(); ctx.moveTo(x, plot.top); ctx.lineTo(x, plot.bottom); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d7eccd';
      ctx.fillText(format(value), x, plot.bottom + 14, 49);
    }

    const ystep = niceStep(yspan);
    for (let i = 0; i < 18; i++) {
      const value = (Math.ceil(ymin / ystep) + i) * ystep;
      if (value > ymax) break;
      const y = py(value);
      ctx.strokeStyle = Math.abs(value) < ystep * 1e-6 ? '#a3bb9f' : '#406153';
      ctx.beginPath(); ctx.moveTo(plot.left, y); ctx.lineTo(plot.right, y); ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillStyle = '#d7eccd';
      ctx.fillText(format(value), plot.left - 4, y + 3, 36);
    }
    ctx.strokeStyle = '#83a28c';
    ctx.strokeRect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);

    let drewCurve = false;
    for (const {label, source, color, offset, evaluate} of curves) {
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(`${label}(x) = ${source}`, offset, 14, 146);
      ctx.save();
      ctx.beginPath();
      ctx.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let previous = null;
      for (let i = 0; i <= 640; i++) {
        const x = xmin + xspan * i / 640;
        const value = evaluate({ x });
        const y = py(value);
        if (!Number.isFinite(y) || Math.abs(y) > 10000) {
          previous = null;
          continue;
        }
        if (y >= plot.top && y <= plot.bottom) drewCurve = true;
        const crossesWindow = previous !== null &&
          ((previous < plot.top && y > plot.bottom) || (previous > plot.bottom && y < plot.top));
        if (previous === null || crossesWindow) ctx.moveTo(px(x), y);
        else ctx.lineTo(px(x), y);
        previous = y;
      }
      ctx.stroke();
      ctx.restore();
    }
    canvas.setAttribute('aria-label', `Graphique de ${curves.map(curve => curve.source).join(' et ')}, x de ${xmin} à ${xmax}, y de ${ymin} à ${ymax}.`);
    showMessage('graph-message', drewCurve ? '' : 'Aucune courbe visible dans cette fenêtre.');
  }

  function tableRows(id, rows, rowHeading = false) {
    const fragment = document.createDocumentFragment();
    for (const [label, value] of rows) {
      const row = document.createElement('tr');
      const left = document.createElement(rowHeading ? 'th' : 'td');
      if (rowHeading) left.scope = 'row';
      left.textContent = label;
      const right = document.createElement('td');
      right.textContent = typeof value === 'number' ? format(value) : value;
      row.append(left, right);
      fragment.append(row);
    }
    get(id).replaceChildren(fragment);
  }

  function calculateSequence() {
    const fields = sequenceForm.elements;
    const recursive = fields.kind.value === 'recursive';
    const start = fields.start.valueAsNumber;
    const count = fields.count.valueAsNumber;
    if (!Number.isInteger(start) || !Number.isInteger(count) ||
        !within(start, 0, 1e6) || !within(count, 1, 100)) fail('Vérifiez l’indice et le nombre de termes.');

    const evaluate = compile(fields.formula.value, recursive ? ['n', 'u'] : ['n']);
    let u = recursive ? finite(compile(fields.initial.value)({})) : 0;
    const rows = [];
    for (let offset = 0; offset < count; offset++) {
      const n = start + offset;
      if (!recursive) u = finite(evaluate({ n }));
      rows.push([n, u]);
      if (recursive && offset < count - 1) u = finite(evaluate({ n, u }));
    }
    tableRows('terms', rows);
    get('sequence').scrollTop = 0;
  }

  function calculateStatistics() {
    const source = statsForm.elements.values.value.trim();
    const tokens = source ? source.split(/[;\s]+/u).filter(Boolean) : [];
    if (!within(tokens.length, 1, 500)) fail('Saisissez de 1 à 500 valeurs.');
    const values = tokens.map(token => {
      if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/iu.test(token)) fail(`Valeur invalide « ${token} ».`);
      const value = Number(token.replace(',', '.'));
      if (!within(value, -1e150, 1e150)) fail('Valeur hors limites.');
      return value;
    }).sort((left, right) => left - right);
    const count = values.length;
    let mean = 0;
    let squareSum = 0;
    for (const [index, value] of values.entries()) {
      const delta = value - mean;
      mean += delta / (index + 1);
      squareSum += delta * (value - mean);
    }
    const middle = Math.floor(count / 2);
    const median = count % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
    tableRows('statistics', [
      ['Effectif', count], ['Moyenne', mean], ['Médiane', median],
      ['Minimum', values[0]], ['Maximum', values[count - 1]],
      ['Q1', values[Math.ceil(count / 4) - 1]], ['Q3', values[Math.ceil(3 * count / 4) - 1]],
      ['Écart type σ', Math.sqrt(Math.max(0, squareSum / count))],
      ['Écart type s', count > 1 ? Math.sqrt(Math.max(0, squareSum / (count - 1))) : '—'],
    ], true);
    get('stats').scrollTop = 0;
  }

  sequenceForm.elements.kind.addEventListener('change', event => {
    const recursive = event.target.value === 'recursive';
    const formula = sequenceForm.elements.formula;
    if (recursive && formula.value === '2*n+1') formula.value = '2*u+1';
    if (!recursive && formula.value === '2*u+1') formula.value = '2*n+1';
    get('initial-label').hidden = !recursive;
    get('sequence-hint').textContent = recursive
      ? 'n désigne l’indice courant, u le terme courant. L’expression donne u(n+1).'
      : 'n désigne l’indice du terme.';
  });

  function renderTool(form, tool, errorId) {
    const focused = shadow.activeElement;
    if (focused && form.contains(focused)) focused.blur();
    try {
      tool();
      showMessage(errorId, '');
      form.closest('details').open = false;
      get(mode).scrollTop = 0;
    } catch (error) {
      showMessage(errorId, error.message);
      get(errorId).scrollIntoView({block: 'nearest'});
    }
  }

  const tools = new Map([
    ['graph', [graphForm, drawGraph, 'graph-error']],
    ['sequence', [sequenceForm, calculateSequence, 'sequence-error']],
    ['stats', [statsForm, calculateStatistics, 'stats-error']],
  ]);

  for (const [form, run, errorId] of tools.values()) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      renderTool(form, run, errorId);
    });
  }

  function renderHistory() {
    const fragment = document.createDocumentFragment();
    for (const entry of settings.history) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${entry.expression} = ${format(entry.value)}`;
      button.addEventListener('click', () => {
        expression.value = entry.expression;
        expression.setSelectionRange(expression.value.length, expression.value.length);
        get('answer').textContent = format(entry.value);
        showMessage('calc-note', '');
        justEvaluated = false;
        selectMode('calc');
      });
      row.append(button);
      fragment.append(row);
    }
    get('history-list').replaceChildren(fragment);
    get('history-empty').hidden = settings.history.length > 0;
    get('history').scrollTop = 0;
  }

  function currentChatURL() {
    try {
      const url = new URL(chatFrame?.contentWindow.location.href);
      return url.origin === location.origin ? url.href : null;
    } catch {
      return null;
    }
  }

  const composerSelector = '#prompt-textarea, #mobile-composer-prompt, [data-testid="prompt-textarea"]';
  const chatPlusSelector = [
    '#composer-plus-btn',
    '[data-testid="composer-plus-btn"]',
    'button[data-octane-native-image-menu-trigger]',
    'button[aria-label="Add files and more" i]',
    'button[aria-label="Add photos & files" i]',
    'button[aria-label="Add photos and files" i]',
    'button[aria-label^="Ajouter des fichiers" i]',
    'button[aria-label^="Ajouter des photos" i]',
  ].join(',');
  const attachmentMenuSelector = [
    '[data-octane-native-image-menu]',
    '[data-mobile-composer-attachments-menu]',
    '[data-testid="composer-attachments-menu"]',
  ].join(',');
  const attachActionLabel = /^(?:add photos (?:&|and) files|add files|upload (?:photos|files)|take (?:a )?photo|camera|appareil photo|prendre une photo|ajouter des (?:fichiers|photos))(?:$|[\s.])/iu;

  function visibleMenu(menu) {
    return menu && !menu.closest('[hidden], [aria-hidden="true"], [data-state="closed"]') &&
      menu.getClientRects().length && menu.ownerDocument.defaultView.getComputedStyle(menu).visibility === 'visible';
  }

  function chatAttachmentMenu(doc, trigger) {
    const linked = doc.getElementById(trigger.getAttribute('aria-controls') ?? '');
    if (visibleMenu(linked) && linked.matches(`[role="menu"], [role="dialog"], [popover], ${attachmentMenuSelector}`)) return linked;

    for (const menu of doc.querySelectorAll(`${attachmentMenuSelector}, [role="menu"], [role="dialog"], [popover]`)) {
      if (!visibleMenu(menu)) continue;
      if (menu.matches(attachmentMenuSelector)) return menu;
      if (trigger.id && (menu.getAttribute('aria-labelledby') ?? '').split(/\s+/u).includes(trigger.id)) return menu;
      const actions = menu.querySelectorAll('button, [role="menuitem"]');
      if ([...actions].some(action => attachActionLabel.test(
        (action.getAttribute('aria-label') || action.textContent).trim()))) return menu;
    }
    return null;
  }

  function connectChatCamera(doc) {
    disconnectChatCamera?.();
    if (!doc?.documentElement) return;

    const companion = get('chat-camera-menu');
    let trigger = null;
    let entry = null;
    let fallbackTimer = 0;

    const dismiss = () => {
      window.clearTimeout(fallbackTimer);
      trigger = null;
      entry?.remove();
      entry = null;
      companion.hidden = true;
    };

    function addEntry() {
      if (!trigger?.isConnected || mode !== 'chat') return;
      const menu = chatAttachmentMenu(doc, trigger);
      if (!menu || menu.contains(entry)) return;

      entry?.remove();
      entry = doc.createElement('button');
      entry.type = 'button';
      entry.dataset.atelierCameraEntry = '';
      entry.textContent = 'Caméra web · Atelier';
      if (menu.matches('[role="menu"]')) entry.setAttribute('role', 'menuitem');
      entry.style.cssText = 'display:block;width:100%;min-height:40px;padding:8px 12px;text-align:start;font:inherit;' +
        'color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;cursor:pointer';
      entry.addEventListener('click', event => {
        if (!event.isTrusted || mode !== 'chat') return;
        event.stopPropagation();
        menu.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
        openChatCamera();
      });
      menu.prepend(entry);
      companion.hidden = true;
    }

    function activateMenu(event) {
      if (mode !== 'chat' || !event.isTrusted) return;
      if (event.target.closest?.('[data-atelier-camera-entry]')) return;
      const plus = event.target.closest?.(chatPlusSelector);
      dismiss();
      if (!plus || plus.matches(':disabled, [aria-disabled="true"]') || !doc.querySelector(composerSelector)) return;

      trigger = plus;
      // Laisser ChatGPT ouvrir son propre menu. Le panneau local sert si aucun menu web n’est repéré.
      fallbackTimer = window.setTimeout(() => {
        if (!trigger?.isConnected || mode !== 'chat') return;
        addEntry();
        if (!entry?.isConnected && trigger.getAttribute('aria-expanded') !== 'false') companion.hidden = false;
      }, 260);
    }

    const observer = new MutationObserver(addEntry);
    observer.observe(doc.documentElement, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'aria-expanded', 'data-state'],
    });
    doc.addEventListener('click', activateMenu, true);
    dismissChatCamera = dismiss;
    disconnectChatCamera = () => {
      observer.disconnect();
      doc.removeEventListener('click', activateMenu, true);
      dismiss();
      dismissChatCamera = null;
      disconnectChatCamera = null;
    };
  }

  function loadChat() {
    if (chatFrame) return;
    const frame = document.createElement('iframe');
    frame.src = chatBase;
    frame.title = 'ChatGPT';
    chatFrame = frame;
    showMessage('chat-message', 'Chargement de ChatGPT…');
    frame.addEventListener('load', () => {
      if (chatFrame !== frame) return;
      const available = currentChatURL() && frame.contentDocument?.body;
      showMessage('chat-message', available ? '' : 'Ouvrez ChatGPT en plein écran pour continuer.');
      connectChatCamera(available ? frame.contentDocument : null);
      connectChatReading(available ? frame.contentDocument : null);
      if (available) enableModeSwipes(frame.contentDocument);
    });
    get('chat').append(frame);
  }

  function selectMode(next) {
    if (!modes.includes(next)) return;
    setScreenMenu(false);
    if (!calibrationForm.hidden) closeCalibration();
    if (mode === 'camera' && next !== 'camera') stopCamera();
    if (next !== 'chat') dismissChatCamera?.();
    mode = next;
    display.dataset.screen = mode;
    queueCaret();
    for (const id of modes) {
      if (id !== 'chat') get(id).hidden = id !== mode;
      const panel = get(`${id}-panel`);
      if (panel) panel.hidden = id !== mode;
    }

    // Le cadre garde son contexte et sa taille pendant les allers-retours.
    const chat = get('chat');
    chat.setAttribute('aria-hidden', String(mode !== 'chat'));
    chat.toggleAttribute('inert', mode !== 'chat');

    const mainMode = mode === 'camera' || mode === 'chat' ? 'chat' : 'calc';
    get('calculator-tools').hidden = mainMode !== 'calc';
    get('camera-open').hidden = mode !== 'chat';
    get('chat-actions').hidden = mode !== 'chat';
    get('camera-actions').hidden = mode !== 'camera';
    for (const button of shadow.querySelectorAll('[data-mode]')) {
      const target = button.dataset.mode;
      const active = target === 'calc' || target === 'chat' ? mainMode : mode;
      button.setAttribute('aria-pressed', String(target === active));
    }

    if (tools.has(mode)) renderTool(...tools.get(mode));
    if (mode === 'history') renderHistory();
    if (mode === 'chat') loadChat();
    else get(mode).scrollTop = 0;
  }

  const swipeControlSelector = [
    'a[href]', 'button', 'input', 'textarea', 'select', 'label', 'summary', '[contenteditable]',
    '[role="button"]', '[role="link"]', '[role="textbox"]', '[role="tab"]',
    '[role="slider"]', '[role="menu"]', '[role="menuitem"]', '[role="dialog"]', 'pre', 'table',
  ].join(',');

  function enableModeSwipes(surface) {
    const passive = {passive: true};
    const canSwipe = () => !app.hidden && (mode === 'calc' || mode === 'chat') &&
      get('screen-menu').hidden && calibrationForm.hidden;
    let start = null;

    surface.addEventListener('touchstart', event => {
      start = null;
      if (!canSwipe() || event.touches.length !== 1 || event.target.closest?.(swipeControlSelector)) return;
      const {identifier, clientX, clientY} = event.touches[0];
      start = {identifier, x: clientX, y: clientY, mode};
    }, passive);

    surface.addEventListener('touchmove', event => {
      if (!start) return;
      // Suivre les contacts de la cible, y compris lors du passage du cadre à la page.
      const touch = event.targetTouches[0];
      if (event.targetTouches.length !== 1 || touch.identifier !== start.identifier) {
        start = null;
        return;
      }
      const vertical = Math.abs(touch.clientY - start.y);
      if (vertical > 12 && vertical >= Math.abs(touch.clientX - start.x)) start = null;
    }, passive);

    surface.addEventListener('touchcancel', () => { start = null; }, passive);
    surface.addEventListener('touchend', event => {
      const gesture = start;
      start = null;
      const touch = event.changedTouches[0];
      if (!gesture || !canSwipe() || mode !== gesture.mode || event.targetTouches.length ||
          touch?.identifier !== gesture.identifier) return;
      const horizontal = touch.clientX - gesture.x;
      const vertical = Math.abs(touch.clientY - gesture.y);
      if (Math.abs(horizontal) < 48 || Math.abs(horizontal) < vertical * 1.5) return;
      if (mode === 'calc' && horizontal < 0) selectMode('chat');
      if (mode === 'chat' && horizontal > 0) selectMode('calc');
    }, passive);
  }

  enableModeSwipes(screen);

  function updateCameraControls() {
    cameraVideo.hidden = !(stream || cameraStarting);
    get('camera-placeholder').hidden = Boolean(photo || (stream && !cameraVideo.paused));
    get('camera-start').hidden = Boolean(photo || stream || cameraStarting);
    get('camera-redo').hidden = !photo;
    get('camera-play').hidden = !stream || !cameraVideo.paused;
    get('camera-capture').hidden = Boolean(photo);
    get('camera-capture').disabled = !stream || capturing || cameraVideo.paused || cameraVideo.readyState < 2;
    get('camera-attach').hidden = !photo;
    get('camera-attach').disabled = Boolean(attachmentCheck);
    get('camera-save').hidden = !photo;
    get('chat-photo-save').hidden = !photo;
  }

  function stopCamera() {
    cameraRun++;
    cameraStarting = false;
    capturing = false;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    cameraVideo.srcObject = null;
    updateCameraControls();
  }

  function discardPhoto() {
    if (photo) showMessage('chat-photo-status', '');
    attachmentCheck?.abort();
    attachmentCheck = null;
    lastAttachmentTransfer = null;
    photo = null;
    photoAttached = false;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = null;
    cameraImage.hidden = true;
    cameraImage.removeAttribute('src');
    showMessage('camera-dimensions', '');
    updateCameraControls();
  }

  function holdPhoto(file) {
    discardPhoto();
    photoURL = URL.createObjectURL(file);
    photo = file;
    cameraImage.src = photoURL;
    cameraImage.hidden = false;
    showMessage('camera-status', '');
    updateCameraControls();
  }

  async function showCameraPermission(run) {
    let state = 'non communiqué par Safari';
    try {
      const permission = await navigator.permissions?.query({name: 'camera'});
      const labels = {denied: 'refusée', granted: 'accordée', prompt: 'à demander'};
      state = labels[permission?.state] ?? state;
    } catch {
      // Des versions de Safari ne reconnaissent pas la permission caméra dans cette API.
    }
    if (run === cameraRun) showMessage('camera-diagnostic', `Autorisation caméra Safari : ${state}.`);
  }

  function showCameraError(stage, error, message) {
    showMessage('camera-status', `${message} (${stage} · ${error?.name ?? 'Erreur inconnue'})`);
  }

  async function playCamera() {
    if (!stream) return;
    const run = cameraRun;
    try {
      await cameraVideo.play();
      if (run === cameraRun) showMessage('camera-status', '');
    } catch (error) {
      if (run === cameraRun) {
        showCameraError('video.play', error, 'Le flux est ouvert. Touchez Démarrer l’aperçu pour lancer la vidéo.');
      }
    } finally {
      if (run === cameraRun) updateCameraControls();
    }
  }

  async function startCamera() {
    stopCamera();
    discardPhoto();
    const run = cameraRun;
    showMessage('camera-diagnostic', '');
    showCameraPermission(run);
    if (!navigator.mediaDevices?.getUserMedia) {
      showMessage('camera-status', 'getUserMedia indisponible. Ouvrez chatgpt.com dans un onglet Safari ou utilisez l’appareil photo iOS dans le menu.');
      return;
    }

    cameraVideo.playsInline = true;
    cameraVideo.defaultMuted = true;
    cameraVideo.muted = true;
    cameraStarting = true;
    showMessage('camera-status', 'Autorisez la caméra pour afficher l’aperçu.');
    updateCameraControls();
    const media = navigator.mediaDevices;
    const facingMode = {ideal: 'environment'};
    try {
      let captured;
      try {
        captured = await media.getUserMedia({
          audio: false, video: {facingMode, width: {ideal: 4096}, height: {ideal: 3072}},
        });
      } catch (error) {
        if (run !== cameraRun) return;
        if (!['OverconstrainedError', 'NotReadableError'].includes(error.name)) throw error;
        captured = await media.getUserMedia({audio: false, video: {facingMode}});
      }
      if (run !== cameraRun || document.hidden) {
        captured.getTracks().forEach(track => track.stop());
        if (run === cameraRun) pauseCamera();
        return;
      }

      stream = captured;
      cameraStarting = false;
      for (const track of captured.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (run === cameraRun) pauseCamera();
        });
      }
      updateCameraControls();
      cameraVideo.srcObject = stream;
      showCameraPermission(run);
      await playCamera();
    } catch (error) {
      if (run !== cameraRun) return;
      stopCamera();
      showCameraPermission(cameraRun);
      const messages = {
        NotAllowedError: 'Accès refusé. Dans Safari sur chatgpt.com, ouvrez Menu de la page → Réglages du site web → Appareil photo et choisissez Autoriser.',
        NotReadableError: 'La caméra est occupée ou inaccessible. Fermez les autres applications ou onglets qui l’utilisent, puis réessayez.',
        NotFoundError: 'Safari ne trouve aucune caméra disponible.',
        OverconstrainedError: 'Safari ne trouve aucun réglage vidéo compatible.',
        SecurityError: 'Safari ou un réglage de sécurité bloque la caméra pour cette page.',
      };
      showCameraError('getUserMedia', error, messages[error.name] ?? 'L’aperçu intégré n’a pas pu démarrer. Réessayez depuis un onglet Safari.');
    }
  }

  function pauseCamera() {
    stopCamera();
    if (mode === 'camera' && !photo) showMessage('camera-status', 'Caméra arrêtée.');
  }

  async function takeFullResolutionPhoto(track, run) {
    const camera = new window.ImageCapture(track);
    const best = {};
    try {
      const {imageWidth, imageHeight} = await camera.getPhotoCapabilities();
      if (imageWidth?.max > 0) best.imageWidth = imageWidth.max;
      if (imageHeight?.max > 0) best.imageHeight = imageHeight.max;
    } catch {
      // L’appareil peut prendre une photo sans exposer les dimensions configurables.
    }
    if (run !== cameraRun) return;
    if (Object.keys(best).length) {
      try {
        return await camera.takePhoto(best);
      } catch {
        if (run !== cameraRun) return;
      }
    }
    return camera.takePhoto();
  }

  async function capturePhoto() {
    const track = stream?.getVideoTracks()[0];
    if (!track || capturing || cameraVideo.paused || cameraVideo.readyState < 2) return;

    const run = cameraRun;
    capturing = true;
    updateCameraControls();
    showMessage('camera-status', 'Capture en cours…');

    try {
      let blob;
      if (typeof window.ImageCapture === 'function') {
        try {
          blob = await takeFullResolutionPhoto(track, run);
        } catch {
          // Le flux vidéo reste disponible si la capture d’une photo native échoue.
        }
      }
      if (run !== cameraRun) return;
      if (!blob?.size) {
        const canvas = document.createElement('canvas');
        canvas.width = cameraVideo.videoWidth;
        canvas.height = cameraVideo.videoHeight;
        const context = canvas.getContext('2d');
        if (!context || !canvas.width || !canvas.height) fail('Image indisponible.');
        context.drawImage(cameraVideo, 0, 0);
        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.97));
      }
      if (run !== cameraRun) return;
      if (!blob?.size) fail('Image indisponible.');

      const suffix = {'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp'}[blob.type] || 'img';
      const date = new Date().toISOString().replace(/[:.]/g, '-');
      holdPhoto(new File([blob], `atelier-${date}.${suffix}`, {type: blob.type}));
      stopCamera();
    } catch {
      if (run !== cameraRun) return;
      capturing = false;
      updateCameraControls();
      showMessage('camera-status', 'La capture a échoué. Réessayez ou ouvrez Appareil photo iOS dans le menu.');
    }
  }

  const attachmentEditorSelector = 'textarea:not([readonly]):not(:disabled), [contenteditable="true"], [contenteditable="plaintext-only"]';
  const attachmentComposerContainer = 'form, [data-testid="composer"], [data-mobile-composer], #composer-background';
  const attachmentEditorLabel = /^(?:demander a chatgpt|demandez a chatgpt|ecrivez a chatgpt|poser une question a chatgpt|posez une question a chatgpt|discussion avec chatgpt|message a chatgpt|ask chatgpt|message chatgpt|chat with chatgpt)(?:[ .!?…]|$)/iu;

  function findAttachmentComposer(doc) {
    function visible(editor) {
      return !editor.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"], [inert]') &&
        editor.getClientRects().length && doc.defaultView.getComputedStyle(editor).visibility === 'visible';
    }

    for (const match of doc.querySelectorAll(composerSelector)) {
      if (match.matches(attachmentEditorSelector) && visible(match)) return match;
      const child = [...match.querySelectorAll(attachmentEditorSelector)].find(visible);
      if (child) return child;
    }

    const editors = [...doc.querySelectorAll(attachmentEditorSelector)].filter(visible);
    const labeled = editors.filter(editor => {
      const labels = [
        editor.getAttribute('aria-label'),
        editor.getAttribute('placeholder'),
        editor.getAttribute('data-placeholder'),
        editor.querySelector('[data-placeholder]')?.getAttribute('data-placeholder'),
      ];
      return labels.some(label => label && attachmentEditorLabel.test(label.normalize('NFD').replace(/\p{M}/gu, '').trim()));
    });
    if (labeled.length === 1) return labeled[0];
    const scoped = (labeled.length ? labeled : editors).filter(editor =>
      editor.closest(attachmentComposerContainer)?.querySelector(chatPlusSelector));
    return scoped.length === 1 ? scoped[0] : null;
  }

  const chatSendSelector = [
    'button[type="submit"]', 'button[data-composer-submit]', 'button[data-testid="send-button"]',
    'button[data-mobile-composer-send]', 'button#composer-submit-button', 'button[aria-label="Envoyer" i]',
    'button[aria-label="Send message" i]', 'button[aria-label="Envoyer un message" i]',
    'button[aria-label="Envoyer le message" i]',
  ].join(',');
  const chatDraftAttachmentSelector = [
    '[data-file-name]', '[data-filename]', '[data-mobile-composer-attachment]',
    '[data-composer-attachment]', '[data-testid="file-attachment"]', '[data-testid^="file-attachment-"]',
    'img', '[role="progressbar"]', '[aria-busy="true"]',
    'button[aria-label^="Remove attachment" i]', 'button[aria-label^="Supprimer la pièce jointe" i]',
  ].join(',');
  const chatTurnSelector = '[data-conversation-transcript] [data-message-role], ' +
    '[data-message-author-role="user"], [data-message-author-role="assistant"], [data-turn="user"], [data-turn="assistant"]';
  const chatTranscriptSelector = `${chatTurnSelector}, [data-conversation-transcript], [role="log"]`;
  const chatStopSelector = 'button[data-testid="stop-button"], button[aria-label^="Stop generating" i], ' +
    'button[aria-label^="Arrêter la génération" i]';
  const normalizeChatText = value => value.replace(/[\u200B\uFEFF]/gu, '').replace(/\s+/gu, ' ').trim();

  function connectChatReading(doc) {
    disconnectChatReading?.();
    if (!doc?.documentElement) return;

    const toggle = get('chat-reading-toggle');
    const events = new AbortController();
    const listener = {capture: true, signal: events.signal};
    const sentFiles = new WeakMap();
    let pending = null;
    let reading = null;
    let checkTimer = 0;
    let statusTimer = 0;
    toggle.hidden = false;

    const rootOf = editor => editor?.closest('form') ?? editor?.closest(attachmentComposerContainer);
    const draftText = editor => normalizeChatText(editor.value ?? editor.textContent);
    const fileInputs = root => [...(root.elements ?? root.querySelectorAll('input[type="file"]'))].filter(input => input.files?.length);
    const hasFileSelection = (root, submitted) => fileInputs(root).some(input => [...input.files].some(file =>
      !sentFiles.get(input)?.includes(file) && !submitted?.get(input)?.includes(file)));
    const hasAttachmentPreview = root => [...root.querySelectorAll(chatDraftAttachmentSelector)].some(node => {
      if (node.closest('[hidden], [data-state="closed"]')) return false;
      if (reading?.root !== root) return node.getClientRects().length;
      // En lecture, le formulaire est masqué. Vérifier les éléments qu’il afficherait à la réouverture.
      for (let element = node; element !== root; element = element.parentElement) {
        const style = doc.defaultView.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      return true;
    });
    const hasDraft = (root, editor, submitted) => Boolean(draftText(editor)) || hasAttachmentPreview(root) ||
      hasFileSelection(root, submitted) ||
      Boolean(attachmentCheck || (photo && !photoAttached));
    const turns = () => [...doc.querySelectorAll(chatTurnSelector)];
    const role = node => node.dataset.messageRole ?? node.dataset.messageAuthorRole ?? node.dataset.turn;
    const turnId = node => node.dataset.messageId ?? node.dataset.turnId ?? node.dataset.testid ?? (node.id || node);
    const sameThread = (previous, current) => previous === current || (previous === '/' && /^\/u?c\/[^/]+\/?$/u.test(current));

    function feedback(message) {
      window.clearTimeout(statusTimer);
      showMessage('chat-reading-status', message);
      if (message) statusTimer = window.setTimeout(() => showMessage('chat-reading-status', ''), 4000);
    }

    function watch() {
      if (!checkTimer) checkTimer = window.setInterval(inspect, 350);
    }

    function reveal(focus = false) {
      pending = null;
      window.clearInterval(checkTimer);
      checkTimer = 0;
      feedback('');
      if (!reading) return;
      const {root, editor, displayValue, displayPriority} = reading;
      reading = null;
      if (root.style.getPropertyValue('display') === 'none' && root.style.getPropertyPriority('display') === 'important') {
        root.style.setProperty('display', displayValue, displayPriority);
      }
      toggle.textContent = 'Lecture';
      if (focus) (editor.isConnected ? editor : findAttachmentComposer(doc))?.focus({preventScroll: true});
    }

    function hide(root, editor, path) {
      reading = {root, editor, path, displayValue: root.style.getPropertyValue('display'),
        displayPriority: root.style.getPropertyPriority('display')};
      pending = null;
      feedback('');
      toggle.textContent = 'Écrire';
      root.style.setProperty('display', 'none', 'important');
      // Une restauration du brouillon peut modifier textarea.value sans mutation du document.
      watch();
      if (photoAttached) showMessage('chat-photo-status', '');
    }

    function recordSend(event) {
      if (!event.isTrusted || mode !== 'chat' || reading) return;
      const button = event.type === 'click' ? event.target.closest?.(chatSendSelector) : null;
      if (event.type === 'click' && (!button || button.matches(':disabled, [aria-disabled="true"]') ||
          /^(?:arr[eê]ter|stop)\b/iu.test(button.getAttribute('aria-label') ?? ''))) return;
      if (event.type === 'keydown' && (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.repeat)) return;
      const editor = findAttachmentComposer(doc);
      const root = rootOf(editor);
      if (!root || root.closest('[role="dialog"]')) return;
      if (button && !root.contains(button) || event.type === 'keydown' && !editor.contains(event.target) ||
          event.type === 'submit' && event.target !== editor.closest('form')) return;

      const text = draftText(editor);
      if (!text && !hasAttachmentPreview(root) && !hasFileSelection(root)) return;
      if (pending?.editor === editor && pending.text === text && Date.now() < pending.expires) return;

      const submitted = new Map();
      for (const input of fileInputs(root)) {
        const files = [...input.files].filter(file => !sentFiles.get(input)?.includes(file) &&
          ((photoAttached && lastAttachmentTransfer?.doc === doc && lastAttachmentTransfer.file === file) ||
            visiblePhotoPreviews(editor, file.name).length));
        if (files.length) submitted.set(input, files);
      }
      pending = {editor, text, submitted, path: doc.location.pathname,
        oldTurns: new Set(turns().map(turnId)), expires: Date.now() + 2 * 60_000};
      watch();
    }

    function inspect() {
      if (!reading && !pending) return;
      const path = doc.location?.pathname;
      if (!path) {
        reveal();
        return;
      }
      if (reading) {
        const {root, editor} = reading;
        if (!sameThread(reading.path, path) || !root.isConnected || !root.contains(editor) ||
            root.style.getPropertyValue('display') !== 'none' || root.querySelector(chatTranscriptSelector) ||
            hasDraft(root, editor)) reveal();
        else reading.path = path;
        return;
      }
      if (Date.now() >= pending.expires || !sameThread(pending.path, path)) {
        reveal();
        return;
      }

      const editor = findAttachmentComposer(doc);
      const root = rootOf(editor);
      if (!root || root.querySelector(chatTranscriptSelector) || hasDraft(root, editor, pending.submitted)) return;
      const retry = root.querySelector('[data-composer-submission-retry]');
      if (retry?.getClientRects().length) return;
      const newTurns = turns().filter(turn => !pending.oldTurns.has(turnId(turn)));
      const user = newTurns.findIndex(turn => role(turn) === 'user' && (!pending.text ||
        normalizeChatText(turn.querySelector('[data-user-message-copy]')?.textContent ?? turn.textContent).includes(pending.text.slice(0, 100))));
      if (user < 0) return;
      const generating = [...doc.querySelectorAll(chatStopSelector)].some(button => button.getClientRects().length);
      const replied = newTurns.slice(user + 1).some(turn => role(turn) === 'assistant' &&
        (normalizeChatText(turn.innerText ?? '') || turn.querySelector('img')) && !turn.querySelector('[role="alert"]') &&
        !turn.closest('[role="alert"], [data-state="error"], [data-message-status="error"]'));
      if (!generating && !replied) return;

      // Le sélecteur peut conserver sa valeur après le départ de la pièce jointe du brouillon.
      for (const [input, files] of pending.submitted) sentFiles.set(input, files);
      hide(root, editor, path);
    }

    function onDraftChange(event) {
      const input = event.target.matches?.('input[type="file"]');
      if (input) sentFiles.delete(event.target);
      const editor = event.target.closest?.(attachmentEditorSelector);
      if (input || (event.type === 'drop' && event.dataTransfer?.files.length) ||
          (event.isTrusted && editor && draftText(editor))) reveal();
      else inspect();
    }

    toggle.addEventListener('click', () => {
      if (reading) {
        reveal(true);
        return;
      }
      const editor = findAttachmentComposer(doc);
      const root = rootOf(editor);
      if (!root || root.querySelector(chatTranscriptSelector)) {
        feedback('La zone de saisie ChatGPT est introuvable.');
      } else if (hasDraft(root, editor)) {
        feedback('Envoie ou efface le brouillon avant de passer en lecture.');
      } else {
        hide(root, editor, doc.location.pathname);
      }
    }, {signal: events.signal});
    for (const type of ['click', 'keydown', 'submit']) doc.addEventListener(type, recordSend, listener);
    for (const type of ['input', 'change', 'drop']) doc.addEventListener(type, onDraftChange, listener);
    doc.defaultView.addEventListener('popstate', event => {
      if (event.isTrusted) reveal();
    }, listener);
    const observer = new MutationObserver(inspect);
    observer.observe(doc.documentElement, {
      childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['id', 'style', 'hidden', 'data-file-name', 'data-filename', 'data-state', 'data-testid',
        'data-message-id', 'data-message-role', 'data-turn-id', 'data-message-status', 'aria-busy', 'aria-hidden'],
    });

    revealChatComposer = reveal;
    disconnectChatReading = () => {
      observer.disconnect();
      events.abort();
      reveal();
      toggle.hidden = true;
      revealChatComposer = null;
      disconnectChatReading = null;
    };
  }

  function attachmentDocumentURL(doc) {
    try {
      const url = new URL(doc?.URL);
      return url.origin === location.origin ? url.href : null;
    } catch {
      return null;
    }
  }

  async function getAttachmentContext(signal) {
    // Certaines interfaces remontent le champ après le retour au mode ChatGPT.
    let unavailable;
    for (let attempt = 0; attempt < 9 && !signal.aborted; attempt++) {
      let doc;
      try {
        doc = chatFrame?.contentDocument;
      } catch {
        // Safari peut refuser l’accès à un cadre qui a changé d’origine.
      }
      const url = attachmentDocumentURL(doc);
      if (!doc) unavailable = 'Atelier ne peut pas lire le document ChatGPT dans le cadre.';
      else if (!url) unavailable = 'La page intégrée n’est pas accessible comme page chatgpt.com.';
      else {
        const composer = findAttachmentComposer(doc);
        if (composer) return {doc, url, composer};
        unavailable = 'Le champ de saisie ChatGPT n’a pas été reconnu dans le cadre.';
      }
      if (attempt < 8) await new Promise(resolve => window.setTimeout(resolve, 150));
    }
    return {unavailable};
  }

  function composerPhotoInput(doc, composer, file) {
    const mobilePickers = ['photos', 'files'].map(source =>
      doc.querySelector(`input[type="file"][data-octane-native-image-picker-source="${source}"]`));
    const known = doc.querySelectorAll([
      'input[type="file"]#upload-photos',
      'input[type="file"]#upload-files',
      'input[type="file"]#upload-file',
      'input[type="file"][data-mobile-composer-file-input]',
      'input[type="file"]#file-upload',
      'input[type="file"][data-testid="file-upload-input"]',
    ].join(','));
    const container = composer.closest(attachmentComposerContainer);
    const nearby = container?.querySelectorAll('input[type="file"]') ?? [];
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    return [...mobilePickers, ...known, ...nearby].find(input => {
      if (!input || input.matches(':disabled, [aria-disabled="true"], [webkitdirectory], [capture]')) return false;
      const filters = input.accept.toLowerCase().split(',').map(token => token.trim()).filter(Boolean);
      return !filters.length || filters.some(filter => filter === type || filter === '*/*' ||
        (filter === 'image/*' && type.startsWith('image/')) ||
        (filter.startsWith('.') && name.endsWith(filter)));
    });
  }

  function offerPhotoToComposer(doc, composer, file) {
    const frameWindow = doc.defaultView;
    let transfer;
    try {
      transfer = new frameWindow.DataTransfer();
      transfer.items.add(file);
    } catch {
      return false;
    }

    const input = composerPhotoInput(doc, composer, file);
    if (input) {
      try {
        input.files = transfer.files;
        const picked = input.files[0];
        if (input.files.length !== 1 || picked.name !== file.name || picked.size !== file.size) fail('Fichier indisponible.');
      } catch {
        // Safari peut interdire l’affectation au sélecteur. Essayer le dépôt pris en charge par le compositeur.
        return dropPhotoOnComposer(composer, frameWindow, transfer);
      }
      input.dispatchEvent(new frameWindow.Event('input', {bubbles: true, composed: true}));
      input.dispatchEvent(new frameWindow.Event('change', {bubbles: true}));
      return true;
    }

    return dropPhotoOnComposer(composer, frameWindow, transfer);
  }

  function dropPhotoOnComposer(composer, frameWindow, transfer) {
    try {
      const drop = new frameWindow.DragEvent('drop', {
        dataTransfer: transfer, bubbles: true, cancelable: true, composed: true,
      });
      if (drop.dataTransfer?.files.length !== 1) return false;
      composer.dispatchEvent(drop);
      return true;
    } catch {
      return false;
    }
  }

  function visiblePhotoPreviews(composer, name) {
    const root = composer.closest(attachmentComposerContainer) ?? composer.parentElement;
    const candidates = root.querySelectorAll([
      'img[alt]', '[data-file-name]', '[data-filename]',
      '[data-testid*="attachment" i]', '[data-mobile-composer-attachment]',
      'button[aria-label]', 'button[title]', '[title]',
    ].join(','));
    return [...candidates].filter(node => {
      const rect = node.getBoundingClientRect();
      const view = node.ownerDocument.defaultView;
      if (node.matches('input, textarea, [contenteditable]') ||
          node.closest('[hidden], [aria-hidden="true"], [role="alert"], [role="status"], [data-state="error"]') ||
          !rect.width || !rect.height || rect.bottom <= 0 || rect.top >= view.innerHeight ||
          rect.right <= 0 || rect.left >= view.innerWidth || view.getComputedStyle(node).visibility !== 'visible') return false;
      const labels = ['alt', 'data-file-name', 'data-filename', 'aria-label', 'title']
        .map(attribute => node.getAttribute(attribute)?.trim());
      if (labels.includes(name)) return true;
      const action = node.getAttribute('aria-label') ?? '';
      if (/^(?:remove|delete|supprimer|retirer)\b/iu.test(action) && action.includes(name)) return true;
      return node.matches('[data-testid*="attachment" i], [data-mobile-composer-attachment]') &&
        node.textContent.trim() === name;
    });
  }

  function waitForPhotoPreview(doc, url, name, before, signal) {
    return new Promise(resolve => {
      function finish(found) {
        observer.disconnect();
        window.clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        doc.removeEventListener('load', inspect, true);
        resolve(found);
      }
      function cancel() { finish(false); }
      function inspect() {
        if (signal.aborted || chatFrame?.contentDocument !== doc || attachmentDocumentURL(doc) !== url) {
          cancel();
          return;
        }
        const composer = findAttachmentComposer(doc);
        if (!composer) return;
        const previews = visiblePhotoPreviews(composer, name);
        if (previews.length <= before.size) return;
        if (previews.some(node => {
          if (before.has(node) || node.closest('[aria-busy="true"], [data-state="loading"], [data-state="uploading"]')) return false;
          const attachment = node.closest('[data-testid*="attachment" i], [data-mobile-composer-attachment]');
          if (attachment?.querySelector('[role="progressbar"], [aria-busy="true"]')) return false;
          const image = node.matches('img') ? node : attachment?.querySelector('img');
          return !image || (image.complete && image.naturalWidth > 0);
        })) finish(true);
      }
      const observer = new MutationObserver(inspect);
      const timeout = window.setTimeout(cancel, 12000);
      observer.observe(doc.documentElement, {subtree: true, childList: true, characterData: true, attributes: true});
      signal.addEventListener('abort', cancel, {once: true});
      doc.addEventListener('load', inspect, true);
      inspect();
    });
  }

  function showAttachmentFallback(message) {
    showMessage('chat-photo-status', `${message} Menu → Enregistrer la photo, puis + → Ajouter des photos et des fichiers.`);
  }

  async function attachPhoto() {
    const file = photo;
    if (!file || attachmentCheck) return;
    if (file.size > 20_000_000) {
      showMessage('camera-status', 'La photo dépasse la limite de 20 Mo. Vous pouvez enregistrer le fichier original.');
      return;
    }
    if (/\.hei[cf]$/iu.test(file.name) || /heic|heif/iu.test(file.type)) {
      showMessage('camera-status', 'ChatGPT peut refuser le format HEIC. Enregistrez l’original ou reprenez la photo avec la capture intégrée en JPEG.');
      return;
    }

    const check = new AbortController();
    attachmentCheck = check;
    selectMode('chat');
    updateCameraControls();
    showMessage('chat-photo-status', 'Vérification de la vignette dans le brouillon…');

    try {
      const {doc, url, composer, unavailable} = await getAttachmentContext(check.signal);
      if (check.signal.aborted) return;
      if (unavailable) {
        showAttachmentFallback(unavailable);
        return;
      }

      // Une nouvelle tentative dans le même brouillon vérifie la vignette sans envoyer un doublon.
      if (lastAttachmentTransfer?.file !== file || lastAttachmentTransfer.doc !== doc ||
          lastAttachmentTransfer.url !== url) {
        const before = new Set(visiblePhotoPreviews(composer, file.name));
        if (!offerPhotoToComposer(doc, composer, file)) {
          showAttachmentFallback('Safari n’a pas pu remettre la photo au brouillon.');
          return;
        }
        lastAttachmentTransfer = {file, doc, url, before};
      }

      const ready = await waitForPhotoPreview(doc, url, file.name, lastAttachmentTransfer.before, check.signal);
      if (check.signal.aborted) return;
      if (ready) {
        photoAttached = true;
        showMessage('chat-photo-status', 'Pièce jointe visible dans le brouillon ChatGPT.');
      } else {
        showAttachmentFallback('Ajout non confirmé dans le brouillon.');
      }
    } catch {
      if (!check.signal.aborted) showAttachmentFallback('Ajout non confirmé dans le brouillon.');
    } finally {
      if (attachmentCheck === check) {
        attachmentCheck = null;
        updateCameraControls();
      }
    }
  }

  function downloadPhoto() {
    if (!photo || !photoURL) return;
    const link = document.createElement('a');
    link.href = photoURL;
    link.download = photo.name;
    shadow.append(link);
    link.click();
    link.remove();
  }

  function savePhoto() {
    const file = photo;
    if (!file) return;
    const data = {files: [file]};
    try {
      if (navigator.share && navigator.canShare?.(data)) {
        navigator.share(data).catch(error => {
          if (error.name !== 'AbortError' && photo === file) downloadPhoto();
        });
        return;
      }
    } catch {
      // Safari peut refuser le partage de certains fichiers. Garder le téléchargement direct.
    }
    downloadPhoto();
  }

  for (const event of ['loadeddata', 'playing', 'pause']) {
    cameraVideo.addEventListener(event, updateCameraControls);
  }
  cameraVideo.addEventListener('webkitbeginfullscreen', () => {
    if (!stream) return;
    try {
      cameraVideo.webkitExitFullscreen?.();
    } catch {
      // Certaines versions ne permettent de quitter le plein écran que via le bouton système.
    }
    stopCamera();
    showMessage('camera-status', 'Safari a lancé la vidéo en plein écran. Quittez-le si nécessaire, puis réessayez dans un onglet Safari.');
  });
  cameraImage.addEventListener('load', () => {
    if (photo) showMessage('camera-dimensions', `${cameraImage.naturalWidth} × ${cameraImage.naturalHeight} pixels`);
  });
  cameraImage.addEventListener('error', () => {
    if (photo) showMessage('camera-status', 'Safari ne peut pas prévisualiser ce format. Vous pouvez enregistrer le fichier original.');
  });
  cameraFile.addEventListener('change', () => {
    const file = cameraFile.files[0];
    cameraFile.value = '';
    if (file && mode === 'camera') {
      stopCamera();
      holdPhoto(file);
    }
  });

  function openChatCamera() {
    if (mode !== 'chat') return;
    revealChatComposer?.();
    selectMode('camera');
    if (photo && !photoAttached) {
      showMessage('camera-status', '');
    } else {
      startCamera();
    }
  }

  get('camera-open').addEventListener('click', openChatCamera);
  get('chat-menu-camera').addEventListener('click', openChatCamera);
  get('chat-menu-close').addEventListener('click', () => dismissChatCamera?.());
  get('camera-start').addEventListener('click', startCamera);
  get('camera-redo').addEventListener('click', startCamera);
  get('camera-play').addEventListener('click', playCamera);
  get('camera-capture').addEventListener('click', capturePhoto);
  get('camera-attach').addEventListener('click', attachPhoto);
  get('camera-native').addEventListener('click', () => {
    setScreenMenu(false);
    stopCamera();
    showMessage('camera-status', '');
    cameraFile.click();
  });
  for (const id of ['camera-save', 'chat-photo-save']) get(id).addEventListener('click', savePhoto);
  get('camera-cancel').addEventListener('click', () => {
    discardPhoto();
    selectMode('chat');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && stream) pauseCamera();
  });
  window.addEventListener('pagehide', () => {
    if (stream || cameraStarting) pauseCamera();
  });

  shadow.addEventListener('click', event => {
    const button = event.target.closest('[data-mode]');
    if (button) selectMode(button.dataset.mode);
  });

  function setScreenMenu(open) {
    const menu = get('screen-menu');
    menu.hidden = !open;
    get('screen-menu-toggle').setAttribute('aria-expanded', String(open));
    if (open) {
      get('keypad-toggle').hidden = mode !== 'calc';
      menu.scrollTop = 0;
    }
  }

  get('screen-menu-toggle').addEventListener('click', () => {
    const open = get('screen-menu').hidden;
    if (!calibrationForm.hidden) closeCalibration();
    setScreenMenu(open);
  });
  get('calibration-close').addEventListener('click', closeCalibration);

  function closeCalibration() {
    calibrationForm.hidden = true;
    calibrationForm.reset();
    calibrationSample = null;
    get('calibration-toggle').setAttribute('aria-expanded', 'false');
    showMessage('calibration-error', '');
  }

  get('calibration-toggle').addEventListener('click', () => {
    if (!calibrationForm.hidden) {
      closeCalibration();
      return;
    }
    setScreenMenu(false);
    const {width, height} = display.getBoundingClientRect();
    calibrationSample = {width, height};
    calibrationForm.hidden = false;
    get('calibration-toggle').setAttribute('aria-expanded', 'true');
    if (Math.abs((viewport?.scale ?? 1) - 1) > 0.02) {
      calibrationSample = null;
      showMessage('calibration-error', 'Revenez au zoom normal, puis rouvrez le calibrage.');
    }
    calibrationForm.scrollTop = 0;
  });

  calibrationForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!calibrationSample) return;
    const data = new FormData(calibrationForm);
    const read = key => Number(data.get(key).trim().replace(',', '.'));
    const width = Math.round(calibrationSample.width * target.width / read('width'));
    const height = Math.round(calibrationSample.height * target.height / read('height'));
    if (!within(width, 80, 1200) || !within(height, 80, 1200)) {
      showMessage('calibration-error', 'Vérifiez les deux mesures en millimètres.');
      return;
    }
    settings.width = width;
    settings.height = height;
    savePreferences();
    closeCalibration();
    resize();
  });

  get('reset-size').addEventListener('click', () => {
    settings.width = defaults.width;
    settings.height = defaults.height;
    savePreferences();
    closeCalibration();
    resize();
  });

  function openApp() {
    if (!app.hidden || authenticationPage()) return;
    get('launch').hidden = true;
    app.hidden = false;
    setCalcKeypad(false);
    document.documentElement.setAttribute(activeAttribute, '');
    routeWatcher = window.setInterval(() => {
      // Le site peut naviguer vers la connexion sans recharger le document.
      if (authenticationPage()) closeApp();
    }, 350);
    resize();
    queueCaret();
  }

  function closeApp() {
    window.clearInterval(routeWatcher);
    disconnectChatCamera?.();
    disconnectChatReading?.();
    chatFrame?.remove();
    chatFrame = null;
    selectMode('calc');
    discardPhoto();
    showMessage('chat-photo-status', '');
    closeCalibration();
    app.hidden = true;
    document.documentElement.removeAttribute(activeAttribute);
    get('launch').hidden = authenticationPage();
    if (location.hash === shortcut) {
      const url = new URL(location.href);
      url.hash = '';
      window.history.replaceState(window.history.state, '', url.href);
    }
  }

  get('launch').addEventListener('click', openApp);
  get('exit').addEventListener('click', closeApp);
  get('chat-full').addEventListener('click', () => {
    const url = currentChatURL() ?? chatBase;
    closeApp();
    if (url !== location.href) location.assign(url);
  });
  window.addEventListener('resize', queueResize);
  viewport?.addEventListener('resize', queueResize);
  viewport?.addEventListener('scroll', queueResize);
  function syncLaunch() {
    if (authenticationPage()) {
      if (!app.hidden) closeApp();
      get('launch').hidden = true;
      return;
    }
    get('launch').hidden = !app.hidden;
    if (location.hash === shortcut) openApp();
  }

  window.addEventListener('hashchange', syncLaunch);
  window.addEventListener('popstate', syncLaunch);
  window.addEventListener('pageshow', syncLaunch);
  window.navigation?.addEventListener('navigatesuccess', syncLaunch);
  updateUnit();
  document.body.append(host);
  // Charge la police intégrée avant de mesurer le curseur sur la grille.
  document.fonts.load('25px "Atelier VT323"').then(queueCaret, queueCaret);
  syncLaunch();

  /* Sous-ensemble de VT323 distribué sous SIL Open Font License 1.1.
Copyright 2011, The VT323 Project Authors (peter.hull@oikoi.com)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
  */
  function matrixFont() {
    return [
      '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',
      'L12duzQt3NKOSoXnl8Ip9wRtEbMROnt7JAcXI1ACF6meXvimECEe2HyR4nuhf+nti45Lk/+jiMS/uQDJjL8zLcY3/8qXwQ9+l3z48F1nDYWtXAavU7BYECu+',
      '+YbX6IiLEQQWGVAZuyLZ+T2rPqTEsOT7zlpXQadXeLIP/iv71Fm+Ish6/pnL0HmR+CKx2OsCXquLm5PDTwrbEIJw3wpQLGfqsFwiD1Psk+6GPol9AkV1Eg2U',
      'M+/H+6SYKotbQfaob6QkD/6AfdL32Ccthaf4J61ym4gV0cCjECe7Ix6rhIOpuyIPVvep7BHPhtqumV806D1oVAkzfIpv8QH7FmthP/8eW+tVKeMu1KXIZI4y',
      '7e3tXdu7tlMkG3EpyygY6oM0vl101lef7oYtaikP1FFixB4A6cHPsW/81xxD+J2H+Hfux/XExFRElWCKdlJFipzWsIf+uJsUdTV/3SpvQ3zirLPlj0p5x2nq',
      '4q93RUXMg/fE3zqMuhD2THMS4JWm3YUeSp3MsYcypEn68MrD20zzt0WTagxNvuFIEV49V1eN8/Ah9g3zTjMJ3seVEtmerzF5rPO1E//U2SN6nTezPX/g7Lnl',
      'dBtL8G/rzvkT3PN/AIZ5tgQAAAEAAADTANkABgDGAAgAAgBKAFsAiwAAAOENFgADAAEAAAAAAAAA4gH4AgkDHgQ0BEUEVgUZBc0GagZ2B1gISQjDCWUJdgoZ',
      'CrsLLgwODMMNNA3NDd4Obg8HD4oQZBDNEd4SvxLQE7kU1RTmFgEXHRh8GI0ZehoLGu0cCh0IHaceER7EH50friCIIWEiRyNVJGwlKSYZJscnRyf0KAAorilb',
      'KWcpcyoaKuQraCt0LEEtYy3ULnAufC8aL7cwNDEnMdsySzKiMyMzLzO0NDU05zXENjI3BzegN6w4ZzlYOWQ6VDtFPDw8SDz8Pd0+0D+wQCpAjUFeQddCckM3',
      'Q0NECUTORYVGUkcbSBJJPkppSu1Lc0wFTHJNME2iTltO+0/FUHlRJ1HdUpFTPlOSU/lUX1WcVw9YaVkIWedaFVpfWsFbJFuJXC5cWVzgXWtds13hXmdfR19s',
      'YARgmmEiYahiSmLrYw9jF2PKZHxlFWW0ZhVme2bdZt1nlGhkaV5qCGrZazNrSmv5bFVshG0NbZhuCG65bvdvenCNcX1ytnOpdGN1qXced4x4BHh+eRB54Hob',
      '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',
    ].join('');
  }
})();
