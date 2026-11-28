'use strict'

// The KDE Connect packet, on the wire: four bytes of big-endian length, then that many bytes of
// UTF-8 JSON — {"id": …, "type": …, "body": {…}}. The same shape carries the UDP identity, which is
// the only packet sent in the clear.

const crypto = require('node:crypto')

// Version 7 is what the desktop and Android builds speak, and what a phone's own packet has to
// match to be worth talking to.
const VERSION = 7
const HEADER = 4
// A packet is small; a payload (a file) is not, and those travel on their own connection.
const MAX_PACKET = 8 * 1024 * 1024

// What NetShell can take and what it can send. A peer is only offered a plugin both ends list.
const INCOMING = ['kdeconnect.ping', 'kdeconnect.clipboard', 'kdeconnect.clipboard.connect']
const OUTGOING = ['kdeconnect.ping', 'kdeconnect.clipboard', 'kdeconnect.clipboard.connect']

function nextId() {
  return String(Date.now()) + crypto.randomInt(1000).toString().padStart(3, '0')
}

/** One packet as the bytes that go down the socket. */
/**
 * The identity datagram: the same packet as bare JSON. The length prefix is only for a stream — a
 * datagram already knows where it ends, and this is how every implementation broadcasts.
 */
function datagram(type, body = {}) {
  return Buffer.from(JSON.stringify({ id: nextId(), type, body }), 'utf8')
}

function frame(type, body = {}) {
  const json = Buffer.from(JSON.stringify({ id: nextId(), type, body }), 'utf8')
  const header = Buffer.alloc(HEADER)
  header.writeUInt32BE(json.length, 0)
  return Buffer.concat([header, json])
}

/** The body of the packet a device announces itself with, and answers with once connected. */
function identity({ deviceId, deviceName, tcpPort, targetDeviceId, targetProtocolVersion } = {}) {
  const body = {
    deviceId,
    deviceName,
    deviceType: 'desktop',
    protocolVersion: VERSION,
    incomingCapabilities: INCOMING.slice(),
    outgoingCapabilities: OUTGOING.slice(),
  }
  if (tcpPort) body.tcpPort = tcpPort
  // A reply to a device that connected names the device it is for, so a stray connection cannot be
  // mistaken for the peer it claims to be.
  if (targetDeviceId) body.targetDeviceId = targetDeviceId
  if (targetProtocolVersion) body.targetProtocolVersion = targetProtocolVersion
  return body
}

/**
 * Turns the bytes arriving on a socket into whole packets. A packet that arrives in pieces is held
 * until the rest of it does, and one that claims a silly length ends the stream rather than the app.
 */
class Reader {
  constructor(onPacket, onError = () => {}) {
    this.onPacket = onPacket
    this.onError = onError
    this.buffer = Buffer.alloc(0)
    this.broken = false
  }

  push(chunk) {
    if (this.broken) return
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk
    while (this.buffer.length >= HEADER) {
      const length = this.buffer.readUInt32BE(0)
      if (length === 0) {
        this.broken = true
        this.onError(new Error('empty packet'))
        return
      }
      if (length > MAX_PACKET) {
        this.broken = true
        this.onError(new Error('packet too large'))
        return
      }
      if (this.buffer.length < HEADER + length) return
      const json = this.buffer.subarray(HEADER, HEADER + length).toString('utf8')
      this.buffer = this.buffer.subarray(HEADER + length)
      let packet
      try {
        packet = JSON.parse(json)
      } catch {
        this.broken = true
        this.onError(new Error('packet is not JSON'))
        return
      }
      if (packet && typeof packet.type === 'string') this.onPacket(packet)
    }
  }
}

/** One datagram as a packet, or null when it is not one. */
function fromDatagram(chunk) {
  try {
    const packet = JSON.parse(chunk.toString('utf8'))
    return packet && typeof packet.type === 'string' ? packet : null
  } catch {
    return null
  }
}

module.exports = { VERSION, frame, datagram, identity, Reader, fromDatagram, INCOMING, OUTGOING }
