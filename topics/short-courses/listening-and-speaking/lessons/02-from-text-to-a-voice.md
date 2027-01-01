# 📍 Lesson 2 of 3 — From Text to a Voice

When an app reads to you, nobody has recorded those words. The voice is made from scratch, each time you press play.

## Tokens made of sound

A language model continues a text with one token after the other. It can do the same with sound, once there are tokens for it.

A **codec** makes them. It's a network that learned to pack speech into very few numbers, and to unpack it again. Mimi, an open one, turns every 80 milliseconds into a handful of tokens:

| One second of speech | Bits |
|---|---|
| As 16,000 numbers | 256,000 |
| As tokens from Mimi | 1,100 |

```chalk
voice-tokens
```

Now **text-to-speech** works like writing. The model reads the text, continues with sound tokens, and the codec plays them. Qwen3-TTS works this way. There's some chance in every token, so the same sentence sounds a little different each time.

## Or out of noise

Others go the way of picture models. F5‑TTS begins with noise, and clears it up until there's a spectrogram of the whole sentence. A second network, the **vocoder**, turns that picture into sound.

## What the text doesn't say

"You stay." "You stay?" The words are the same, and only the tune tells you what's meant. Tune, rhythm, and stress together are called **prosody**, and hardly any of it is in the text. The model guesses it from the context, just as you do when you read aloud.

So help it with what you write:

| You write | You may hear | Better |
|---|---|---|
| Dr. Lee, 12 Park Dr. | "Doctor" twice | Doctor Lee, 12 Park Drive |
| Call 5550142 | "five million …" | 5 5 5, 0 1 4 2 |
| A list with dashes | One breathless sentence | Full sentences |

If a language model writes the text, put this into its instructions: no lists, no symbols, and numbers the way they're spoken.

Many models also take a second text that says *how* to speak:

```json
{
  "text": "Your table is ready.",
  "instruct": "Warm, in no hurry"
}
```

## A voice from three seconds

Give the model a few seconds of somebody's speech first, and it goes on in that voice. This is **voice cloning**. Nothing is trained for it. The sample works like the beginning of a text, and the most likely way to continue is in the same voice.

It takes:

- **Qwen3-TTS:** three seconds.
- **ElevenLabs, instant:** one to two minutes.
- **ElevenLabs, professional:** at least 30 minutes. This one is trained, and gets closer.

## A voice proves nothing anymore

Three seconds are in every video you post. So if a relative calls and urgently needs money, hang up, and call the number you know. And no bank should let you in by voice alone.

Companies try to keep this in check. Before OpenAI copies a voice, its owner has to read out a sentence of consent. The podcasts from NotebookLM have an inaudible **watermark** called SynthID. But open models run on any computer, so a missing mark proves nothing.

```quiz
title: How is it said?

# pick
You have the same sentence read twice, and it sounds different. Why?
- The text was understood differently | The words are the same, and so is what they mean.
* Each sound token is partly chance | So no two runs are quite alike.
- The codec wears out a little each time | It's a program, and it always unpacks in the same way.

# guess
Mimi makes a new group of tokens every 80 milliseconds. How many groups are in 10 seconds of speech?
scale: 10 to 1000 log
unit: groups
answer: 125
within: 1.25
= 10,000 milliseconds divided by 80.

# pick
Your app reads the answers of a chatbot aloud, and says "asterisk asterisk important". Where do you fix it best?
- In the voice model, by choosing a calmer voice | It would read the same symbols, only calmly.
- In the codec, with more tokens per second | That changes the quality, not the words.
* In the instructions for the chatbot: no symbols | What isn't written can't be read aloud.

# pick
Someone who sounds just like your boss calls, and wants a password right away. What's the best check?
* Hang up, and call the number you know | That reaches the real person, whatever the voice was like.
- Ask for a whole sentence, and listen for mistakes | Good copies get whole sentences right.
- Look for a watermark in the call | Many voices have none, and that proves nothing.
```
