# SK12 hardware: what our unit really does

Measured with [tools/midi-monitor](../tools/midi-monitor/) on 29 Dec 2026, Mac, Chromium (Edge 158). Raw reports: `sk12-report-2026-12-29-*.md`.

## Ports

| Connection | Ports | Notes |
|---|---|---|
| Bluetooth | `SMC-PAD Bluetooth` (manufacturer `sincoaudio`), one in, one out | Paired in Audio MIDI Setup |
| USB | `SMC-PAD -Master`, `SMC-PAD -Private`, `SMC-PAD -MCP` (manufacturer `Generic`), each in and out | Every message arrives on **both Master and Private** at the same time. MCP sends nothing. |

The app must listen to one input per device (prefer `-Master` on USB) or drop duplicates. Otherwise each hit plays twice. This is on top of the USB plus Bluetooth duplicate case in CLAUDE.md.

## Messages (identical over USB and Bluetooth)

| Control | Message | Differs from spectalive? |
|---|---|---|
| Pads 1–16 | Note on/off **52–67**, ch 10, real note off on release | **Yes**: spectalive says 36–51 |
| Pad pressure | Channel aftertouch, ch 10 | Not documented. Ignore for now. |
| Knobs 1–8 | CC 30–37, ch 1, endless encoders sending an absolute 0–127 counter | No |
| `<` `>` | CC 25, 26, ch 1, 127 on press, 0 on release | No |
| Transport 1–3 | CC 27, 28, 29, ch 1, 127 on press, 0 on release | No |

Pad order: 52 is pad 1 and 67 is pad 16, ascending. This was inferred from pressing pad 1 and pad 16. Confirm by eye that pad 1 is bottom left.

Keep the pad base note configurable. Other banks or modes may shift it.

## Open questions

- **Knobs:** endless encoders (confirmed by the owner, 2026-12-29). Each keeps an internal 0–127 counter and steps one per detent. The app follows the direction of change (`v − last`, and a repeated 127 or 0 counts as one more step that way). Soft takeover is not needed and is not used. Knob 7 (CC 36) changes character every 4 detents.
- **Velocity:** Bluetooth gave velocity 30–127 in the first run. Every hit after that, USB and Bluetooth, was 127. Check for a fixed-velocity setting on the pad.
- **Latency, USB vs Bluetooth:** not measured yet. The 0 ms figure in the USB report was Master vs Private, so it doesn't count.
- **Shift and bank buttons:** nothing seen yet.

## Pad lights

The pad lights itself when pads are pressed. The computer cannot drive the lights with ordinary MIDI:

- Note on/off to Bluetooth out: nothing.
- Note on/off to USB Private, Master and MCP on ch 10 and ch 1, all 16 pad notes at velocity 127. Channel steps 1–16 and velocity steps on pad 1: nothing.

**Decision so far:** the screen carries pad colour and animation. The spectalive SysEx/GATT colour protocol (handshake, apparently writes to flash) has not been tried and needs explicit approval first. Never send firmware or config writes.
