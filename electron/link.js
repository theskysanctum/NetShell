'use strict'

// NetShell's end of KDE Connect's LAN protocol: devices announce themselves over UDP, then talk over
// a TLS connection each end proves itself on. This file is the transport and the pairing only —
// what a packet means is left to what listens above it (clipboard, notifications, and the rest).
//
// The shape of a conversation, from the protocol document: each device broadcasts a
// kdeconnect.identity datagram on UDP 1716. Hearing one, a device opens a plain TCP connection and
// sends its identity naming the device it wants; the other answers with its own identity; then the
// side that opened the connection becomes the TLS client and the side that accepted becomes the
// server. Every packet after that is framed JSON inside TLS.

const crypto = require('node:crypto')
const dgram = require('node:dgram')
const net = require('node:net')
const os = require('node:os')
const tls = require('node:tls')
const fs = require('node:fs')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const { app } = require('electron')

const certificate = require('./link/certificate')
const protocol = require('./link/protocol')

const UDP_PORT = 1716
const TCP_PORT = 1716
const ANNOUNCE_MS = 30000
const HELLO_MS = 5000

function deviceName() {
  const name = `${os.userInfo().username}@${os.hostname()}`
  // The protocol allows 1-32 characters and none of "',;:.!?()[]<> in a device name.
  return name.replace(/["',;:.!?()[\]<>]/g, '').slice(0, 32) || 'NetShell'
}

function cleanFingerprint(cert) {
  const value = cert && (cert.fingerprint256 || cert.fingerprint)
  return String(value || '').replace(/:/g, '').toLowerCase()
}

class Link extends EventEmitter {
  constructor() {
    super()
    this.identity = null
    this.context = null
    this.udp = null
    this.server = null
    this.timer = null
    this.peers = new Map() // deviceId -> connected peer
    this.opening = new Set() // deviceIds a connection is already being opened to
    this.pinned = new Map() // deviceId -> { fingerprint, name } it paired with
    this.requests = new Map() // deviceId -> the code a device waiting to pair is showing
    this.started = false
  }

  // ------------------------------------------------------------------ life

  start() {
    if (this.started) return this
    this.started = true
    this.identity = certificate.load()
    this.context = tls.createSecureContext({ key: this.identity.key, cert: this.identity.cert })
    this.loadPinned()
    this.listenUdp()
    this.listenTcp()
    this.announce()
    this.timer = setInterval(() => this.announce(), ANNOUNCE_MS)
    if (this.timer.unref) this.timer.unref()
    return this
  }

  stop() {
    this.started = false
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    for (const peer of [...this.peers.values()]) this.drop(peer, 'the link stopped')
    this.peers.clear()
    try {
      if (this.server) this.server.close()
    } catch {
      // already closed
    }
    try {
      if (this.udp) this.udp.close()
    } catch {
      // already closed
    }
    this.server = null
    this.udp = null
  }

  own() {
    return { deviceId: this.identity.deviceId, deviceName: deviceName(), tcpPort: TCP_PORT }
  }

  // ------------------------------------------------------------- discovery

  listenUdp() {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    socket.on('message', (chunk, from) => this.heard(chunk, from))
    socket.on('error', (error) => this.emit('warn', `device discovery: ${error.message}`))
    socket.bind(UDP_PORT, () => {
      try {
        socket.setBroadcast(true)
      } catch {
        // without broadcast this end can still hear others; it just cannot be found first
      }
    })
    this.udp = socket
  }

  /** Tells the network this device exists. Sent at start and then every so often, as the protocol does. */
  announce() {
    if (!this.udp || !this.identity) return
    const packet = protocol.datagram('kdeconnect.identity', protocol.identity(this.own()))
    try {
      this.udp.send(packet, 0, packet.length, UDP_PORT, '255.255.255.255', () => {})
    } catch {
      // a network without broadcast is not an error worth surfacing
    }
  }

  heard(chunk, from) {
    const packet = protocol.fromDatagram(chunk)
    if (!packet || packet.type !== 'kdeconnect.identity') return
    const body = packet.body || {}
    if (!body.deviceId || body.deviceId === this.identity.deviceId) return
    if (this.peers.has(body.deviceId) || this.opening.has(body.deviceId)) return
    if (Number(body.protocolVersion) && Number(body.protocolVersion) < protocol.VERSION) return
    this.connect({
      id: body.deviceId,
      name: String(body.deviceName || '').slice(0, 64) || body.deviceId,
      type: String(body.deviceType || 'phone'),
      host: from.address,
      port: Number(body.tcpPort) || TCP_PORT,
    })
  }

  // ----------------------------------------------------------- connections

  /** Opens the conversation to a device that announced itself. */
  connect(info) {
    if (this.peers.has(info.id) || this.opening.has(info.id)) return
    this.opening.add(info.id)
    const socket = net.connect({ host: info.host, port: info.port })
    let settled = false
    const finish = (error) => {
      if (settled) return
      settled = true
      this.opening.delete(info.id)
      if (error) {
        socket.destroy()
        this.emit('warn', `device ${info.name}: ${error.message || error}`)
      }
    }
    socket.setTimeout(HELLO_MS, () => finish(new Error('no answer to the greeting')))
    socket.on('connect', () => {
      socket.write(
        protocol.frame(
          'kdeconnect.identity',
          protocol.identity({ ...this.own(), targetDeviceId: info.id, targetProtocolVersion: protocol.VERSION }),
        ),
      )
    })
    const reader = new protocol.Reader((packet) => {
      if (packet.type !== 'kdeconnect.identity') return
      const body = packet.body || {}
      if (body.targetDeviceId && body.targetDeviceId !== this.identity.deviceId) {
        return finish(new Error('answered for another device'))
      }
      if (body.deviceId !== info.id) return finish(new Error('answered as another device'))
      reader.broken = true // the rest of this socket is TLS, not packets
      socket.removeAllListeners('data')
      socket.setTimeout(0)
      const secure = tls.connect({ socket, key: this.identity.key, cert: this.identity.cert, rejectUnauthorized: false })
      secure.once('secureConnect', () => {
        if (settled) return secure.destroy()
        settled = true
        this.opening.delete(info.id)
        this.attach(secure, { ...info, name: String(body.deviceName || info.name), type: String(body.deviceType || info.type) })
      })
      secure.on('error', (error) => finish(error))
    })
    socket.on('data', (chunk) => reader.push(chunk))
    socket.on('error', (error) => finish(error))
    socket.on('close', () => finish(new Error('the device disconnected')))
  }

  listenTcp() {
    const server = net.createServer((socket) => this.accept(socket))
    server.on('error', (error) => this.emit('warn', `device link: ${error.message}`))
    server.listen(TCP_PORT, () => {})
    this.server = server
  }

  /** A device opening the conversation with us. */
  accept(socket) {
    socket.setTimeout(HELLO_MS, () => socket.destroy())
    let answered = false
    const reader = new protocol.Reader((packet) => {
      if (answered || packet.type !== 'kdeconnect.identity') return
      const body = packet.body || {}
      if (!body.deviceId) return socket.destroy()
      if (body.targetDeviceId && body.targetDeviceId !== this.identity.deviceId) {
        this.emit('warn', `device ${body.deviceName || body.deviceId} asked for another device`)
        return socket.destroy()
      }
      if (Number(body.protocolVersion) && Number(body.protocolVersion) < protocol.VERSION) {
        return socket.destroy()
      }
      answered = true
      reader.broken = true
      socket.removeAllListeners('data')
      socket.setTimeout(0)
      socket.write(protocol.frame('kdeconnect.identity', protocol.identity(this.own())))
      // The side that opened the connection is the TLS client, so this side is the server — and it
      // asks for the peer's certificate, which is the whole of how a device is recognised.
      const secure = new tls.TLSSocket(socket, {
        isServer: true,
        secureContext: this.context,
        requestCert: true,
        rejectUnauthorized: false,
      })
      secure.once('secure', () => {
        this.attach(secure, {
          id: body.deviceId,
          name: String(body.deviceName || '').slice(0, 64) || body.deviceId,
          type: String(body.deviceType || 'phone'),
          host: String(socket.remoteAddress || '').replace(/^::ffff:/, ''),
          port: Number(body.tcpPort) || TCP_PORT,
        })
      })
      secure.on('error', (error) => this.emit('warn', `device ${body.deviceName || body.deviceId}: ${error.message}`))
    })
    socket.on('data', (chunk) => reader.push(chunk))
    socket.on('error', () => {})
  }

  /** Takes over a socket that is now TLS: pins the certificate, then reads packets. */
  attach(secure, info) {
    const fingerprint = cleanFingerprint(secure.getPeerCertificate(true))
    const pin = this.pinned.get(info.id)
    if (!fingerprint) {
      secure.destroy()
      this.emit('warn', `device ${info.name}: no certificate`)
      return
    }
    if (pin && pin.fingerprint !== fingerprint) {
      secure.destroy()
      this.emit('warn', `device ${info.name} presented a different certificate than it paired with`)
      return
    }
    const peer = { ...info, fingerprint, paired: Boolean(pin), socket: secure }
    peer.reader = new protocol.Reader(
      (packet) => this.onPacket(peer, packet),
      (error) => this.emit('warn', `device ${info.name}: ${error.message}`),
    )
    secure.on('data', (chunk) => peer.reader.push(chunk))
    secure.on('error', (error) => this.emit('warn', `device ${info.name}: ${error.message}`))
    secure.on('close', () => this.drop(peer, 'disconnected'))
    const previous = this.peers.get(info.id)
    if (previous && previous.socket !== secure) previous.socket.destroy()
    this.peers.set(info.id, peer)
    this.emit('devices', this.list())
  }

  drop(peer, reason) {
    if (this.peers.get(peer.id) === peer) this.peers.delete(peer.id)
    try {
      peer.socket.destroy()
    } catch {
      // already gone
    }
    this.emit('devices', this.list())
    this.emit('disconnect', { ...this.describe(peer), reason })
  }

  // -------------------------------------------------------------- packets

  onPacket(peer, packet) {
    const body = packet.body || {}
    if (packet.type === 'kdeconnect.pair') return this.onPair(peer, packet)
    // Until a device is paired it may only ask to be paired, as the protocol requires.
    if (!peer.paired) return
    if (packet.type === 'kdeconnect.ping') {
      this.emit('ping', { device: this.describe(peer), message: String(body.message || '') })
      return
    }
    if (packet.type === 'kdeconnect.clipboard' || packet.type === 'kdeconnect.clipboard.connect') {
      this.emit('clipboard', { device: this.describe(peer), text: String(body.content || '') })
      return
    }
    this.emit('packet', { device: this.describe(peer), packet })
  }

  send(peer, type, body) {
    try {
      peer.socket.write(protocol.frame(type, body))
      return true
    } catch {
      return false
    }
  }

  // -------------------------------------------------------------- pairing

  /**
   * The code both devices show while pairing: a hash of the two certificates, cut down to eight
   * characters. If the two agree, the connection is with the device in front of you rather than one
   * claiming to be it.
   */
  verificationCode(peer) {
    const mine = certificate.fingerprint(this.identity.cert)
    const theirs = peer.fingerprint
    const [first, second] = [mine, theirs].sort()
    return crypto
      .createHash('sha256')
      .update(first + second)
      .digest('hex')
      .slice(0, 8)
  }

  onPair(peer, packet) {
    const wants = Boolean((packet.body || {}).pair)
    if (!wants) {
      const was = peer.paired || this.pinned.has(peer.id)
      this.unpair(peer.id)
      peer.paired = false
      this.emit('devices', this.list())
      if (was) this.emit('unpaired', this.describe(peer))
      return
    }
    if (peer.paired) return // already paired: nothing to ask
    const code = this.verificationCode(peer)
    this.requests.set(peer.id, code)
    this.emit('pair-request', { device: this.describe(peer), code })
    this.emit('devices', this.list())
  }

  /** Answers a device asking to pair, or changes the answer for one that already is. */
  pair(deviceId, accept) {
    const peer = this.peers.get(deviceId)
    this.requests.delete(deviceId)
    if (!peer) return { ok: false, error: 'that device is not connected' }
    if (!accept) {
      this.send(peer, 'kdeconnect.pair', { pair: false })
      this.unpair(deviceId)
      peer.paired = false
      this.emit('devices', this.list())
      return { ok: true, paired: false }
    }
    this.pinned.set(deviceId, { fingerprint: peer.fingerprint, name: peer.name })
    this.savePinned()
    peer.paired = true
    this.send(peer, 'kdeconnect.pair', { pair: true })
    this.emit('devices', this.list())
    return { ok: true, paired: true, device: this.describe(peer) }
  }

  unpair(deviceId) {
    this.requests.delete(deviceId)
    if (this.pinned.delete(deviceId)) this.savePinned()
  }

  // ------------------------------------------------------------- clipboard

  /** Puts text on the clipboard of every paired device. */
  sendClipboard(text) {
    const content = String(text == null ? '' : text)
    let sent = 0
    for (const peer of this.peers.values()) {
      if (peer.paired && this.send(peer, 'kdeconnect.clipboard', { content })) sent += 1
    }
    return sent
  }

  /** A ping to every paired device, which they show as a notification. */
  ping() {
    let sent = 0
    for (const peer of this.peers.values()) {
      if (peer.paired && this.send(peer, 'kdeconnect.ping', {})) sent += 1
    }
    return sent
  }

  // ---------------------------------------------------------------- state

  describe(peer) {
    return {
      id: peer.id,
      name: peer.name || peer.id,
      type: peer.type || 'phone',
      address: peer.host || '',
      paired: Boolean(peer.paired),
      reachable: this.peers.get(peer.id) === peer,
      code: this.requests.get(peer.id) || '',
      fingerprint: peer.fingerprint || '',
    }
  }

  /** Devices that are here, plus the ones that have paired before and may come back. */
  list() {
    const devices = []
    for (const peer of this.peers.values()) devices.push(this.describe(peer))
    for (const [id, pin] of this.pinned) {
      if (this.peers.has(id)) continue
      devices.push({ id, name: pin.name || id, type: 'phone', address: '', paired: true, reachable: false, fingerprint: pin.fingerprint })
    }
    return devices.sort((a, b) => String(a.name).localeCompare(String(b.name)))
  }

  pinnedPath() {
    return path.join(app.getPath('userData'), 'link', 'paired.json')
  }

  loadPinned() {
    try {
      const saved = JSON.parse(fs.readFileSync(this.pinnedPath(), 'utf8'))
      for (const [id, pin] of Object.entries(saved || {})) {
        if (pin && typeof pin.fingerprint === 'string' && pin.fingerprint) {
          this.pinned.set(id, { fingerprint: pin.fingerprint.toLowerCase(), name: String(pin.name || '') })
        }
      }
    } catch {
      // nothing paired yet
    }
  }

  savePinned() {
    const saved = {}
    for (const [id, pin] of this.pinned) saved[id] = { fingerprint: pin.fingerprint, name: pin.name }
    try {
      fs.mkdirSync(path.dirname(this.pinnedPath()), { recursive: true })
      fs.writeFileSync(this.pinnedPath(), JSON.stringify(saved, null, 2))
    } catch {
      // pairing still holds for this run
    }
  }
}

module.exports = new Link()
module.exports.Link = Link
