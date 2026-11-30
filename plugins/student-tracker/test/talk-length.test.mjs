// Talk length (שיחה ארוכה / קצרה): an optional `length` on a Talk, the card's lastTalkLength, and the
// length the next Talk should be (they alternate) in read-status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore } from '../lib/store.mjs';
import { parseEntry } from '../lib/payload.mjs';
import { teamStatus } from '../lib/team.mjs';
import { DEFAULT_TALK } from '../dashboard/derive.mjs';

function setUp() {
  let minute = 0;
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-len-'));
  const store = openStore({ dataDir, now: () => new Date(`2026-11-30T09:${String(minute++).padStart(2, '0')}:00`) });
  store.createCycle({ commander: { name: 'רז' }, cycle: { name: 'הצהובים' }, trainees: ['נועה'] });
  return { store, noa: store.readTeam()[0].id };
}
const talk = (trainee, date, excerpt, more = {}) => ({ trainee, kind: 'talk', date, excerpt, topics: [], ...more });
const record = (store, ev) => store.recordEntry({ text: ev.excerpt, evidence: [ev] });

test('+length is read from the payload text and stored only when given', () => {
  const [e] = parseEntry('--- entry\nשיחה עם נועה\n--- evidence t-1 talk 2026-11-20\n+length: long\nשיחה עם נועה\n').evidence;
  assert.equal(e.length, 'long');
  const { store, noa } = setUp();
  record(store, talk(noa, '2026-11-20', 'דיברתי עם נועה'));
  assert.equal('length' in store.readTrainee(noa).evidence[0], false);
});

test('a Talk length is long or short, and only a Talk has one', () => {
  const { store, noa } = setUp();
  assert.throws(() => record(store, talk(noa, '2026-11-20', 'שיחה', { length: 'medium' })), /talk length is one of long, short/);
  assert.throws(() => record(store, { trainee: noa, kind: 'note', date: '2026-11-20', excerpt: 'x', length: 'long' }), /does not belong/);
});

test('the card keeps the latest known length: the field first, else "שיחה ארוכה/קצרה" in the words', () => {
  const { store, noa } = setUp();
  assert.equal(store.readTrainee(noa).card.lastTalkLength, null);
  record(store, talk(noa, '2026-11-10', 'שיחה ארוכה עם נועה על הקורס'));
  assert.equal(store.readTrainee(noa).card.lastTalkLength, 'long');
  record(store, talk(noa, '2026-11-20', 'דיברתי עם נועה', { length: 'short' }));
  assert.equal(store.readTrainee(noa).card.lastTalkLength, 'short');
  record(store, talk(noa, '2026-11-25', 'ישבתי עם נועה'));
  assert.equal(store.readTrainee(noa).card.lastTalkLength, 'short', 'a later Talk of unknown length keeps the last known one');
  record(store, talk(noa, '2026-11-05', 'שיחה אישית קצרה'));
  assert.equal(store.readTrainee(noa).card.lastTalkLength, 'short', 'an older Talk does not win');
});

test('read-status: a Trainee owed a Talk gets the other length from the last; none when unknown', () => {
  const cards = [
    { id: 'a', name: 'א', lastTalk: '2026-11-01', lastTalkLength: 'long', skills: {} },
    { id: 'b', name: 'ב', lastTalk: '2026-11-02', lastTalkLength: 'short', skills: {} },
    { id: 'c', name: 'ג', lastTalk: '2026-11-03', lastTalkLength: null, skills: {} },
  ];
  const { needTalk } = teamStatus({ cards, cycle: { start: '2026-10-01' }, framework: { stages: [], interpersonal: [] }, talk: DEFAULT_TALK, today: '2026-11-30' });
  assert.deepEqual(needTalk.map((t) => [t.id, t.next]), [['a', 'short'], ['b', 'long'], ['c', undefined]]);
});
