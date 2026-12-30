// Xonalar serveri. O‘yinni o‘zi hisoblamaydi: xona egasi bilan mehmonlar orasida xabar tashiydi.
import { networkInterfaces } from 'node:os'
import { WebSocketServer } from 'ws'

const MAX_ROOM = 8, MAX_ROOMS = 200
export function lanAddresses() { return Object.values(networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => a.address) }

export function attachOnline(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 }), rooms = new Map()
  const send = (ws, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }
  server.on('upgrade', (req, socket, head) => { if (new URL(req.url ?? '/', 'http://x').pathname === '/online') wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws)) })
  wss.on('connection', ws => {
    let room = null, id = 0, alive = true
    ws.on('pong', () => (alive = true)); ws.on('error', () => {})
    const beat = setInterval(() => { if (!alive) return ws.terminate(); alive = false; ws.ping() }, 15000)
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw.toString()) } catch { return }
      if (!m || typeof m !== 'object') return
      if (m.t === 'host' && !room) {
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', e: 'full' })
        let code; do code = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(code))
        room = { code, host: ws, guests: new Map(), next: 1, open: true }; rooms.set(code, room); send(ws, { t: 'room', code, lan: lanAddresses() })
      } else if (m.t === 'join' && !room) {
        const r = rooms.get(String(m.code)); if (!r) return send(ws, { t: 'error', e: 'none' })
        if (r.guests.size >= MAX_ROOM - 1) return send(ws, { t: 'error', e: 'full' }); if (!r.open) return send(ws, { t: 'error', e: 'started' })
        room = r; id = r.next++; r.guests.set(id, ws); send(ws, { t: 'joined', id }); send(r.host, { t: 'peer', id, name: String(m.name ?? '').slice(0, 20) })
      } else if (!room) return
      else if (ws === room.host) { if (m.t === 'open') room.open = !!m.v; else if (m.t === 'to') { if (m.id) send(room.guests.get(m.id), { t: 'msg', d: m.d }); else { const s = JSON.stringify({ t: 'msg', d: m.d }); for (const g of room.guests.values()) if (g.readyState === 1 && (g.bufferedAmount < 262144 || m.d?.k !== 'snap')) g.send(s) } } }
      else if (m.t === 'up') send(room.host, { t: 'from', id, d: m.d })
    })
    ws.on('close', () => { clearInterval(beat); if (!room) return; if (ws === room.host) { rooms.delete(room.code); for (const g of room.guests.values()) { send(g, { t: 'closed' }); g.close() } } else if (room.guests.delete(id)) send(room.host, { t: 'left', id }) })
  })
  return wss
}
