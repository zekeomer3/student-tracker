// The Challenger, from the tracker's side (.scratch/challenger/spec.md): readiness first (no
// challenge while catching up or struggling), the Challenger's recommendation form filled from the
// record, flags on open challenges, and each step recorded once with `+challenger:`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore } from '../lib/store.mjs';
import { parseEntry } from '../lib/payload.mjs';
import { parseChallenger, formInputs, readiness, flags, challengerCheck, PROFICIENCY } from '../lib/challenger.mjs';

const TODAY = '2026-11-30';
const CARDS = '--- challenge d8d9bfdd-071b-47a7-b7aa-ae947729c67c 2026-11-16 open shown 3\nקלפים\n+part 1 completed 2026-11-18 שלב 1\n+part 2 reviewing 2026-11-20\n';
const LINUX = '--- challenge aa11bb22-0000-0000-0000-000000000000 2026-11-10 done hidden 1\nCTF לינוקס\n+part 1 completed 2026-11-12\n';
const card = (skills = {}, more = {}) => ({ id: 't-1', name: 'זוהר', status: null, evalStage: null, skills, ...more });
const sk = (score, date = '2026-11-25', author = 'agent') => ({ a: [[date, score, author]], n: 1 });

test('the helper lines parse into challenges with their steps, in order; bad lines are refused', () => {
  const [c] = parseChallenger(CARDS);
  assert.deepEqual([c.name, c.assigned, c.done, c.hidden, c.parts], ['קלפים', '2026-11-16', false, false, 3]);
  assert.deepEqual(c.progress.map((p) => [p.part, p.status, p.date, p.name]), [[1, 'completed', '2026-11-18', 'שלב 1'], [2, 'reviewing', '2026-11-20', null]]);
  assert.deepEqual(parseChallenger(''), []);
  assert.throws(() => parseChallenger('קלפים'), /before any/);
  assert.throws(() => parseChallenger(`${CARDS}+bad line\n`), /unknown/);
});

test('the form: strong level from high Ratings and Tests, weak from low; strong/weak Challenger skills from the mapped Skills', () => {
  const strong = formInputs({ card: card({ 'impl.debugging': sk(5), 'plan.debug-before-coding': sk(4), 'inter.teamwork': sk(4) }), evidence: [{ kind: 'test', date: '2026-11-20', score: 92 }], today: TODAY });
  assert.equal(strong.proficiency, PROFICIENCY.strong);
  assert.deepEqual(strong.strong, ['דיבאג וטיפול בתקלות', 'שיתופי פעולה']);
  const weak = formInputs({ card: card({ 'learn.organization': sk(2), 'learn.diligence': sk(1) }), evidence: [], today: TODAY });
  assert.equal(weak.proficiency, PROFICIENCY.weak);
  assert.deepEqual(weak.weak, ['עמידה ביעדים - התנהלות עם משימות']);
  assert.equal(formInputs({ card: card(), evidence: [], today: TODAY }).proficiency, null, 'nothing known: the Challenger decides');
  assert.equal(formInputs({ card: card({ 'impl.debugging': sk(3) }), evidence: [], today: TODAY }).proficiency, PROFICIENCY.average);
});

test('not ready while catching up, after a failed Test, in evaluation, or when struggling; ready otherwise, with its triggers', () => {
  const base = { card: card({ 'impl.debugging': sk(3) }), evidence: [], today: TODAY };
  assert.deepEqual(readiness(base), { ready: true, reasons: [], busy: [], triggers: ['אין אתגר פתוח'] });
  const catchUp = readiness({ ...base, evidence: [{ kind: 'talk', date: '2026-11-25', excerpt: 'סיכמנו שהוא מסיים את ההשלמות של OOP' }] });
  assert.equal(catchUp.ready, false);
  assert.deepEqual(catchUp.reasons, ['בהשלמות / תרגול נוסף (25/11)']);
  assert.deepEqual(catchUp.triggers, [], 'no triggers when not ready');
  assert.match(readiness({ ...base, followups: [{ text: 'לבדוק שעשה תרגול נוסף בלולאות', date: '2026-11-01' }] }).reasons[0], /תרגול נוסף/);
  assert.deepEqual(readiness({ ...base, evidence: [{ kind: 'test', date: '2026-11-20', test: 'FOV', score: 45 }] }).reasons, ['FOV 20/11: 45']);
  assert.equal(readiness({ ...base, evidence: [{ kind: 'test', date: '2026-10-01', test: 'FOV', score: 45 }] }).ready, true, 'an old failure no longer blocks');
  assert.deepEqual(readiness({ ...base, card: card({}, { status: { value: 'concern' } }) }).reasons, ['דורש טיפול']);
  assert.deepEqual(readiness({ ...base, card: card({}, { evalStage: 'רף מקס' }) }).reasons, ['בתהליך הערכה (רף מקס)']);
  assert.deepEqual(readiness({ ...base, card: card({ a: sk(2), b: sk(1), c: sk(2) }) }).reasons, ['רוב המיומנויות 2 ומטה']);
  const busy = readiness({ ...base, open: [{ name: 'קלפים' }] });
  assert.deepEqual([busy.ready, busy.busy], [false, ['קלפים']]);
});

test('triggers: a Test well above their own average, asking for more in a Talk, a skill stuck low', () => {
  const evidence = [
    { kind: 'test', date: '2026-11-05', test: 'A', score: 70 }, { kind: 'test', date: '2026-11-12', test: 'B', score: 72 },
    { kind: 'test', date: '2026-11-26', test: 'C', score: 90 },
    { kind: 'talk', date: '2026-11-24', excerpt: 'אמר שמשעמם לו ורוצה משהו יותר אלגוריתמי' },
  ];
  const r = readiness({ card: card({ 'impl.debugging': sk(2, '2026-11-01'), 'inter.teamwork': sk(4) }), evidence, today: TODAY, open: [{ name: 'קלפים' }] });
  assert.equal(r.ready, false, 'an open challenge comes first (D16)');
  assert.deepEqual(r.triggers, ['ציון גבוה: C 90 (ממוצע 71)', 'ביקש עוד (24/11)', 'מיומנות תקועה נמוך']);
});

test('flags: assigned and not started for a week, a stage waiting for the debrief, no new submission for a week', () => {
  const notStarted = parseChallenger('--- challenge x1 2026-11-20 open shown 2\nאסמבלי\n');
  assert.deepEqual(flags(notStarted, TODAY).map((f) => f.text), ['שויך לפני 10 ימים ולא התחיל']);
  assert.deepEqual(flags(parseChallenger(CARDS), TODAY).map((f) => f.text), ['שלב 2 מחכה לתחקור שלך מ-20/11']);
  assert.deepEqual(flags(parseChallenger('--- challenge x2 2026-11-10 open shown 3\nPandas\n+part 1 completed 2026-11-15\n'), TODAY).map((f) => f.text), ['תקוע אחרי שלב 1 כבר 15 ימים']);
  assert.deepEqual(flags(parseChallenger(LINUX), TODAY), [], 'a finished challenge has no flag');
});

function setUp() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-ch-'));
  const store = openStore({ dataDir, now: () => new Date('2026-11-30T09:00:00') });
  store.createCycle({ commander: { name: 'עומר' }, cycle: { name: '26B' }, trainees: ['זוהר'] });
  store.finishSetup();
  return { store, tid: store.readTeam()[0].id };
}

test('check-challenger: new steps come back as a record-entry payload with the Challenger dates; recorded once, never again', () => {
  const { store, tid } = setUp();
  const first = store.checkChallenger(tid, CARDS + LINUX);
  assert.deepEqual(first.fresh.map((e) => [e.date, e.text]), [
    ['2026-11-16', 'Challenger · קלפים · שויך'],
    ['2026-11-18', 'Challenger · קלפים · שלב 1 הושלם'],
    ['2026-11-20', 'Challenger · קלפים · שלב 2 הוגש, מחכה לתחקור'],
    ['2026-11-12', 'Challenger · CTF לינוקס · האתגר הושלם (שויך 10/11)'],
  ], 'a challenge first seen finished is one line');
  assert.deepEqual(first.open, [{ name: 'קלפים', hidden: false, assigned: '2026-11-16', stage: 2, of: 3 }]);
  assert.deepEqual(first.done, ['CTF לינוקס']);
  assert.equal(first.readiness.ready, false);
  store.recordEntry(parseEntry(first.payload));
  const ev = store.readTrainee(tid).evidence;
  assert.equal(ev.length, 4);
  assert.ok(ev.every((e) => e.kind === 'note' && /^ch-/.test(e.challenger)));
  const again = store.checkChallenger(tid, CARDS + LINUX);
  assert.deepEqual([again.fresh, again.payload], [[], null]);
  const moved = store.checkChallenger(tid, CARDS.replace('+part 2 reviewing 2026-11-20', '+part 2 completed 2026-11-22'));
  assert.deepEqual(moved.fresh.map((e) => e.text), ['Challenger · קלפים · שלב 2 הושלם']);
});

test('a finished challenge closes the open Follow-up that names it', () => {
  const { store, tid } = setUp();
  store.recordEntry({ text: 'נתתי לזוהר את קלפים, לבדוק שהוא מתחיל את קלפים', evidence: [{ trainee: tid, kind: 'note', date: '2026-11-16', excerpt: 'נתתי לזוהר את קלפים, לבדוק שהוא מתחיל את קלפים', followups: ['לבדוק שהוא מתחיל את קלפים'] }] });
  const fu = store.readTrainee(tid).followups[0];
  const done = store.checkChallenger(tid, '--- challenge d8d9bfdd-071b 2026-11-16 done shown 1\nקלפים\n+part 1 completed 2026-11-28\n');
  assert.match(done.payload, new RegExp(`\\+closes: ${fu.id}`));
  store.recordEntry(parseEntry(done.payload));
  assert.deepEqual(store.readTrainee(tid).card.followups, []);
});

test('+challenger is one word, and only the store reads it back', () => {
  const { store, tid } = setUp();
  assert.throws(() => store.recordEntry({ text: 'x', evidence: [{ trainee: tid, kind: 'note', date: '2026-11-30', excerpt: 'x', challenger: 'two words' }] }), /challenger/);
  assert.throws(() => store.checkChallenger(tid, 'oops'), /before any/);
  assert.equal(challengerCheck({ tid, card: card(), evidence: [], today: TODAY, challenges: [] }).payload, null);
});
