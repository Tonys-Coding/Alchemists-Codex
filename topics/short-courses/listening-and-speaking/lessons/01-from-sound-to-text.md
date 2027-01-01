# 📍 Lesson 1 of 3 — From Sound to Text

Captions on YouTube, notes from a Zoom call, a question you ask ChatGPT out loud: each time, a model turns moving air into words.

## Sound is a row of numbers

A microphone measures the pressure of the air, over and over. OpenAI's Whisper and Google's Gemini Live take 16,000 of these numbers for every second.

No word can be found in such a row. Say "hello" twice, and hardly two numbers match.

## A picture that can be read

```chalk
voice-picture
```

So the row is cut into short pieces, and a program works out which pitches are in each, and how loud they are. Side by side, these columns make a **spectrogram**: a picture with time from left to right, and pitch from low to high.

In that picture, speech has shapes:

- **Vowels** are bright bands. Your mouth decides where they are. For "ee" they're far apart, and for "ah" they're close together.
- **An "s"** is a cloud of hiss at the top.
- **A "t"** is mostly a short silence. Cut a gap into "say", right after the "s", and people hear "stay".

Your own pitch shows as fine stripes, and it hardly moves the bands. That's why a deep voice and a high one can say the same word.

Whisper always takes 30 seconds at once:

| | Size |
|---|---|
| Row of numbers | 480,000 |
| Picture, 80 rows × 3,000 columns | 240,000 |

The rows follow the **mel scale**. Low pitches get many rows and high ones few, because that's how our ears divide them, too.

## From the picture to words

In Whisper, a transformer does the rest, in two parts. The **encoder** looks at the whole picture, so each moment knows what comes before and after it. The **decoder** writes the text, token by token. For every token, it goes by two things: the sound, and the words it has already written.

It needs both. "Two" and "too" sound exactly the same, so only the sentence can tell them apart. A transcript is always a guess from sound *and* context.

You can watch that in live captions. They often change the last words again, because what you said next made another guess more likely.

## When the context is wrong

A name that the model has rarely seen loses against common words that sound like it. "Kubernetes" turns into "Cooper Netties". So tell the model what to expect. With OpenAI's API, you can send this along with the recording:

```json
{
  "model": "gpt-transcribe",
  "prompt": "We talk about servers.",
  "keywords": [
    "Kubernetes",
    "Grafana"
  ]
}
```

These are hints, not orders. They make a word more likely, and the sound still has to fit.

## When there's no sound

The opposite happens in silence, or when only a fan is humming. The sound says nothing, so only the context is left, and the decoder writes what often stands in such a place. In tests with Whisper, the same few sentences came up again and again, though nobody had said a word.

That's why many apps first check whether anyone is speaking. This is called **voice activity detection**, or VAD. Everything else is cut out before the model gets to hear it.

```quiz
title: What did it hear?

# guess
Whisper makes a new column every 10 milliseconds. How many columns does a voice message of 2 minutes have?
scale: 100 to 1000000 log
unit: columns
answer: 12000
within: 1.3
= 100 columns a second, for 120 seconds.

# pick
A recording goes on after everyone has left the room. The transcript ends with "Thank you for watching!" Where does that come from?
- Someone said it very quietly | The room was empty.
* With nothing to hear, the model wrote what often comes at an end | Only the context was left, and many videos end like that.
- It belongs to the next recording | Each file is heard on its own.

# pick
Your product is called Quillow, and every transcript says "pillow". What do you try first?
- Record with more than 16,000 numbers a second | The sound is clear. The word is just unlikely.
- Speak more slowly in every meeting | It still sounds like a common word.
* Give the name along as a keyword | That makes it more likely wherever the sound fits.

# order
Put the steps in order.
1. A microphone measures the air
2. The numbers become a picture of pitches
3. The encoder looks at the whole picture
4. The decoder writes one token after the other
= The model never sees the row of numbers, only the picture.
```
