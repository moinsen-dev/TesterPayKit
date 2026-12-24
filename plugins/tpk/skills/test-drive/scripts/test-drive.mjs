#!/usr/bin/env node
// Helper for the /tpk:test-drive skill. No dependencies, Node 22 or newer.
//
//   test-drive.mjs ad <agent-device arguments…>   run agent-device in our own session
//   test-drive.mjs look <run-dir> <name> [--all]  screenshot + screen contents + figures
//   test-drive.mjs tap <text> [n]                 tap the (n-th) element with this text
//   test-drive.mjs figures <snapshot.json>        only the figures of a saved snapshot
//   test-drive.mjs report <run-dir>               run.json -> report.html
//   test-drive.mjs bundle <run-dir> <bundle-id>   run.json -> tpk-import.json
//
// TEST_DRIVE_SESSION names the session (default "test-drive"). The driver runs
// with its own state folder, so it never disturbs other agent-device users.

import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const SESSION = process.env.TEST_DRIVE_SESSION ?? 'test-drive';
const STATE = process.env.AGENT_DEVICE_STATE_DIR ?? join(homedir(), '.agent-device-test-drive');

const SEVERITIES = ['critical', 'high', 'medium', 'low'];
// kind -> [TPK category, dimension]
const KINDS = {
  broken: ['functional', 'functionality'],
  'dead-end': ['ui', 'ux'],
  unclear: ['ui', 'ux'],
  looks: ['ui', 'ux'],
  mismatch: ['functional', 'consistency'],
  language: ['localization', 'consistency'],
  access: ['accessibility', 'a11y'],
  slow: ['performance', 'ux'],
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

function agentDevice(args, options = {}) {
  const result = spawnSync('agent-device', [...args, '--session', SESSION, '--state-dir', STATE], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (result.error?.code === 'ENOENT') {
    fail('agent-device is not installed. Ask the user, then: npm install -g agent-device');
  }
  return result;
}

// ─── Figures ────────────────────────────────────────────────────────────────

const TAPPABLE = /button|link|cell|tab|switch|checkbox|radio|menu-?item|text-?field|slider|stepper|key\b/i;
// Only figures that count things: "200", "4 Bugs", "Testers: 5 · Reports: 7".
// Money, percentages, averages, versions and times are left to the eye.
const NUMBER = /^[+(]?\d{1,3}(?:[., ]?\d{3})*[)+]?$|^\d+$/;
const COUNT = /^\d[\d.,]*\s+(?!(?:h|hrs?|std|m|min|mins|minutes?|minuten?|s|sec|secs|sek|seconds?|sekunden?|days?|tage?n?|kb|mb|gb|km|kg|cm|px|%|€|\$)\b)\p{L}[\p{L}\- ]{1,30}$/iu;
const LABELLED = /\p{L}{2,}:\s?\d+(?![\d.,:%]*[.,:%\d])/u;
const isFigure = (text) => NUMBER.test(text) || COUNT.test(text) || (text.length < 80 && LABELLED.test(text));

function nodesOf(snapshot) {
  return markBackdrop(snapshot?.data?.nodes ?? snapshot?.nodes ?? []);
}

function textOf(node) {
  return String(node.label ?? node.value ?? '').trim();
}

/** Marks everything before the last full-screen backdrop, the area a tap on closes a menu or dialog. */
function markBackdrop(nodes) {
  const screen = nodes[0]?.rect;
  if (!screen) return nodes;
  const parents = new Set(nodes.map((n) => n.parentIndex));
  const backdrop = nodes.findLastIndex(
    (n, i) => i > 0 && /button/i.test(`${n.kind ?? ''} ${n.type ?? ''}`) && !parents.has(n.index) &&
      n.rect?.width >= screen.width * 0.98 && n.rect?.height >= screen.height * 0.9,
  );
  for (let i = 1; i < backdrop; i++) nodes[i].behindBackdrop = true;
  return nodes;
}

/**
 * Behind a dialog or menu. A bar that claims (nearly) the whole screen covers
 * nothing: iOS reports floating tab bars with the size of their container.
 */
function isBehind(node, screen) {
  if (node.behindBackdrop) return true;
  if (node.interactionBlocked !== 'covered') return false;
  const by = node.coveredBy;
  return !(by?.persistentBar && screen && by.rect?.height > screen.height / 2);
}

/** Drops scroll bars, and texts that the tree carries twice on one spot. */
function distinct(nodes) {
  const seen = new Set();
  return nodes.filter((n) => {
    const text = textOf(n);
    if (!text || /^(vertical|horizontal) scroll bar|rollbalken/i.test(text)) return false;
    const r = n.rect;
    const key = `${text}|${n.kind ?? n.type}|${r ? `${Math.round(r.x / 8)},${Math.round(r.y / 8)}` : ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Figures on the screen; `target` says whether a tap can lead anywhere. */
export function figures(snapshot) {
  const nodes = nodesOf(snapshot);
  const byIndex = new Map(nodes.map((n) => [n.index, n]));
  const root = nodes[0]?.rect;
  const kind = (n) => `${n.kind ?? ''} ${n.type ?? ''}`;
  const isText = (n) => /text|label|heading/i.test(kind(n)) && !/field|input/i.test(kind(n));
  // 'own' = the figure is the control, 'card' = it sits in a bigger one.
  const targetOf = (n) => {
    for (let at = n; at; at = byIndex.get(at.parentIndex)) {
      if (TAPPABLE.test(kind(at))) return textOf(at) === textOf(n) ? 'own' : 'card';
    }
    return null;
  };
  const centre = (r) => [r.x + r.width / 2, r.y + r.height / 2];
  const captions = nodes.filter((n) => n.rect && isText(n) && /\p{L}{2}/u.test(textOf(n)));

  return distinct(nodes)
    .filter((n) => n.rect && !isBehind(n, root) && isText(n) && isFigure(textOf(n)))
    .map((n) => {
      const [x, y] = centre(n.rect);
      let best = null;
      for (const c of captions) {
        if (c === n || textOf(c) === textOf(n)) continue;
        const [cx, cy] = centre(c.rect);
        const distance = Math.hypot((cx - x) * 0.6, cy - y);
        if (distance < 90 && (!best || distance < best.distance)) best = { distance, text: textOf(c) };
      }
      return { figure: textOf(n), caption: best?.text ?? '', target: targetOf(n), x: Math.round(x), y: Math.round(y) };
    });
}

function printFigures(list) {
  const print = (title, items) => {
    if (!items.length) return;
    console.log(`\n${title}`);
    for (const f of items) console.log(`  "${f.figure}"${f.caption ? ` near "${f.caption.slice(0, 60)}"` : ''} at ${f.x} ${f.y}`);
  };
  const dead = list.filter((f) => !f.target);
  const inCard = list.filter((f) => f.target === 'card');
  print(`Counts that nothing happens on (${dead.length}), tap one to be sure:`, dead);
  print(`Counts inside a bigger card (${inCard.length}), does the tap open exactly these things?`, inCard);
}

// ─── Look ───────────────────────────────────────────────────────────────────

function takeSnapshot() {
  const raw = agentDevice(['snapshot', '--json', '--force-full']);
  let snapshot;
  try {
    snapshot = JSON.parse(raw.stdout);
  } catch {
    fail((raw.stderr || raw.stdout).trim().slice(0, 800) || 'snapshot failed');
  }
  if (snapshot.success === false) fail(JSON.stringify(snapshot.error).slice(0, 800));
  return snapshot;
}

/** What the screen says, without what changes by itself (times, progress). */
const signature = (snapshot) => distinct(nodesOf(snapshot)).map((n) => textOf(n).replace(/\d+/g, '#')).join('|');

const bottomOf = (screen) => (screen.y ?? 0) + screen.height;
const centreOf = (r) => `${Math.round(r.x + r.width / 2)} ${Math.round(r.y + r.height / 2)}`;

function look(dir, name, flag) {
  if (!dir || !/^[\w.-]+$/.test(name ?? '')) fail('usage: test-drive.mjs look <run-dir> <name-without-spaces> [--all]');
  mkdirSync(join(dir, 'shots'), { recursive: true });
  const image = join(dir, 'shots', `${name}.png`);

  // The picture counts only when the contents are the same before and after it.
  let snapshot = takeSnapshot();
  let settled = false;
  let scale = null;
  for (let round = 0; round < 4 && !settled; round++) {
    // Two pixels per point keep small text readable; only simulators offer the choice.
    let shot = agentDevice(['screenshot', image, '--pixel-density', '2']);
    scale = shot.status === 0 ? 0.5 : null;
    if (shot.status !== 0) shot = agentDevice(['screenshot', image]);
    if (shot.status !== 0) console.error((shot.stderr || shot.stdout).trim().slice(0, 600));
    const after = takeSnapshot();
    settled = signature(after) === signature(snapshot);
    snapshot = after;
  }

  const screen = nodesOf(snapshot)[0]?.rect;
  console.log(`image: ${image}`);
  // Over a system dialog the snapshot starts at the dialog, not at the screen.
  if (existsSync(image) && screen && (scale || !screen.x)) {
    const factor = scale ?? screen.width / readFileSync(image).readUInt32BE(16);
    console.log(`tap point = position in the picture × ${factor.toFixed(3)}`);
  }
  if (!settled) console.log('The screen keeps changing (loading, animation): picture and list may differ.');

  const shown = distinct(nodesOf(snapshot)).filter((n) => n.index !== 0);
  const behind = shown.filter((n) => isBehind(n, screen));
  for (const n of flag === '--all' ? shown : shown.filter((n) => !isBehind(n, screen))) {
    const text = textOf(n);
    const kind = n.kind ?? n.type;
    const at = n.rect && !/^(text|heading|image)$/i.test(kind) ? ` at ${centreOf(n.rect)}` : '';
    const below = n.rect && screen && n.rect.y >= bottomOf(screen) ? ' (below the edge, scroll)' : '';
    const off = n.enabled === false ? ' (disabled)' : '';
    const on = n.selected ? ' (selected)' : '';
    const value = n.value && String(n.value) !== text ? ` = ${String(n.value).slice(0, 60)}` : '';
    console.log(`[${kind}] ${text.replace(/\s+/g, ' ').slice(0, 160)}${value}${on}${off}${at}${below}`);
  }
  if (behind.length && flag !== '--all') console.log(`(${behind.length} more behind a dialog or menu, --all shows them)`);

  const list = figures(snapshot);
  printFigures(list);
  const line = { at: new Date().toISOString(), name, figures: list.length, dead: list.filter((f) => !f.target) };
  appendFileSync(join(dir, 'looks.jsonl'), `${JSON.stringify(line)}\n`);
}

function tap(text, which) {
  if (!text) fail('usage: test-drive.mjs tap <text> [n]');
  const nodes = nodesOf(takeSnapshot());
  const screen = nodes[0]?.rect;
  const wanted = text.toLowerCase();
  const usable = distinct(nodes).filter((n) => n.index !== 0 && n.rect && !isBehind(n, screen));
  let hits = usable.filter((n) => textOf(n).toLowerCase() === wanted);
  if (!hits.length) hits = usable.filter((n) => textOf(n).toLowerCase().includes(wanted));
  const controls = hits.filter((n) => TAPPABLE.test(`${n.kind ?? ''} ${n.type ?? ''}`));
  if (controls.length) hits = controls;
  if (!hits.length) fail(`nothing on the screen says "${text}"`);
  if (hits.length > 1 && !which) {
    fail(`${hits.length} elements say "${text}", add the number:\n${hits.map((n, i) => `  ${i + 1}: [${n.kind ?? n.type}] ${textOf(n).slice(0, 80)} at ${centreOf(n.rect)}`).join('\n')}`);
  }
  const hit = hits[which ? Number(which) - 1 : 0];
  if (!hit) fail(`there are only ${hits.length}`);
  if (screen && hit.rect.y + hit.rect.height / 2 >= bottomOf(screen)) fail(`"${textOf(hit)}" is below the edge, scroll first`);
  const [x, y] = centreOf(hit.rect).split(' ');
  const result = agentDevice(['press', x, y, '--settle']);
  if (result.status !== 0) fail((result.stderr || result.stdout).trim().slice(0, 800));
  console.log(`tapped [${hit.kind ?? hit.type}] ${textOf(hit).slice(0, 80)} at ${x} ${y}, now look`);
}

// ─── Report ─────────────────────────────────────────────────────────────────

function readRun(dir) {
  const file = join(dir ?? '', 'run.json');
  if (!dir || !existsSync(file)) fail(`no run.json in ${dir}`);
  const run = JSON.parse(readFileSync(file, 'utf8'));
  const problems = [];
  for (const key of ['app', 'device', 'role', 'account', 'firstImpression']) if (!run[key]) problems.push(`"${key}" is missing`);
  if (!Array.isArray(run.screens) || !run.screens.length) problems.push('"screens" is empty: without the list nobody knows what was skipped');
  for (const [i, f] of (run.findings ?? []).entries()) {
    const at = `finding ${i + 1}`;
    if (!KINDS[f.kind]) problems.push(`${at}: kind must be one of ${Object.keys(KINDS).join(', ')}`);
    if (!SEVERITIES.includes(f.severity)) problems.push(`${at}: severity must be one of ${SEVERITIES.join(', ')}`);
    for (const key of ['title', 'screen', 'expected', 'actual']) if (!f[key]) problems.push(`${at}: "${key}" is missing`);
    if (!Array.isArray(f.steps) || !f.steps.length) problems.push(`${at}: "steps" is missing`);
    if (f.image && !existsSync(imagePath(dir, f.image))) problems.push(`${at}: image ${f.image} does not exist`);
  }
  if (problems.length) fail(`run.json needs work:\n- ${problems.join('\n- ')}`);
  run.findings = [...(run.findings ?? [])].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
  return run;
}

/** Images come from the run folder only. */
function imagePath(dir, name) {
  const base = resolve(dir);
  const file = resolve(base, name);
  if (!file.startsWith(base + sep)) fail(`image ${name} is outside the run folder`);
  return file;
}

const WORDS = {
  en: {
    lang: 'en', title: 'Test drive', seen: (a, b) => `${a} of ${b} screens seen`, first: 'First impression',
    where: 'Where', steps: 'Steps', expected: 'Expected', actual: 'What happens', also: 'Same problem in', code: 'Code',
    small: 'Small things', good: 'What works well', dropped: 'Checked and dropped', not: 'Not checked', skipped: 'Screens not seen',
    severity: { critical: 'critical', high: 'high', medium: 'medium', low: 'low' },
    kind: { broken: 'broken', 'dead-end': 'dead end', unclear: 'unclear', looks: 'looks', mismatch: 'mismatch', language: 'language', access: 'accessibility', slow: 'slow' },
    account: { test: 'test account', real: 'real account, read only' },
    note: 'Written by an AI that used the app from the outside. It does not say whether people want the app.',
  },
  de: {
    lang: 'de', title: 'Probefahrt', seen: (a, b) => `${a} von ${b} Seiten gesehen`, first: 'Erster Eindruck',
    where: 'Wo', steps: 'Schritte', expected: 'Erwartet', actual: 'Passiert', also: 'Dasselbe auch hier', code: 'Stelle',
    small: 'Kleinigkeiten', good: 'Was gut klappt', dropped: 'Geprüft und verworfen', not: 'Nicht geprüft', skipped: 'Nicht gesehene Seiten',
    severity: { critical: 'kritisch', high: 'schwer', medium: 'mittel', low: 'niedrig' },
    kind: { broken: 'kaputt', 'dead-end': 'Sackgasse', unclear: 'unklar', looks: 'Aussehen', mismatch: 'Widerspruch', language: 'Sprache', access: 'Bedienhilfen', slow: 'langsam' },
    account: { test: 'Testkonto', real: 'echtes Konto, nur gelesen' },
    note: 'Geschrieben von einer KI, die die App von außen bedient hat. Ob Menschen die App haben wollen, sagt der Bericht nicht.',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function measuredFigures(dir) {
  const file = join(dir, 'looks.jsonl');
  if (!existsSync(file)) return [];
  const seen = new Map();
  for (const line of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    const l = JSON.parse(line);
    for (const f of l.dead) if (!seen.has(`${f.caption}|${f.figure}`)) seen.set(`${f.caption}|${f.figure}`, { screen: l.name, ...f });
  }
  return [...seen.values()];
}

function report(dir) {
  const run = readRun(dir);
  const w = WORDS[run.language === 'de' ? 'de' : 'en'];
  const seen = run.screens.filter((s) => s.seen);
  const missed = run.screens.filter((s) => !s.seen);
  const list = (title, items) =>
    items?.length ? `<h2>${title}</h2><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  const row = (name, html) => (html ? `<dt>${name}</dt><dd>${html}</dd>` : '');

  const cards = run.findings.map((f, i) => {
    let img = '';
    if (f.image) {
      const file = imagePath(dir, f.image);
      const type = extname(file).toLowerCase() === '.png' ? 'png' : 'jpeg';
      img = `<img alt="" src="data:image/${type};base64,${readFileSync(file).toString('base64')}">`;
    }
    return `<article><div><h3>${i + 1}. ${esc(f.title)}</h3><p class="tags"><b class="${f.severity}">${w.severity[f.severity]}</b> <span>${w.kind[f.kind]}</span></p><dl>
${row(w.where, esc(f.screen))}${row(w.steps, `<ol>${f.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`)}${row(w.actual, esc(f.actual))}${row(w.expected, esc(f.expected))}
${row(w.also, f.alsoAt?.length ? f.alsoAt.map(esc).join('<br>') : '')}${row(w.code, f.code ? `<code>${esc(f.code)}</code>` : '')}</dl></div>${img}</article>`;
  });

  const html = `<!doctype html><html lang="${w.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${w.title}: ${esc(run.app)}</title>
<style>:root{color-scheme:light dark;--line:#8884;--soft:#8881}body{font:16px/1.5 system-ui,sans-serif;max-width:920px;margin:0 auto;padding:24px 16px 64px}h1{font-size:1.7rem;margin:0}h2{margin:2.2rem 0 .6rem;font-size:1.2rem}h3{margin:0;font-size:1.05rem}.meta,.note{opacity:.75}article{display:flex;gap:20px;justify-content:space-between;border-top:1px solid var(--line);padding:18px 0}article>div{flex:1;min-width:0}img{width:190px;height:auto;align-self:flex-start;border:1px solid var(--line);border-radius:10px}dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px;margin:10px 0 0}dt{opacity:.7}dd{margin:0;min-width:0;overflow-wrap:anywhere}ol{margin:0;padding-left:1.2em}.tags{margin:.3rem 0}.tags b,.tags span{border-radius:6px;padding:1px 8px;font-size:.85rem;background:var(--soft)}.critical,.high{background:#c62828!important;color:#fff}.medium{background:#b26a00!important;color:#fff}@media(max-width:640px){article{flex-direction:column}dl{grid-template-columns:1fr}dt{margin-top:6px}}</style>
<h1>${w.title}: ${esc(run.app)}</h1><p class="meta">${[run.date, run.version, run.device, run.role, w.account[run.account] ?? run.account, w.seen(seen.length, run.screens.length)].filter(Boolean).map(esc).join(' · ')}</p>
<h2>${w.first}</h2><p>${esc(run.firstImpression)}</p>
${cards.join('\n')}
${list(w.small, run.small)}${list(w.good, run.good)}${list(w.dropped, run.dropped)}${list(w.not, run.notChecked)}
${list(w.skipped, missed.map((s) => `${s.role ? `${s.role}: ` : ''}${s.name}${s.why ? ` (${s.why})` : ''}`))}
<p class="note">${w.note}</p></html>`;
  const file = join(dir, 'report.html');
  writeFileSync(file, html);

  console.log(`${file}\n${run.findings.length} findings, ${seen.length} of ${run.screens.length} screens seen`);
  const dead = measuredFigures(dir);
  if (dead.length) {
    console.log(`\nMeasured counts without a target (${dead.length}). Is each one covered by a finding (alsoAt)?`);
    for (const f of dead) console.log(`  ${f.screen}: "${f.figure}"${f.caption ? ` near "${f.caption.slice(0, 50)}"` : ''}`);
  }
}

// ─── Bundle for `tpk import` ────────────────────────────────────────────────

function bundle(dir, bundleId) {
  if (!bundleId) fail('usage: test-drive.mjs bundle <run-dir> <bundle-id>');
  const run = readRun(dir);
  const bugs = run.findings.map((f, i) => {
    const [category, dimension] = KINDS[f.kind];
    // The same finding in a later run updates the report instead of adding one.
    const fingerprint = createHash('sha256').update(`${f.kind}|${f.screen}|${f.title}`.toLowerCase()).digest('hex').slice(0, 24);
    const parts = [f.actual];
    if (f.alsoAt?.length) parts.push(`Same problem in:\n${f.alsoAt.map((a) => `- ${a}`).join('\n')}`);
    if (f.code) parts.push(`Code: ${f.code}`);
    return {
      title: f.title, description: parts.join('\n\n'), severity: f.severity, category,
      reproductionSteps: f.steps, expectedBehavior: f.expected, actualBehavior: f.actual,
      metadata: { findingId: `TD-${i + 1}`, fingerprint, dimension, codeRef: f.code || f.screen, deterministicEvidence: f.measured === true },
    };
  });
  const out = {
    format: 'findling-tpk-export', formatVersion: 1,
    agent: { name: 'test-drive', version: '1' },
    run: { app: run.version ? `${run.app} ${run.version}` : run.app, run: run.date ?? '', exportedAt: new Date().toISOString() },
    project: { bundleId },
    bugs,
  };
  const file = join(dir, 'tpk-import.json');
  writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`${file}\n${bugs.length} findings for ${bundleId}`);
}

// ─── Entry ──────────────────────────────────────────────────────────────────

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'ad': {
    const result = agentDevice(args, { stdio: 'inherit' });
    process.exit(result.status ?? 1);
    break;
  }
  case 'look':
    look(...args);
    break;
  case 'tap':
    tap(...args);
    break;
  case 'figures': {
    const list = figures(JSON.parse(readFileSync(args[0], 'utf8')));
    printFigures(list);
    console.log(`\n${list.length} figures, ${list.filter((f) => f.target).length} with a target`);
    break;
  }
  case 'report':
    report(...args);
    break;
  case 'bundle':
    bundle(...args);
    break;
  default:
    fail('commands: ad, look, tap, figures, report, bundle');
}
