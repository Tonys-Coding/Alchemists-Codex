# 📍 Lesson 3 of 3 — Talking in Real Time

Between two people, the gap from one turn to the next is about 0.2 seconds. Finding your words takes longer than that, so you begin while the other person is still talking. A machine has to keep up with this.

## A chain, or one model

```chalk
voice-turns
```

Many phone assistants are a **chain**: one model writes down what you say, a language model answers, and a third one reads the answer aloud. ChatGPT's voice and Gemini Live use **speech-to-speech** instead: one model takes in sound, and gives sound back.

| | Chain | Speech-to-speech |
|---|---|---|
| Tone, laughter, hesitation | Lost in the text | Heard |
| Which language model | Any you like | Only this one |
| What was said | Written down at each step | Needs an extra transcript |

A chain would be slow if each part waited for the one before. So everything is **streamed**: the first sentence is already being spoken while the third is still being written.

## Are you done?

The hardest part isn't the answer. It's knowing when to give it.

The simple way: wait for silence. With OpenAI's Realtime API, you set it like this:

```json
{
  "turn_detection": {
    "type": "server_vad",
    "silence_duration_ms": 500
  }
}
```

After half a second of silence, it's the model's turn. But people also stop to think. Wait too briefly, and the machine cuts in. Wait too long, and every answer feels slow. No number is right for both.

So newer systems also go by the words. "I'd like a room with" can't be the end, and "That's all, thanks" can. This is **semantic turn detection**. Above, the type would be `semantic_vad`. It waits longer when a sentence sounds unfinished.

## When you cut in

You interrupt, and the machine should stop at once. That's called **barge-in**, and three things have to happen:

1. The voice goes silent.
2. Everything that was made but not played is thrown away. A model is faster than your ears, so that may be a lot.
3. Its memory is cut to what you heard. Otherwise, it thinks it told you the price.

For this, the microphone stays open while the machine talks. But then it also picks up the machine's own voice from the speaker. Without **echo cancellation**, which takes that sound out again, the assistant would interrupt itself. In a browser, you ask for it like this:

```js
navigator.mediaDevices.getUserMedia({
  audio: { echoCancellation: true },
});
```

With headphones, there's no echo at all.

## Without turns

The open model Moshi has no turns at all. It listens the whole time, also while it speaks, and makes its own sound in a second track beside yours. So it can say "mm-hm" while you go on. It answers after about 0.2 seconds, as people do.

In the lab, a carved mask talks to you. Its voice is calculated on your phone, and so is what its ear hears. The ear isn't a trained network: it knows only a few sounds, and compares. Turn the sound on if you can, but it also works without.

```sandbox
type: voice-mask
```

```quiz
title: Whose turn is it?

# pick
A caller reads out a card number in groups of four, and the assistant cuts in after each group. What helps?
- A faster language model | It would cut in just as often, only sooner.
* Going by what was said, and not only by silence | After 4 of 16 digits, nobody is done.
- A voice that speaks more slowly | The problem is when it speaks, not how.

# pick
On a laptop, an assistant keeps stopping after its first word. With headphones, all is well. What's wrong?
* It hears itself, and takes that for you | Headphones keep its voice away from the microphone.
- The language model answers too briefly | Then it would do so with headphones, too.
- The silence it waits for is too long | That makes it start late, not stop early.

# order
You cut in. What has to happen, in this order?
1. The microphone picks up your voice
2. The machine's voice stops
3. What wasn't played is thrown away
4. The model answers to what you said
= Its memory also ends where you cut in.

# pick
You want a learner's accent to be corrected. Which one do you choose?
- A chain, since everything is written down | The text has the words, but not how they sounded.
- Either of them, since both hear the learner | In a chain, the language model only gets text.
* Speech-to-speech | It works with the sound itself.
```
