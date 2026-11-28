'use strict'

// NetShell's identity for the device link: a self-signed certificate whose common name is the device
// id, with its key beside it in the app's profile. KDE Connect names a device by that id and pins the
// certificate a paired peer presents, so this file *is* the device — replace it and every phone has
// to pair again.
//
// No certificate tool is needed: the DER below is assembled by hand and signed with node's own
// crypto, so a fresh profile makes its own identity the first time the link starts.

const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const TEN_YEARS_MS = 10 * 365 * 24 * 60 * 60 * 1000
const SHA256_RSA = { oid: '1.2.840.113549.1.1.11' } // sha256WithRSAEncryption
const COMMON_NAME = '2.5.4.3'

// ---------------------------------------------------------------- ASN.1 DER

// A length is one byte under 128, and a count of bytes from there.
function sized(length) {
  if (length < 0x80) return Buffer.from([length])
  const bytes = []
  for (let left = length; left > 0; left = Math.floor(left / 256)) bytes.unshift(left & 0xff)
  return Buffer.from([0x80 | bytes.length, ...bytes])
}

function tlv(tag, parts) {
  const body = Buffer.concat(parts)
  return Buffer.concat([Buffer.from([tag]), sized(body.length), body])
}

const sequence = (...parts) => tlv(0x30, parts)
const setOf = (...parts) => tlv(0x31, parts)
const tagged = (number, ...parts) => tlv(0xa0 + number, parts)
const nullValue = () => Buffer.from([0x05, 0x00])
const utf8 = (text) => tlv(0x0c, [Buffer.from(text, 'utf8')])
const bitString = (bytes) => tlv(0x03, [Buffer.from([0]), bytes])

// A positive INTEGER: a leading zero keeps a high bit from reading as a negative number.
function integer(bytes) {
  const body = Buffer.isBuffer(bytes) ? bytes : Buffer.from([bytes])
  return tlv(0x02, [body[0] & 0x80 ? Buffer.concat([Buffer.from([0]), body]) : body])
}

function oid(dotted) {
  const parts = dotted.split('.').map(Number)
  const bytes = [parts[0] * 40 + parts[1]]
  for (const part of parts.slice(2)) {
    const chunk = [part & 0x7f]
    for (let left = Math.floor(part / 128); left > 0; left = Math.floor(left / 128)) {
      chunk.unshift(0x80 | (left & 0x7f))
    }
    bytes.push(...chunk)
  }
  return tlv(0x06, [Buffer.from(bytes)])
}

// UTCTime: YYMMDDHHMMSSZ, which is what a certificate of this age uses.
function utcTime(date) {
  const stamp = date.toISOString().replace(/[-:T]/g, '').split('.')[0]
  return tlv(0x17, [Buffer.from(stamp.slice(2) + 'Z', 'ascii')])
}

const algorithm = () => sequence(oid(SHA256_RSA.oid), nullValue())

function pem(label, der) {
  const body = der.toString('base64').replace(/(.{64})/g, '$1\n').trim()
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----\n`
}

function derOf(pemText) {
  const body = String(pemText || '')
    .replace(/-----[^-]+-----/g, '')
    .replace(/\s+/g, '')
  return Buffer.from(body, 'base64')
}

// ---------------------------------------------------------------- identity

/**
 * A self-signed certificate for one device id, its key, and the id itself — the three things the
 * link stores and the protocol names a device by.
 */
function create(deviceId = crypto.randomUUID().replace(/-/g, '')) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
  const name = sequence(setOf(sequence(oid(COMMON_NAME), utf8(deviceId))))
  const now = Date.now()
  const toBeSigned = sequence(
    tagged(0, integer(Buffer.from([2]))), // version 3
    integer(crypto.randomBytes(16)), // serial number
    algorithm(),
    name,
    sequence(utcTime(new Date(now - 24 * 60 * 60 * 1000)), utcTime(new Date(now + TEN_YEARS_MS))),
    name,
    publicKey.export({ type: 'spki', format: 'der' }),
  )
  const signature = crypto.sign('sha256', toBeSigned, privateKey)
  return {
    deviceId,
    cert: pem('CERTIFICATE', sequence(toBeSigned, algorithm(), bitString(signature))),
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  }
}

function filePath() {
  return path.join(app.getPath('userData'), 'link', 'identity.json')
}

/** The identity this profile has, made and written the first time it is asked for. */
function load() {
  try {
    const saved = JSON.parse(fs.readFileSync(filePath(), 'utf8'))
    if (saved && saved.deviceId && saved.cert && saved.key) return saved
  } catch {
    // no identity yet, or one this version cannot read: a new one is made below
  }
  const made = create()
  try {
    fs.mkdirSync(path.dirname(filePath()), { recursive: true })
    fs.writeFileSync(filePath(), JSON.stringify(made, null, 2))
  } catch {
    // an unwritable profile still gets a working identity for this run
  }
  return made
}

/** The SHA-256 of a certificate's DER, as lowercase hex: what a paired peer is pinned by. */
function fingerprint(cert) {
  const der = Buffer.isBuffer(cert) ? cert : derOf(typeof cert === 'string' ? cert : cert && cert.cert)
  return crypto.createHash('sha256').update(der).digest('hex')
}

module.exports = { create, load, fingerprint, filePath }
