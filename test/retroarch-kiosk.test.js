'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const wiring = require('../vendor/netshell-core/src/emulator-wiring')

// Port 1 has to ask for the bridge's pad, and the numbers have to be the Xbox 360 profile's. The
// pad has stopped working four times when one of these lines moved, so the block is pinned here.
const PORT_1 = [
  'input_player1_joypad_index = "1"',
  'input_player1_a_btn = "1"',
  'input_player1_b_btn = "0"',
  'input_player1_x_btn = "3"',
  'input_player1_y_btn = "2"',
  'input_player1_l_btn = "4"',
  'input_player1_r_btn = "5"',
  'input_player1_l2_axis = "+4"',
  'input_player1_r2_axis = "+5"',
  'input_player1_l3_btn = "8"',
  'input_player1_r3_btn = "9"',
  'input_player1_start_btn = "6"',
  'input_player1_select_btn = "7"',
  'input_player1_up_btn = "h0up"',
  'input_player1_down_btn = "h0down"',
  'input_player1_left_btn = "h0left"',
  'input_player1_right_btn = "h0right"',
  'input_player1_l_x_plus_axis = "+0"',
  'input_player1_l_x_minus_axis = "-0"',
  'input_player1_l_y_plus_axis = "-1"',
  'input_player1_l_y_minus_axis = "+1"',
  'input_player1_r_x_plus_axis = "+2"',
  'input_player1_r_x_minus_axis = "-2"',
  'input_player1_r_y_plus_axis = "-3"',
  'input_player1_r_y_minus_axis = "+3"',
]

test('the RetroArch kiosk puts the bridge pad in port 1 and keeps autodetection off', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'netshell-kiosk-'))
  try {
    await wiring.writeRetroArchKiosk({ id: 'retroarch', installDir: dir })
    const text = await fs.readFile(path.join(dir, wiring.RETROARCH_KIOSK_FILE), 'utf8')
    const lines = text.split('\n')

    assert.ok(
      lines.includes('input_autodetect_enable = "false"'),
      'autodetection must stay off: left on, it hands port 1 to the real controller and the pad ' +
        'reaches no game',
    )
    assert.equal(
      lines.filter((line) => line.startsWith('input_player1_joypad_index')).length,
      1,
      'port 1 asks for one index, and that index is the bridge pad, not the XInput slot',
    )
    for (const line of PORT_1) {
      assert.ok(lines.includes(line), `port 1 keeps its Xbox 360 bind: ${line}`)
    }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
