import { parentPort } from 'node:worker_threads';
import { runQuery } from './engine.js';

parentPort.on('message', ({ id, jobs }) => {
  parentPort.postMessage({ id, results: jobs.map((j) => runQuery(j.tables, j.sql)) });
});
parentPort.postMessage({ ready: true });
