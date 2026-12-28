// Makes questions off the main thread, so battles and other players never wait.
import { parentPort } from 'node:worker_threads';
import { buildSet, buildLesson, planLevel, worldOf } from './build.js';
import { WORLDS } from './templates.js';
import { rngFrom } from './topics.js';

const sizeFor = (level) => (worldOf(level) <= WORLDS.length ? 8 : Math.min(14, 9 + Math.floor((worldOf(level) - WORLDS.length) / 10)));
const jobs = {
  level: ({ level, seed, off }) => buildSet(planLevel(level, rngFrom(seed), new Set(off)), seed, { size: sizeFor(level) }),
  plan: ({ plan, seed }) => buildSet(plan, seed),
  lesson: ({ level }) => buildLesson(level),
};
parentPort.on('message', ({ id, kind, data }) => {
  try { parentPort.postMessage({ id, result: jobs[kind](data) }); } catch (e) { parentPort.postMessage({ id, error: e.message }); }
});
