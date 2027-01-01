// Where everybody is right now, so players can see each other run.
//
// Positions travel through two public MQTT relays, over a WebSocket. They carry
// only the game number, the player's place in the list and how far it has got:
// no names, wallets or keys. They are for show. Scores and prizes come from the
// contract, so a lost or forged position can never change a result, and without
// a relay the game works the same with nobody else on the track.
import { CONTRACT_ID } from './config.js';

const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PING_MS = 25_000;
const text = new TextEncoder();
const plain = new TextDecoder();

const field = (s) => { const b = text.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) {
  const size = [];
  let n = body.length;
  do { size.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  return new Uint8Array([type, ...size, ...body]);
}

/** Splits what has arrived into whole packets: [[type, body], ...] and the rest. */
export function unpack(bytes) {
  const packets = [];
  let at = 0;
  while (at + 2 <= bytes.length) {
    let size = 0, shift = 0, i = at + 1, b;
    do { b = bytes[i++]; size += (b & 127) * 2 ** shift; shift += 7; } while (b & 128 && shift < 28);
    if (b === undefined || i + size > bytes.length) break;
    packets.push([bytes[at] >> 4, bytes.subarray(i, i + size)]);
    at = i + size;
  }
  return [packets, bytes.slice(at)];
}

/** Anybody can write to a public relay, so only well-formed positions pass. */
export function readMoves(json) {
  try {
    const [round, list] = JSON.parse(json);
    if (!Number.isInteger(round) || !Array.isArray(list) || list.length > 40) return null;
    const ok = list.every((m) => Array.isArray(m) && m.every(Number.isInteger) && m[0] >= 0 && m[0] < 40 && m[1] >= 0 && m[1] <= 1000 && m[2] >= 0 && m[2] <= 2 && (m.length < 4 || (m[3] >= 0 && m[3] <= 1000)));
    return ok ? { round, list } : null;
  } catch { return null; }
}

export class Live {
  constructor(game) {
    this.topic = `camaleon/${CONTRACT_ID.slice(0, 12)}/${game}`;
    this.round = 0;
    this.players = new Map(); // place in the list -> { pos, speed, state, x, at }
    this.open = true;
    this.sockets = RELAYS.map(() => null);
    RELAYS.forEach((_, i) => this.connect(i));
  }

  connect(i) {
    if (!this.open) return;
    let ws;
    try { ws = new WebSocket(RELAYS[i], 'mqtt'); } catch { return; }
    ws.binaryType = 'arraybuffer';
    let rest = new Uint8Array();
    let ping;
    ws.onopen = () => {
      const id = `cam${Math.random().toString(36).slice(2, 14)}`;
      ws.send(packet(0x10, [...field('MQTT'), 4, 2, 0, 60, ...field(id)]));
      ping = setInterval(() => ws.send(new Uint8Array([0xc0, 0])), PING_MS);
    };
    ws.onmessage = ({ data }) => {
      const more = new Uint8Array(data);
      const all = new Uint8Array(rest.length + more.length);
      all.set(rest); all.set(more, rest.length);
      const [packets, left] = unpack(all);
      rest = left;
      for (const [type, body] of packets) {
        if (type === 2 && body[1] === 0) { ws.send(packet(0x82, [0, 1, ...field(this.topic), 0])); this.sockets[i] = ws; }
        if (type === 3) this.hear(plain.decode(body.subarray(2 + body[0] * 256 + body[1])));
      }
    };
    ws.onclose = () => { clearInterval(ping); this.sockets[i] = null; setTimeout(() => this.connect(i), 3000); };
    this.sockets[`raw${i}`] = ws;
  }

  hear(json) {
    const moves = readMoves(json);
    if (!moves || moves.round < this.round) return;
    this.enter(moves.round);
    const at = performance.now();
    for (const [index, thousandths, state, across] of moves.list) {
      const pos = thousandths / 1000;
      const x = across === undefined ? undefined : across / 1000;
      const old = this.players.get(index);
      // The same message comes once per relay: the second copy adds nothing.
      if (old && ((pos < old.pos && x === undefined) || // only in the fruit rain can points be lost
         (pos === old.pos && state === old.state && x === old.x && at - old.at < 300))) continue;
      const speed = old && at > old.at ? (pos - old.pos) / Math.max(200, at - old.at) : 0;
      this.players.set(index, { pos, speed, state, x, at });
    }
  }

  enter(round) { if (round !== this.round) { this.round = round; this.players.clear(); } }

  /** `moves`: [[place in the list, 0 to 1, state, and in the fruit rain also 0 to 1 across], ...] */
  send(round, moves) {
    const json = JSON.stringify([round, moves.map(([i, pos, state, x]) => [i, Math.round(pos * 1000), state, ...(x === undefined ? [] : [Math.round(x * 1000)])])]);
    const data = packet(0x30, [...field(this.topic), ...text.encode(json)]);
    for (const i of RELAYS.keys()) { const ws = this.sockets[i]; if (ws?.readyState === 1) ws.send(data); }
  }

  /** Best guess of where a player is now, between one message and the next. */
  where(index) {
    const p = this.players.get(index);
    if (!p) return null;
    const ahead = p.state === MOVE.DONE || p.x !== undefined ? 0 : p.speed * Math.min(900, performance.now() - p.at);
    return { pos: Math.min(1, p.pos + ahead), state: p.state, x: p.x };
  }

  close() { this.open = false; RELAYS.forEach((_, i) => this.sockets[`raw${i}`]?.close()); }
}

export const MOVE = { RUN: 0, UP: 1, DONE: 2 };
