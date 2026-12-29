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

Other banks shift the notes by 16 each; see Pad banks below.

## Open questions

- **Knobs:** endless, but each keeps a 0–127 counter that **stops at the ends**. At 0, turning down sends nothing, so the knob seems dead until it is turned up first (owner, 2026-12-29). The app (`Encoders` in `lib/sk12-midi.js`) sends each knob its own CC with value 64 when the pad connects and when a knob rests. That's an ordinary CC, not SysEx or config. If the SK12 accepts it, the counter sits in the middle and the knob turns freely both ways. The first turn shows whether it worked: the console logs "SK12 knobs re-centre: yes" or "no". If it says no, the app works from the raw counter and the dead-at-the-end problem stays. Then the option is a relative knob mode in M-VAVE's own editor, if it has one. **Result (owner, 2026-12-29, Bluetooth): "no".** The SK12 ignores incoming CCs, so the app works from the raw counter. The owner reports the knobs work as expected. A knob whose counter is right at 0 or 127 may still need one click the other way first.
- **Knob layout (owner, 2026-12-29):** two columns, four rows, knob 1 bottom left: `7 8 / 5 6 / 3 4 / 1 2`. The printed words (rate, swing, tempo, latch) aren't used by the app. Assumed CC 30 = knob 1 … CC 37 = knob 8. Check by turning knob 1 in the monitor.
- **Pad banks (owner, 2026-12-29, report 14-45):** the bank buttons send nothing themselves. Shift+16 moves the pad bank up and Shift+15 moves it down; the pad colours change. Every bank moves the 16 notes by 16: bank −3 is 4–19, −2 20–35, −1 36–51, home 52–67, +1 68–83, +2 84–99, +3 100–115. That makes seven banks (the next one up would pass 127). The app reads the bank from the note (`padFromNote` in `lib/sk12-midi.js`) and only finds out about a bank change when a pad is hit. The 36-vs-52 pad-base guess is gone. The knob bank button also sends nothing; what the knobs send after a knob bank change is **not yet measured**.
- **Shift + pad (owner, 2026-12-29, Bluetooth):** sends **nothing**. Pad 1, then Shift with all 16 pads, then pad 16: only notes 52 and 67 arrived. Shift and Shift+pad are handled inside the SK12, so the app can't use them. Sampling stays on holding transport CC 29.
- **Velocity:** Bluetooth gave velocity 30–127 in the first run. Every hit after that, USB and Bluetooth, was 127. Check for a fixed-velocity setting on the pad.
- **Latency, USB vs Bluetooth:** not measured yet. The 0 ms figure in the USB report was Master vs Private, so it doesn't count.
- **Shift and bank buttons:** nothing seen yet.
- **Transport roles:** CC 27 is play/stop (confirmed by the owner, 2026-12-29). The app holds CC 29 to sample and keeps CC 28 for recording into the sequence. Both are guesses at which physical button suits which job.

## Pad lights

The pad lights itself when pads are pressed. The computer cannot drive the lights with ordinary MIDI:

- Note on/off to Bluetooth out: nothing.
- Note on/off to USB Private, Master and MCP on ch 10 and ch 1, all 16 pad notes at velocity 127. Channel steps 1–16 and velocity steps on pad 1: nothing.

**Decision so far:** the screen carries pad colour and animation. The spectalive SysEx/GATT colour protocol (handshake, apparently writes to flash) has not been tried and needs explicit approval first. Never send firmware or config writes.
