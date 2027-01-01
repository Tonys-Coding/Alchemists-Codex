# Cheat Sheet

## Listening

1. A microphone makes a row of numbers.
2. The row becomes a picture: a spectrogram.
3. The encoder looks at all of it.
4. The decoder writes what fits both the sound and the words so far.

In loud noise, and in silence, only the words so far are left. Then it makes things up.

## Speaking

| Way | How it works | For example |
|---|---|---|
| Sound tokens | Continues a text with sound | Qwen3-TTS |
| Out of noise | Clears up a spectrogram | F5‑TTS |

## Talking

| Setting | Too low | Too high |
|---|---|---|
| Silence before its turn | It cuts in | It feels slow |
| How loud speech has to be | A fan counts as speech | Quiet people aren't heard |

```json
{
  "turn_detection": {
    "type": "semantic_vad",
    "eagerness": "low"
  }
}
```

With `low`, people can take their time. With `high`, it answers sooner.

## When something's wrong

| You notice | Try |
|---|---|
| Names come out wrong | Keywords, or a prompt |
| Sentences that nobody said | Cut out the silence first |
| Symbols are read aloud | Tell the language model to leave them out |
| A flat or wrong tune | Say how it should be spoken |
| It cuts in | Go by the words, or wait longer |
| It interrupts itself | Echo cancellation, or headphones |

## Is it really them?

- A few seconds are enough to copy a voice.
- Hang up, and call the number you know.
- A watermark tells you something. No watermark tells you nothing.
