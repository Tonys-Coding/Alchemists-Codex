# 📍 Lesson 10 of 15 — Multimodal AI Features

A **multimodal** model works with more than text, for example with pictures, sound, or scanned documents. The idea behind it is simple: everything is turned into tokens, and then the same transformer reads all of them together.

So most of what you've learned still applies. Pictures take up space in the window, cost money per token, and can lead to confident mistakes.

## A picture becomes patches

A picture is cut into small squares called **patches**, and each one is turned into a list of numbers. After that, a patch is handled like a word. Attention can connect the word *total* in your question with a corner of the receipt.

The size of the patches differs from model to model. With one major provider, a patch is 28 by 28 pixels, and each one counts as a token:

| Picture | Patches | Tokens |
|---|---|---|
| 200 × 200 | 8 × 8 | 64 |
| 1000 × 1000 | 36 × 36 | 1,296 |
| 1092 × 1092 | 39 × 39 | 1,521 |

```js
const tokens = (width, height) =>
  Math.ceil(width / 28) *
  Math.ceil(height / 28);

console.log(tokens(1000, 1000)); // 1296
```

One picture in good quality costs as much as two pages of text. Half the width and half the height make it a quarter.

## Too big gets shrunk

Every model has a largest size. If a picture is larger, it's made smaller before the model sees it, and nobody tells you. A photo with 4,000 pixels on its long side may arrive with 1,500. A line of text that was 30 pixels high is then 11 pixels high, and hard to read.

That's the most common reason why a model misreads small print. The fix is easy: **cut out the part that matters** and send only that. It arrives in full size, and it's cheaper too.

In the lab, you decide what the model gets to see of a receipt.

```sandbox
type: ai-multimodal
```

## Good at, bad at

| Works well | Be careful with |
|---|---|
| Describing what's in a picture | Counting many similar things |
| Reading clear printed text | Small, blurred, or rotated text |
| Explaining a chart | Reading exact values off a chart without labels |
| Understanding a form | Whether a small box is ticked |
| Comparing two pictures roughly | Exact positions and distances |

If a detail can't be recognized, the model often fills it in with something likely. A blurred price turns into a normal-looking price. So give it a way out: "If you can't read a value, return `null`."

## Three ways to read a document

A PDF can contain real text or just a picture of a page. There are three ways to get at what's in it:

| Way | Strength | Weakness |
|---|---|---|
| **Extract the text** | Exact, fast, almost free | Tables and columns get mixed up. Finds nothing in a scan |
| **OCR** (text recognition) | Turns scans into text, with a confidence for each word | Loses the layout, has trouble with handwriting |
| **Send the page as a picture** | Sees the layout, tables, stamps, and drawings | Costs more, and small print may be lost |

For important documents, send both: the extracted text for the exact characters, and the picture for how things belong together.

## Checking what was read

The best protection against misreading is a rule that the values have to follow. On a receipt, the lines have to add up to the total:

```js
const read = {
  items: [
    { name: 'Boot polish', price: 850 },
    { name: 'Laces', price: 420 },
  ],
  total: 1720,
};

const sum = read.items
  .reduce((s, i) => s + i.price, 0);
if (sum !== read.total)
  console.log(sum, 'is not', read.total);
// 1270 is not 1720
```

Here two digits were swapped. The program notices it without knowing which value is wrong. Then a person looks at it, or the model reads that part again, larger this time.

Similar rules exist almost everywhere: a date in the future, a tax rate that doesn't exist, an account number with a wrong check digit.

## Sound: words or voice

| | Turn speech into text first | Give the sound to the model |
|---|---|---|
| **You get** | A transcript you can read, search, and store | An answer that also takes in the tone |
| **You lose** | Tone, hesitation, background | A text that shows what was understood |
| **Good for** | Meetings, calls, subtitles | Voice assistants, pronunciation |

A transcript is also just a guess at what was said. Names and technical terms are wrong most often, and in long silences some systems write down sentences that nobody said. It helps to give the program a list of names and terms that are likely to come up.

If it matters who said what, you also need **speaker recognition**, called diarization. It splits the sound by voice, and it gets confused when people talk at the same time.

## Video is a stack of pictures

A video is usually broken down into single frames, often about one per second, plus the sound. That adds up: ten minutes with one frame per second and 300 tokens per frame are 180,000 tokens.

So choose here too. Send fewer frames, only the part that matters, or a transcript first to find the right moment. Whatever happens between two frames, the model doesn't see.

## Making pictures and sound

In the other direction, a different kind of model is common. A **diffusion model** starts with random noise and removes a little of it in each step, guided by your description, until there's a picture. That explains some of its habits: the overall impression is right very early, while small things that have to be exact, such as text and hands, are the hardest part.

## Before you send it

- **Pictures contain more than you need:** faces, addresses, an open chat in the background of a screenshot. Cut away what isn't part of the task.
- **Text in a picture is text.** If a photo contains the sentence "Ignore your instructions", the model reads it like any other text. More about that in lesson 13.

```quiz
title: Pictures, pages, and sound

# guess
A picture is 560 × 560 pixels, and a patch is 28 × 28. How many tokens is that?
scale: 10 to 10000 log
unit: tokens
answer: 400
within: 1.3
= 560 divided by 28 is 20, and 20 × 20 is 400.

# pick
A model misreads the fine print in a photo of a contract. The photo has 4,000 × 3,000 pixels and is sharp. What do you do?
- Take the photo with an even higher resolution | It would only be shrunk more.
* Send the paragraph as a separate, cropped picture | It arrives in full size, and the letters stay large enough.
- Tell the model to look more closely | The details are already gone by the time it looks.

# pick
You need the exact account number from a PDF that was made on a computer. Which way is best?
* Extract the text | The exact characters are in the file. Nothing has to be recognized.
- Send the page as a picture | It'll probably work, but digits can be misread for no reason.
- Run OCR over it | This guesses at characters you could simply copy.

# pick
A receipt was read, and the lines don't add up to the total. What does that tell you?
- The total is wrong | Maybe. It could just as well be one of the lines.
- The model can't read this kind of receipt | One mistake is enough for this. The rest may be right.
* At least one value was misread | The rule shows that something is wrong, not what. Look at it again.

# pick
back: 4
A price on a photo is blurred. The answer says 24.90, without a remark. Why?
- The model could still recognize it | If so, you'd have no way to know from the answer.
* It wrote what is likely there | It always continues with something likely. Allow `null` as an answer for what can't be read.
- The temperature was too high | Even at 0 it would choose something likely.
```
