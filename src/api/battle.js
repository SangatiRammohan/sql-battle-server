// Live 1v1 battles, and solo matches against a computer rival. The server keeps the clocks, so a player cannot change their time.
import { randomInt } from 'node:crypto';
import { publicQuestion, readAnswer, fail } from './game.js';
import { TOPIC_NAMES } from '../questions/topics.js';

export const BANDS = {
  easy: { from: 1, to: 15, seconds: 120, wins: 3, soloXp: 5, bot: { solves: 0.55, from: 65, to: 105 } },
  medium: { from: 16, to: 30, seconds: 180, wins: 2, soloXp: 10, bot: { solves: 0.65, from: 85, to: 150 } },
  hard: { from: 31, to: 50, seconds: 300, wins: 2, soloXp: 15, bot: { solves: 0.75, from: 120, to: 240 } },
};
const COMPUTER = 0; // no account has this id
// What the computer does in one round: when it solves the question (or null), and when it sends a wrong result.
export function planBot({ seconds, bot }, rnd = Math.random) {
  const solveAt = rnd() < bot.solves ? bot.from + rnd() * (bot.to - bot.from) : null, end = solveAt ?? seconds * 0.8;
  return { solveAt, wrongAt: rnd() < 0.4 ? [end * (0.35 + rnd() * 0.4)] : [] };
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function attachBattles(io, { game, auth, options = {} }) {
  const cfg = { planBot, penaltyMs: 15_000, introMs: 3000, breakMs: 6000, graceMs: 30_000, idleMs: 15 * 60_000, speed: 1, ...options };
  const { db } = game, rooms = new Map(), roomOf = new Map(); // roomOf: user id -> room

  io.use(async (socket, next) => { try { const u = await auth.userFromToken(socket.handshake.auth?.token); if (u.temp_until) throw new Error(); auth.seen(u); socket.data.user = u; next(); } catch { next(new Error('Please log in.')); } });

  class Room {
    constructor(host, band, mode, solo = null) { // solo: { topic }
      do this.code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(this.code));
      Object.assign(this, { band, mode, solo, state: 'waiting', players: [], round: 0, rounds: [], ready: null, q: null });
      rooms.set(this.code, this);
      this.join(host);
      if (solo) this.players.push({ id: COMPUTER, name: 'Computer', bot: true, score: 0, online: true, wrong: 0, deadline: 0, out: false, busy: null });
      this.touch();
    }
    touch() { clearTimeout(this.idle); this.idle = setTimeout(() => this.close('The room was closed after a long wait.'), cfg.idleMs); }
    join(user) { this.players.push({ id: user.id, name: user.username, score: 0, online: true, wrong: 0, deadline: 0, out: false, busy: null }); roomOf.set(user.id, this); }
    get human() { return this.players[0]; }
    get computer() { return this.solo ? this.players[1] : null; }
    get rules() { return BANDS[this.band]; }
    player(id) { return this.players.find((p) => p.id === id); }
    other(id) { return this.players.find((p) => p.id !== id); }
    state_() {
      const now = Date.now();
      return { code: this.code, band: this.band, mode: this.mode, solo: !!this.solo, state: this.state, round: this.round, winsNeeded: this.rules.wins, secondsPerRound: this.rules.seconds, host: this.players[0]?.id,
        players: this.players.map((p) => ({ id: p.id, name: p.name, bot: !!p.bot, score: p.score, online: p.online, wrong: p.wrong, out: p.out, msLeft: this.state === 'playing' ? Math.max(0, p.deadline - now) : this.rules.seconds * 1000 })),
        question: this.state === 'playing' ? publicQuestion(this.q) : null };
    }
    send(event, data) { for (const p of this.players) if (!p.bot) io.to('u' + p.id).emit(event, data); }
    update() { this.send('room', this.state_()); }

    async prepare() { const [id] = await game.pickQuestions(this.rules.from, this.rules.to, 1, this.solo?.topic); return db.one('SELECT * FROM questions WHERE id = $1', [id]); }
    // Both players see the VS scene before the clocks start. The first question is made at the same time.
    async begin() {
      this.state = 'intro'; this.ready = this.prepare(); this.ready.catch(() => {});
      this.update();
      await new Promise((r) => { this.pause = setTimeout(r, cfg.introMs); this.skip = r; });
      await this.nextRound();
    }
    async nextRound() {
      if (this.state === 'over') return;
      this.touch();
      const ready = this.ready ?? this.prepare();
      this.ready = null;
      const q = await ready;
      if (this.state === 'over') return;
      Object.assign(this, { q, state: 'playing', round: this.round + 1, startedAt: Date.now() });
      for (const p of this.players) { Object.assign(p, { wrong: 0, out: false, busy: null, deadline: this.startedAt + (this.rules.seconds * 1000) / cfg.speed }); this.arm(p); }
      if (this.solo) this.runBot();
      this.update();
    }
    runBot() {
      const bot = this.computer, round = this.round, now = () => this.state === 'playing' && this.round === round && !bot.out;
      const plan = cfg.planBot(this.rules), after = (seconds, fn) => setTimeout(() => { if (now()) fn(); }, (seconds * 1000) / cfg.speed);
      const lost = plan.wrongAt.length * cfg.penaltyMs / 1000;
      if (plan.solveAt !== null && plan.solveAt > this.rules.seconds - lost) plan.solveAt = null; // its own penalties can cost it the round
      bot.plan = plan;
      bot.jobs = plan.wrongAt.map((s) => after(s, () => { bot.wrong++; bot.deadline -= cfg.penaltyMs / cfg.speed; this.arm(bot); this.update(); }));
      if (plan.solveAt !== null) bot.jobs.push(after(plan.solveAt, () => this.botSolves()));
    }
    async botSolves() {
      const round = this.round, me = this.human;
      if (me.busy) await me.busy.done; // the player sent an answer first, so let that one finish
      if (this.state === 'playing' && this.round === round) this.endRound(this.computer, this.computer.plan.solveAt);
    }
    arm(p) {
      clearTimeout(p.timer);
      const round = this.round;
      p.timer = setTimeout(() => { if (this.state === 'playing' && this.round === round && !p.busy) this.timeUp(p); }, Math.max(0, p.deadline - Date.now()));
    }
    timeUp(p) {
      p.out = true;
      if (this.players.every((x) => x.out)) return this.endRound(null);
      if (this.solo && !p.bot) return this.computer.plan.solveAt === null ? this.endRound(null) : this.endRound(this.computer, this.computer.plan.solveAt); // nobody has to sit and watch the computer
      this.update();
    }
    async answer(p, body) {
      const at = Date.now(), round = this.round, q = this.q;
      if (this.state !== 'playing') throw fail(409, 'Wait for the next round.');
      if (p.out || at > p.deadline) throw fail(409, 'Your time is up for this round.');
      if (p.busy) throw fail(429, 'Your last query is still being checked.');
      const sql = readAnswer(body, q, this.mode);
      let release;
      p.busy = { at, done: new Promise((r) => { release = r; }) };
      try {
        const out = await game.check(q, sql);
        game.log(p.id, q, 'battle', sql, out.status).catch((e) => console.error(e.message));
        if (out.status === 'correct') { // if the rival sent an answer earlier, let that one finish first
          const rival = this.other(p.id);
          if (rival?.busy && rival.busy.at < at) await rival.busy.done;
        }
        if (this.state !== 'playing' || this.round !== round) return { status: 'late', error: 'The round is already over.' };
        if (out.status === 'correct') { p.busy = null; release(); this.endRound(p, (at - this.startedAt) / 1000); return out; }
        if (out.status === 'wrong') { p.wrong++; p.deadline -= cfg.penaltyMs / cfg.speed; }
        return { ...out, lostSeconds: out.status === 'wrong' ? cfg.penaltyMs / 1000 : 0 };
      } finally {
        p.busy = null; release();
        if (this.state === 'playing' && this.round === round) { if (Date.now() >= p.deadline) this.timeUp(p); else { this.arm(p); this.update(); } }
      }
    }
    endRound(winner, seconds = null) {
      this.state = 'break';
      this.players.forEach((p) => { clearTimeout(p.timer); p.jobs?.forEach(clearTimeout); });
      if (winner) winner.score++;
      this.rounds.push({ number: this.round, winner: winner?.id ?? null, seconds, skill: this.q.skill, topic: this.q.topic, prompt: this.q.prompt, answer: this.q.answer_sql, hint: this.q.hint });
      const over = winner?.score === this.rules.wins || this.round >= this.rules.wins * 2 + 3;
      this.send('round:end', { ...this.rounds.at(-1), over, nextInMs: over ? 0 : cfg.breakMs });
      if (over) { const [a, b] = this.players; return this.finish(a.score === b.score ? 'draw' : 'score'); }
      this.update();
      this.ready = this.prepare(); this.ready.catch(() => {});
      this.pause = setTimeout(() => this.nextRound().catch((e) => { console.error(e); this.close('Something went wrong. The battle was stopped.'); }), cfg.breakMs);
    }
    async finish(reason, loser = null) {
      if (this.state === 'over') return;
      this.state = 'over';
      this.clear();
      const [a, b] = this.players;
      const winner = loser ? this.other(loser.id) : reason === 'draw' ? null : a.score > b.score ? a : b;
      const gained = new Map();
      try {
        await db.tx(async (c) => {
          await c.query('INSERT INTO matches (band, mode, player1, player2, score1, score2, winner, reason, rounds, solo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [this.band, this.mode, a.id, b.bot ? null : b.id, a.score, b.score, winner?.bot ? null : winner?.id ?? null, reason, JSON.stringify(this.rounds), !!this.solo]);
          for (const p of [...this.players].sort((x, y) => x.id - y.id)) if (p.score && !p.bot) { const xp = p.score * (this.solo ? this.rules.soloXp : 100); gained.set(p.id, xp); await game.addXp(c, p.id, xp, this.solo ? 'solo' : 'battle'); }
        });
      } catch (e) { gained.clear(); console.error('Match was not saved:', e.message); }
      this.send('match:end', { reason, solo: !!this.solo, band: this.band, winner: winner?.id ?? null, players: this.players.map((p) => ({ id: p.id, name: p.name, bot: !!p.bot, score: p.score, xp: gained.get(p.id) ?? 0 })), rounds: this.rounds });
      this.remove();
    }
    clear() { this.skip?.(); clearTimeout(this.idle); clearTimeout(this.pause); for (const p of this.players) { clearTimeout(p.timer); clearTimeout(p.away); p.jobs?.forEach(clearTimeout); } }
    remove() { rooms.delete(this.code); for (const p of this.players) if (roomOf.get(p.id) === this) roomOf.delete(p.id); }
    close(message) { if (this.state === 'over') return; this.state = 'over'; this.clear(); this.send('room:closed', { message }); this.remove(); }
    leave(p) {
      if (this.state === 'waiting') {
        if (p === this.players[0]) return this.close('The host left the room.');
        this.players = this.players.filter((x) => x !== p); clearTimeout(p.away); roomOf.delete(p.id); return this.update();
      }
      return this.finish('left', p);
    }
  }

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join('u' + user.id);
    let used = 0;
    const refill = setInterval(() => { used = 0; }, 10_000);
    const on = (event, fn) => socket.on(event, async (body, ack) => {
      if (typeof body === 'function') { ack = body; body = {}; }
      const reply = typeof ack === 'function' ? ack : () => {};
      try { if (++used > 30) throw fail(429, 'Slow down a little.'); reply({ ok: true, ...(await fn(body ?? {})) }); }
      catch (e) { if (!e.status) console.error(e); reply({ ok: false, error: e.status ? e.message : 'Something went wrong.' }); }
    });
    const mine = () => { const room = roomOf.get(user.id); if (!room) throw fail(404, 'You are not in a room.'); return room; };

    const back = roomOf.get(user.id); // coming back after losing the connection
    if (back) { const p = back.player(user.id); clearTimeout(p.away); p.online = true; back.update(); }

    on('room:create', ({ band = 'easy', mode = 'tap' }) => {
      if (!Object.hasOwn(BANDS, band) || !['tap', 'type'].includes(mode)) throw fail(400, 'Choose a difficulty and tap or type.');
      if (roomOf.has(user.id)) throw fail(409, 'You are already in a room.');
      const room = new Room(user, band, mode); room.update(); return { code: room.code };
    });
    on('solo:start', async ({ band = 'easy', mode = 'tap', topic = 'mix' }) => {
      if (!Object.hasOwn(BANDS, band) || !['tap', 'type'].includes(mode) || (topic !== 'mix' && !TOPIC_NAMES.includes(topic))) throw fail(400, 'Choose a difficulty, a topic, and tap or type.');
      if (roomOf.has(user.id)) throw fail(409, 'You are already in a room.');
      const room = new Room(user, band, mode, { topic: topic === 'mix' ? undefined : topic });
      room.state = 'starting';
      try { await room.begin(); } catch (e) { room.close('The match could not start. Try again.'); throw e; }
      return {};
    });
    on('room:join', ({ code }) => {
      const room = rooms.get(String(code ?? '').trim().toUpperCase());
      if (!room) throw fail(404, 'No room has that code.');
      if (room.player(user.id)) { room.update(); return { code: room.code }; }
      if (roomOf.has(user.id)) throw fail(409, 'You are already in a room.');
      if (room.players.length === 2 || room.state !== 'waiting') throw fail(409, 'That room is full.');
      room.join(user); room.touch(); room.update(); return { code: room.code };
    });
    on('battle:start', async () => {
      const room = mine();
      if (room.players[0].id !== user.id) throw fail(403, 'Only the host can start.');
      if (room.state !== 'waiting' || room.players.length !== 2 || !room.players.every((p) => p.online)) throw fail(409, 'Wait for the other player.');
      room.state = 'starting';
      try { await room.begin(); } catch (e) { if (room.state === 'intro') { room.state = 'waiting'; room.update(); } throw e; }
      return {};
    });
    on('battle:answer', (body) => { const room = mine(); return room.answer(room.player(user.id), body); });
    on('room:leave', async () => { const room = mine(); await room.leave(room.player(user.id)); return {}; });

    socket.on('disconnect', () => {
      clearInterval(refill);
      const room = roomOf.get(user.id);
      if (!room || io.sockets.adapter.rooms.has('u' + user.id)) return;
      const p = room.player(user.id);
      p.online = false;
      p.away = setTimeout(() => { if (roomOf.get(user.id) === room && !p.online) Promise.resolve(room.leave(p)).catch(console.error); }, cfg.graceMs);
      room.update();
    });
  });
  const live = () => [...rooms.values()].filter((r) => r.players.length).map((r) => ({ code: r.code, band: r.band, mode: r.mode, solo: !!r.solo, state: r.state, round: r.round, players: r.players.map((p) => ({ id: p.id, name: p.name, bot: !!p.bot, score: p.score, online: p.online })) }));
  return { rooms, live, kick: (id) => io.in('u' + id).disconnectSockets(true), stop: () => { for (const r of [...rooms.values()]) r.close('The server is restarting. Please start a new battle.'); } };
}
