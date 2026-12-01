'use strict'

// The bytes of NetShell's pointer: an animated cursor (.ani) whose frames are a breathing accent
// dot inside a turning black-and-white ring. It is built here, away from the file system and the
// shell helper, so the format can be checked on its own.

// The image is 32x32 with the dot's middle on the hotspot, so the click point is the dot itself.
// The dot shrank to leave room for the ring: it now runs 12–16px across, and the ring around it
// reaches 28px, still inside the largest pointer Windows will draw.
const SIZE = 32
const RING = 1 // dark edge, in pixels, that keeps the dot legible on any background
const HALO = 11 // inside edge of the turning ring
const HALO_OUTER = 14 // outside edge; the ring is three pixels wide with a gap to the dot
const SEGMENTS = 4 // quadrants, black and white in turn
const FRAMES = 16 // one turn, 22.5° a frame
const JIFFIES = 5 // 5/60 s a frame: a turn every 1.33 s, one breath in the same time
const RADIUS_MIN = 6
const RADIUS_MAX = 8
const OPACITY = 0.7 // the dot is 30% transparent; the ring is drawn solid
const TAU = Math.PI * 2

function accentColour(accent) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(accent || ''))
  if (!match) return [242, 242, 242]
  const value = parseInt(match[1], 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

// Which quadrant of the ring sits at this point, with the pattern turned by the frame's phase. Two
// quadrants are black and two white, so a small turn is visible rather than mapping onto itself.
function ringColour(dx, dy, turn) {
  const angle = (Math.atan2(dy, dx) + turn + TAU) % TAU
  const quadrant = Math.floor((angle / TAU) * SEGMENTS)
  return quadrant % 2 === 0 ? [0, 0, 0] : [255, 255, 255]
}

// One frame of the breath and the turn: the dot swells and shrinks, dimming as it goes, while the
// ring steps round. `phase` is the frame's place in the loop, 0 to 1. Neither moves the hotspot, so
// the point being clicked stays under the dot.
function framePixels(phase, colour, crossed) {
  const breath = (1 - Math.cos(phase * TAU)) / 2
  const radius = RADIUS_MIN + (RADIUS_MAX - RADIUS_MIN) * breath
  const alpha = OPACITY * (0.8 + 0.2 * breath)
  const turn = phase * TAU
  const [red, green, blue] = colour
  const centre = SIZE / 2
  const samples = 4 // per axis, so the round edge is smooth at cursor size
  const perPixel = samples * samples
  const pixels = Buffer.alloc(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      let covered = 0
      let alphaSum = 0
      let redSum = 0
      let greenSum = 0
      let blueSum = 0
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const dx = x + (sx + 0.5) / samples - centre
          const dy = y + (sy + 0.5) / samples - centre
          // The lined dot has a see-through line standing through it, running past its top and
          // bottom edges and through the ring.
          if (crossed && Math.abs(dx) <= 1) continue
          const distance = Math.sqrt(dx * dx + dy * dy)
          let sampleRed = 0
          let sampleGreen = 0
          let sampleBlue = 0
          let sampleAlpha = 0
          if (distance <= radius) {
            sampleRed = red
            sampleGreen = green
            sampleBlue = blue
            sampleAlpha = alpha
          } else if (distance <= radius + RING) {
            sampleAlpha = alpha
          } else if (distance >= HALO && distance <= HALO_OUTER) {
            ;[sampleRed, sampleGreen, sampleBlue] = ringColour(dx, dy, turn)
            sampleAlpha = 1
          } else {
            continue
          }
          covered += 1
          alphaSum += sampleAlpha
          redSum += sampleRed * sampleAlpha
          greenSum += sampleGreen * sampleAlpha
          blueSum += sampleBlue * sampleAlpha
        }
      }
      if (!covered) continue
      const index = ((SIZE - 1 - y) * SIZE + x) * 4 // DIB rows run bottom-up
      pixels[index] = Math.round(blueSum / alphaSum)
      pixels[index + 1] = Math.round(greenSum / alphaSum)
      pixels[index + 2] = Math.round(redSum / alphaSum)
      pixels[index + 3] = Math.round((255 * alphaSum) / perPixel)
    }
  }
  return pixels
}

// 1bpp mask rows, each padded to four bytes.
function maskBytes() {
  return SIZE * Math.ceil(SIZE / 32) * 4
}

function bitmap(pixels) {
  const header = Buffer.alloc(40)
  header.writeUInt32LE(40, 0) // biSize
  header.writeInt32LE(SIZE, 4) // biWidth
  header.writeInt32LE(SIZE * 2, 8) // biHeight: the colour image plus its mask
  header.writeUInt16LE(1, 12) // biPlanes
  header.writeUInt16LE(32, 14) // biBitCount
  header.writeUInt32LE(pixels.length + maskBytes(), 20) // biSizeImage
  return Buffer.concat([header, pixels, Buffer.alloc(maskBytes())])
}

// One cursor image: directory, entry with the hotspot, then the bitmap.
function image(pixels) {
  const directory = Buffer.alloc(6)
  directory.writeUInt16LE(2, 2) // type 2: a cursor
  directory.writeUInt16LE(1, 4) // one image
  const entry = Buffer.alloc(16)
  entry[0] = SIZE // 0 would mean 256
  entry[1] = SIZE
  entry.writeUInt16LE(SIZE / 2, 4) // x hotspot
  entry.writeUInt16LE(SIZE / 2, 6) // y hotspot
  const data = bitmap(pixels)
  entry.writeUInt32LE(data.length, 8)
  entry.writeUInt32LE(22, 12) // straight after directory and entry
  return Buffer.concat([directory, entry, data])
}

function chunk(id, data) {
  const head = Buffer.alloc(8)
  head.write(id, 0, 'ascii')
  head.writeUInt32LE(data.length, 4)
  return data.length % 2 ? Buffer.concat([head, data, Buffer.alloc(1)]) : Buffer.concat([head, data])
}

// An .ani holding the frames, laid out the way Windows' own animated cursors are: one header, then
// a framelist holding an icon chunk per frame. AF_ICON (bit 0) marks each frame as a complete cursor
// file. A rate chunk is left out on purpose — JifRate in the header already gives the speed.
function animated(images) {
  const anih = Buffer.alloc(36)
  anih.writeUInt32LE(36, 0) // cbSize
  anih.writeUInt32LE(images.length, 4) // cFrames
  anih.writeUInt32LE(images.length, 8) // cSteps
  anih.writeUInt32LE(32, 20) // cBitCount
  anih.writeUInt32LE(1, 24) // cPlanes
  anih.writeUInt32LE(JIFFIES, 28) // JifRate
  anih.writeUInt32LE(1, 32) // flags
  const frames = chunk(
    'LIST',
    Buffer.concat([Buffer.from('fram', 'ascii'), ...images.map((frame) => chunk('icon', frame))]),
  )
  const riff = Buffer.alloc(12)
  riff.write('RIFF', 0, 'ascii')
  riff.writeUInt32LE(4 + 8 + 36 + frames.length, 4)
  riff.write('ACON', 8, 'ascii')
  return Buffer.concat([riff, chunk('anih', anih), frames])
}

// Two shapes: the ringed dot for the arrow, and the same thing with a vertical line through it for
// text and for links.
function build(accent, shape) {
  const colour = accentColour(accent)
  const crossed = shape === 'crossed'
  const images = []
  for (let i = 0; i < FRAMES; i += 1) images.push(image(framePixels(i / FRAMES, colour, crossed)))
  return animated(images)
}

module.exports = { build }
