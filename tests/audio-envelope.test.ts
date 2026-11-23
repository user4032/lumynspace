import assert from "node:assert/strict"
import { test } from "node:test"
import { audioEnvelope } from "../src/lib/audio-envelope"

test("waveform follows the signal across channels and silence", () => {
  assert.deepEqual(audioEnvelope([new Float32Array(80)], 4), [0, 0, 0, 0])
  const signal = new Float32Array(80)
  signal.fill(0.25, 20, 40); signal.fill(0.5, 40, 60); signal.fill(1, 60)
  assert.deepEqual(audioEnvelope([signal], 4), [0, 0.25, 0.5, 1])
  assert.deepEqual(audioEnvelope([new Float32Array(80), signal], 4), [0, 0.25, 0.5, 1])
  assert.deepEqual(audioEnvelope([]), [])
})
