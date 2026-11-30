// The Challenger (challenger.bsmch.net) seen from the tracker: is the Trainee in a state to take a
// challenge at all, what to fill in the Challenger's own recommendation form (level, strong and
// weak skills) from the tracker's Ratings and Test scores, and which of the Trainee's progress
// there is not recorded yet. Pure: the store reads around it; the Challenger is read in the
// Commander's browser and never written to (.scratch/challenger/spec.md).
import fs from 'node:fs';
import { rating, daysSince, shiftDate } from '../dashboard/derive.mjs';

const MAP = JSON.parse(fs.readFileSync(new URL('../data/challenger-skills.json', import.meta.url), 'utf8')).skills;

export const PROFICIENCY = { weak: 0, average: 1, strong: 2 }; // the Challenger's ProficiencyIndex
const STUCK_DAYS = 7; // D16, D22: assigned and not started, or no new submission on a stage
const FAIL = 60; // a Test below this, in the last FAIL_DAYS, means catching up comes first
const FAIL_DAYS = 21;
const CATCH_UP_DAYS = 14;
const HIGH_OVER_AVERAGE = 10; // D22: a Test this far above the Trainee's own average
const STUCK_SKILL_DAYS = 21; // D22: a Rating of 2 or less unchanged this long
// Catching up or extra practice, in the Commander's words: the Trainee's time belongs there.
const CATCH_UP = /השלמ|להשלים|השלים|פיגור|מפגר|בפער|תרגול(?:ים)? (?:נוסף|נוספים|חוזר|חוזרים)|חיזוק|תגבור/;
// The Trainee asked for more (D12), in a Talk.
const ASKED = /אתגר|משהו (?:יותר )?(?:קשה|מאתגר|אלגוריתמי)|משעמם|רוצה עוד|מעבר ל/;

const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

// The text the browser helper prints for one Challenger student, per challenge they were given:
//   --- challenge <id> <assigned YYYY-MM-DD> <open|done> <hidden|shown> <parts>
//   <name>
//   +part <n> <reviewing|completed> <YYYY-MM-DD> [<part name>]
export function parseChallenger(text) {
  const out = [];
  let cur = null;
  for (const raw of String(text).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const head = line.match(/^--- challenge (\S+) (\d{4}-\d{2}-\d{2}) (open|done) (hidden|shown) (\d+)$/);
    if (head) {
      cur = { id: head[1], assigned: head[2], done: head[3] === 'done', hidden: head[4] === 'hidden', parts: +head[5], name: null, progress: [] };
      out.push(cur);
      continue;
    }
    if (!cur) throw new Error(`a Challenger line before any "--- challenge": ${line}`);
    const part = line.match(/^\+part (\d+) (reviewing|completed) (\d{4}-\d{2}-\d{2})(?: (.+))?$/);
    if (part) cur.progress.push({ part: +part[1], status: part[2], date: part[3], name: part[4] ?? null });
    else if (cur.name === null) cur.name = line;
    else throw new Error(`unknown Challenger line: ${line}`);
  }
  for (const c of out) {
    if (!c.name) throw new Error(`challenge ${c.id} has no name`);
    c.progress.sort((a, b) => a.part - b.part);
  }
  return out;
}

// The Trainee's current Ratings, by tracker Skill id.
function scores(card, today) {
  return Object.fromEntries(Object.entries(card.skills ?? {}).map(([id, e]) => [id, rating(e, today)]).filter(([, r]) => r));
}

const testsOf = (evidence) => evidence.filter((e) => e.kind === 'test' && typeof e.score === 'number').sort((a, b) => a.date.localeCompare(b.date));

// The Challenger's recommendation form, filled from the tracker (D5, D6): the level from the
// Ratings and recent Test scores, and each Challenger skill whose tracker Skills average 4+ as
// strong, 2 or less as weak. `null` level = not enough to say: the Challenger decides by itself.
export function formInputs({ card, evidence, today }) {
  const now = scores(card, today);
  const all = Object.values(now).map((r) => r.score);
  const recent = testsOf(evidence).filter((e) => e.date >= shiftDate(today, -42)).map((e) => e.score);
  const r = all.length ? mean(all) : null;
  const t = recent.length ? mean(recent) : null;
  let proficiency = null;
  if (r !== null || t !== null) {
    const strong = (r === null || r >= 3.75) && (t === null || t >= 85);
    const weak = (r !== null && r <= 2.25) || (t !== null && t < 65);
    proficiency = weak ? PROFICIENCY.weak : strong ? PROFICIENCY.strong : PROFICIENCY.average;
  }
  const strong = [];
  const weak = [];
  for (const [name, ids] of Object.entries(MAP)) {
    const got = ids.map((id) => now[id]?.score).filter((s) => s != null);
    if (!got.length) continue;
    const m = mean(got);
    if (m >= 4) strong.push(name);
    else if (m <= 2) weak.push(name);
  }
  return { proficiency, strong, weak };
}

// Whether a challenge is for this Trainee now (the Commander's rule: not while catching up or
// deep in extra practice because they are struggling), with the reasons, and the moments a
// challenge fits especially well (D12). Words only from the record; nothing sensitive.
export function readiness({ card, evidence, followups = [], today, open = [] }) {
  const reasons = [];
  if (card.status?.value === 'concern') reasons.push('דורש טיפול');
  if (card.evalStage && card.evalStage !== 'none') reasons.push(`בתהליך הערכה (${card.evalStage})`);
  const tests = testsOf(evidence);
  for (const e of tests.filter((x) => x.score < FAIL && x.date >= shiftDate(today, -FAIL_DAYS))) {
    reasons.push(`${e.test ?? 'תרץ'} ${ddmm(e.date)}: ${e.score}`);
  }
  const catchUp = [
    ...evidence.filter((e) => e.date >= shiftDate(today, -CATCH_UP_DAYS) && CATCH_UP.test(e.excerpt ?? '')).map((e) => e.date),
    ...followups.filter((f) => CATCH_UP.test(f.text ?? '')).map((f) => f.date ?? f.at?.slice(0, 10)).filter(Boolean),
  ].sort();
  if (catchUp.length) reasons.push(`בהשלמות / תרגול נוסף (${ddmm(catchUp.at(-1))})`);
  const now = Object.values(scores(card, today));
  if (now.length >= 3 && mean(now.map((r) => r.score)) <= 2) reasons.push('רוב המיומנויות 2 ומטה');

  const triggers = [];
  if (tests.length >= 2) {
    const last = tests.at(-1);
    const avg = mean(tests.slice(0, -1).map((e) => e.score));
    if (last.date >= shiftDate(today, -14) && last.score >= avg + HIGH_OVER_AVERAGE) triggers.push(`ציון גבוה: ${last.test ?? 'תרץ'} ${last.score} (ממוצע ${Math.round(avg)})`);
  }
  const asked = evidence.filter((e) => e.kind === 'talk' && e.date >= shiftDate(today, -42) && ASKED.test(e.excerpt ?? '')).map((e) => e.date).sort();
  if (asked.length) triggers.push(`ביקש עוד (${ddmm(asked.at(-1))})`);
  const fw = Object.entries(scores(card, today)).filter(([, r]) => r.score <= 2 && daysSince(r.date, today) >= STUCK_SKILL_DAYS);
  if (fw.length) triggers.push('מיומנות תקועה נמוך');
  if (!open.length) triggers.push('אין אתגר פתוח');

  return { ready: !reasons.length && !open.length, reasons, busy: open.map((c) => c.name), triggers: reasons.length ? [] : triggers };
}

const short = (id) => id.replace(/-/g, '').slice(0, 10);
const keyOf = (c, what) => `ch-${short(c.id)}-${what}`;

// Each step of a challenge as one Evidence, keyed for `+challenger:` so a later read finds it
// recorded (D13, D14, D18, D23: the Challenger's own date).
export function progressEvents(challenges) {
  const out = [];
  for (const c of challenges) {
    const label = `Challenger · ${c.name}`;
    out.push({ key: keyOf(c, 'a'), date: c.assigned, text: `${label} · שויך${c.hidden ? ' (מוסתר)' : ''}`, challenge: c });
    for (const p of c.progress) {
      const step = `שלב ${p.part}${p.name && p.name !== `שלב ${p.part}` ? ` (${p.name})` : ''}`;
      if (p.status === 'reviewing') out.push({ key: keyOf(c, `${p.part}s`), date: p.date, text: `${label} · ${step} הוגש, מחכה לתחקור`, challenge: c });
      else out.push({ key: keyOf(c, `${p.part}c`), date: p.date, text: `${label} · ${step} הושלם`, challenge: c });
    }
    if (c.done) {
      const last = c.progress.map((p) => p.date).sort().at(-1) ?? c.assigned;
      out.push({ key: keyOf(c, 'done'), date: last, text: `${label} · האתגר הושלם`, challenge: c, done: true });
    }
  }
  return out;
}

// Open challenges that need the Commander: assigned and not started, a stage waiting for their
// debrief, or no new submission for a week (D16, D18, D22).
export function flags(challenges, today) {
  const out = [];
  for (const c of challenges.filter((x) => !x.done)) {
    const last = c.progress.at(-1);
    if (!last) {
      const d = daysSince(c.assigned, today);
      if (d >= STUCK_DAYS) out.push({ name: c.name, text: `שויך לפני ${d} ימים ולא התחיל` });
    } else if (last.status === 'reviewing') {
      out.push({ name: c.name, text: `שלב ${last.part} מחכה לתחקור שלך מ-${ddmm(last.date)}` });
    } else {
      const d = daysSince(last.date, today);
      if (d >= STUCK_DAYS) out.push({ name: c.name, text: `תקוע אחרי שלב ${last.part} כבר ${d} ימים` });
    }
  }
  return out;
}

// One Trainee: readiness, the form to send the Challenger, flags, and what is new since the last
// read, ready as a `record-entry` payload (null = nothing new). `followups`: the open ones only.
// A finished challenge closes the open Follow-ups that name it (D14).
export function challengerCheck({ tid, card, evidence, followups = [], today, challenges }) {
  const open = challenges.filter((c) => !c.done);
  const known = new Set(evidence.map((e) => e.challenger).filter(Boolean));
  const all = progressEvents(challenges);
  // A challenge first seen already finished is one Evidence, not one per step: the Commander
  // assigns some to the whole course, and a first read should not bury the record.
  const seen = new Set(all.filter((e) => known.has(e.key)).map((e) => e.challenge.id));
  const finished = new Set(all.filter((e) => e.done && known.has(e.key)).map((e) => e.challenge.id));
  const fresh = all.filter((e) => !known.has(e.key) && !finished.has(e.challenge.id)).flatMap((e) => {
    if (!e.challenge.done || seen.has(e.challenge.id)) return [e];
    return e.done ? [{ ...e, text: `${e.text} (שויך ${ddmm(e.challenge.assigned)})` }] : [];
  });
  const blocks = fresh.map((e) => {
    const closes = e.done ? followups.filter((f) => (f.text ?? '').includes(e.challenge.name)).map((f) => f.id) : [];
    return [`--- evidence ${tid} note ${e.date}`, `+challenger: ${e.key}`, ...(closes.length ? [`+closes: ${closes.join(', ')}`] : []), e.text].join('\n');
  });
  const payload = fresh.length ? ['--- entry', ...fresh.map((e) => e.text), ...blocks].join('\n') + '\n' : null;
  return {
    readiness: readiness({ card, evidence, followups, today, open }),
    form: formInputs({ card, evidence, today }),
    open: open.map((c) => ({ name: c.name, hidden: c.hidden, assigned: c.assigned, stage: c.progress.at(-1)?.part ?? 0, of: c.parts })),
    done: challenges.filter((c) => c.done).map((c) => c.name),
    flags: flags(challenges, today),
    fresh: fresh.map(({ key, date, text }) => ({ key, date, text })),
    payload,
  };
}

// "מה המצב": the team's open challenges and their flags, from the helper's lines of every mapped
// Trainee, each block headed `--- trainee <tid> <name>`. Needs no store: nothing is recorded here.
export function teamFlags(text, today) {
  const out = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const cs = parseChallenger(cur.lines.join('\n'));
    out.push({ id: cur.id, name: cur.name, open: cs.filter((c) => !c.done).map((c) => c.name), done: cs.filter((c) => c.done).length, flags: flags(cs, today) });
  };
  for (const line of String(text).replace(/\r\n/g, '\n').split('\n')) {
    const head = line.trim().match(/^--- trainee (\S+) (.+)$/);
    if (head) { flush(); cur = { id: head[1], name: head[2], lines: [] }; continue; }
    if (!line.trim()) continue;
    if (!cur) throw new Error(`a Challenger line before any "--- trainee": ${line.trim()}`);
    cur.lines.push(line);
  }
  flush();
  return out;
}
