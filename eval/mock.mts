// The scripted model behind npm run eval:mock (eval/run.mts) and the store
// screenshots (store/shots.mts): it replays a task's mockPlan against the page
// snapshot the extension sends, as a model would answer.

import type { MockStep } from './tasks.mts';

/** A message's text, whether its content is a string or a list of text and image parts. */
export function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((part: any) => part?.type === 'text').map((part: any) => part.text).join('\n\n');
}

/**
 * A chat completion carrying the mock planner's answer: as a next_actions tool
 * call when the extension offered tools, otherwise as text.
 */
export function chatCompletion(content: string, asTools = false) {
  let message: Record<string, unknown> = { role: 'assistant', content };
  if (asTools) {
    const parsed = JSON.parse(content);
    const args = { actions: parsed.actions ?? [parsed] };
    message = {
      role: 'assistant',
      content: null,
      tool_calls: [{ id: 'call_0', type: 'function', function: { name: 'next_actions', arguments: JSON.stringify(args) } }],
    };
  }
  return {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      choices: [{ message }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    }),
  };
}

/** Planner that replays a task's mockPlan against the snapshot the extension sent. */
export function mockPlanner(plan: (MockStep | MockStep[])[]) {
  let step = 0;
  /** The step whose element was missing once already (see below). */
  let retried = -1;
  return (prompt: string, system = ''): string => {
    // run_code steps only when the extension offers run_code (--custom-code)
    const offered = system.includes('"action": "run_code"');
    while (!offered && !Array.isArray(plan[step]) && (plan[step] as MockStep | undefined)?.action === 'run_code') step++;
    const next = plan[step++];
    if (!next) return JSON.stringify({ action: 'done', summary: 'MOCK: plan complete' });

    // Only use elements the model would actually have seen: the snapshot's
    // listing, plus results of earlier `find` actions in the action history
    // (entries like `[160] <a> "Account settings" href=...`). The snapshot
    // comes last, so its IDs are checked before older ones in the history.
    const beforeQuestion = prompt.split(/\n\nWhat are the NEXT/)[0];
    const [historyPart, snapshotPart = ''] = beforeQuestion.split('CURRENT PAGE DOM SNAPSHOT:');
    const visible = `${snapshotPart}\n${historyPart}`;
    /** An element the model can see, under a heading matching `group` if given (the "── … ──" line above it, or a find result's "(under …)"). */
    const findId = (target: RegExp, group?: RegExp, nth = 0) => {
      let heading = '';
      let seen = 0;
      for (const m of visible.matchAll(/^(── .* ──)$|\[(\d+)\] (<[^|\n]*)/gm)) {
        if (m[1]) { heading = m[1].slice(3, -3); continue; }
        const under = /\(under "(.*)"\)\s*$/.exec(m[3])?.[1] ?? heading;
        if (target.test(m[3]) && (!group || group.test(under)) && seen++ === nth) return Number(m[2]);
      }
      return undefined;
    };
    /** The action as the model would send it, or a string saying what's missing. */
    const resolve = (s: MockStep): object | string => {
      if (s.action === 'done' || s.action === 'find' || s.action === 'extract' || s.action === 'run_code' || s.action === 'wait' || s.action === 'use_profile') return s;
      if (s.action === 'press_key') return { action: 'press_key', key: s.key, elementId: s.target ? findId(s.target) : undefined };
      const elementId = findId(s.target, s.group, 'nth' in s ? s.nth : 0);
      if (elementId === undefined) return `MOCK: no element matching ${s.target}${s.group ? ` under ${s.group}` : ''} in snapshot`;
      const { target: _target, group: _group, nth: _nth, ...rest } = s as typeof s & { nth?: number };
      return { ...rest, elementId };
    };

    // An array is several actions in one response
    const actions = (Array.isArray(next) ? next : [next]).map(resolve);
    const missing = actions.find((a): a is string => typeof a === 'string');
    if (missing && retried !== step) {
      // Maybe it hasn't appeared yet (a popup that opens after load): wait and
      // look once more, as a model would, instead of failing on a timing race
      retried = step--;
      return JSON.stringify({ action: 'wait', text: '500' });
    }
    if (missing) return JSON.stringify({ action: 'done', summary: missing });
    return JSON.stringify(Array.isArray(next) ? { actions } : actions[0]);
  };
}
