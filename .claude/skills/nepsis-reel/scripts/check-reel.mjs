#!/usr/bin/env node
// Checks the measurable rules of a Nepsis Reel written in the SKILL.md format.
// Usage: node check-reel.mjs <reel.md>   Exit 0 = clean, 1 = problems, 2 = bad usage.
import { readFileSync } from 'node:fs';

const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
// Phrases docs/context/voice.md rules out. Whole words, English only.
const BANNED = [
  [/\b(lazy|loser|pathetic|no excuses|stop making excuses|wast(?:ed?|ing) (?:your )?(?:time|life|day))\b/i, 'shame'],
  [/\b(guaranteed?|proven|scientifically|10x|double your|will make you focus)\b/i, 'guarantee'],
  [/\b(adhd|cures?|treats?|therapy|diagnos\w+|addict\w*|dopamine detox)\b/i, 'medical'],
  [/\b(last chance|hurry|act now|only today|before it'?s too late)\b/i, 'false pressure'],
  [/(#1|\b(?:best|number one) (?:focus )?(?:app|timer)\b|\bthousands of (?:students|users|people)\b|\btransform your life\b|\bunlock your\b)/i, 'hype or invented proof'],
];

const words = (s) => (s.match(/[\p{L}\p{N}]+(?:['’.:-][\p{L}\p{N}]+)*/gu) || []).length;
const clean = (s) => s.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`"“”«»]/g, '').trim();
const isBlank = (s) => /^[\s–—-]*$/.test(s);

export function checkReel(source) {
  const md = source.replace(/\r\n?/g, '\n');
  const problems = [];
  const bad = (msg) => problems.push(msg);
  const section = (name) => {
    const parts = md.split(/^## +/m).slice(1);
    const hit = parts.find((p) => p.split('\n')[0].trim().toLowerCase() === name);
    if (hit === undefined) bad(`Missing section: ## ${name}`);
    return hit === undefined ? '' : hit.slice(hit.indexOf('\n') + 1);
  };
  const publicText = (label, text) => {
    if (GREEK.test(text)) bad(`${label}: Greek letters in public text: "${text.slice(0, 60)}"`);
    for (const [re, why] of BANNED) {
      const m = text.match(re);
      if (m) bad(`${label}: "${m[0]}" (${why})`);
    }
    const links = text.match(/https?:\/\/[^\s)]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|dev|io|app|org|net|gr|me|co|link)\b[^\s)]*/gi) || [];
    for (const l of links) {
      const host = l.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].replace(/[.,!:]+$/, '').toLowerCase();
      if (host !== 'nepsis.dev') bad(`${label}: link "${l}" is not nepsis.dev`);
    }
  };

  const hooks = [...section('hooks').matchAll(/^\d+\.\s+(.+)$/gm)].map((m) => clean(m[1]));
  if (hooks.length !== 3) bad(`Hooks: expected 3, found ${hooks.length}`);
  hooks.forEach((h, i) => {
    publicText(`Hook ${i + 1}`, h);
    if (words(h) > 10) bad(`Hook ${i + 1}: ${words(h)} words, limit 10`);
  });

  const rows = section('script').split('\n').filter((l) => /^\|\s*\d/.test(l))
    .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  if (!rows.length) bad('Script: no rows');
  let end = 0;
  rows.forEach((r, i) => {
    const t = r[0].match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/);
    if (!t || r.length !== 4) return bad(`Script row ${i + 1}: needs "start-end" and 4 columns`);
    const [from, to] = [Number(t[1]), Number(t[2])];
    if (from !== end) bad(`Script row ${i + 1}: starts at ${from}s, expected ${end}s`);
    if (to <= from) bad(`Script row ${i + 1}: ends before it starts`);
    end = to;
    const text = clean(r[2]);
    if (isBlank(text)) return;
    publicText(`Script ${r[0]}`, text);
    if (to > from && words(text) / (to - from) > 3) bad(`Script ${r[0]}: ${words(text)} words in ${to - from}s, limit 3 per second`);
  });
  if (rows.length && (end < 12 || end > 30)) bad(`Script: ${end}s long, expected 12 to 30`);
  if (rows.length && hooks[0] && clean(rows[0][2] || '').toLowerCase() !== hooks[0].toLowerCase()) bad('Script: the first on-screen text is not hook 1');

  const caption = (section('caption').match(/```(?:txt)?\n([\s\S]*?)```/) || [])[1];
  if (!caption || !caption.trim()) bad('Caption: no text in a ```txt block');
  else {
    publicText('Caption', caption);
    const tags = caption.match(/#[\p{L}][\p{L}\p{N}_]*/gu) || [];
    if (tags.length > 3) bad(`Caption: ${tags.length} hashtags, limit 3`);
    const first = clean(caption.trim().split('\n')[0]).toLowerCase();
    if (hooks[0] && first === hooks[0].toLowerCase()) bad('Caption: the first line repeats the hook');
  }

  const extras = section('extras');
  for (const [name, max, unit] of [['Cover', 5, 'words'], ['YouTube title', 70, 'characters'], ['Alt text', 0, '']]) {
    const m = extras.match(new RegExp(`\\*\\*${name}:\\*\\*[ \\t]*(.+)`));
    if (!m) { bad(`Extras: missing ${name}`); continue; }
    const v = clean(m[1]);
    publicText(name, v);
    const size = unit === 'words' ? words(v) : v.length;
    if (max && size > max) bad(`${name}: ${size} ${unit}, limit ${max}`);
  }
  return { problems, seconds: end };
}

const file = process.argv[2];
if (!file) {
  console.error('Usage: node check-reel.mjs <reel.md>');
  process.exit(2);
}
const { problems, seconds } = checkReel(readFileSync(file, 'utf8'));
if (problems.length) {
  problems.forEach((p) => console.log(`✗ ${p}`));
  process.exit(1);
}
console.log(`ok: ${seconds}s, no measurable problems`);
