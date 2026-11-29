// The play dock's progress bar. Pure, no DOM.

export const SEGMENT_LIMIT = 50; // up to this many questions get one segment each; more get a single split bar

// total: questions in the round; results: [{ outcome: 'found' | 'missed' }] resolved so far, in play order; asking: a question is
// being asked now (false once the round is over).
// → { kind: 'segments', items: ['ok' | 'bad' | 'current' | 'todo', …] } for total <= 50 (one per question), else
//   { kind: 'bar', ok, bad, rest } (a single bar split into correct / missed / remaining).
export function progressSegments({ total, results, asking = true }) {
  const t = Math.max(0, Math.floor(total) || 0);
  const done = results.slice(0, t).map((r) => (r.outcome === 'found' ? 'ok' : 'bad'));
  if (t <= SEGMENT_LIMIT) {
    const items = [...done];
    if (asking && items.length < t) items.push('current');
    while (items.length < t) items.push('todo');
    return { kind: 'segments', items };
  }
  const ok = done.filter((s) => s === 'ok').length, bad = done.length - ok;
  return { kind: 'bar', ok, bad, rest: t - done.length };
}

// '5 of 10': the question being asked (or the total once finished).
export const progressLabel = ({ total, results, asking = true }) => `${Math.min(total, results.length + (asking ? 1 : 0))} of ${total}`;
