# 📍 Lesson 3 of 3 — From Pictures to Videos

A video is 24 pictures a second. But if you have them made one by one, you get 24 different cats.

## All frames at once

```chalk
pictures-frames
```

So the whole clip begins as one block of noise, and all of it is cleaned up together. The model cuts the block into **spacetime patches**: small squares that last for a few frames. Each patch looks at all the others, in every moment. That way, the cat in the last frame knows what it looked like in the first.

Steps, seed, guidance, and latent work as before.

## Why clips are short

Five seconds in 720p are more than 330 million numbers. So they're packed even tighter than pictures. The open model Wan 2.2 makes 4 frames into one, and 16 × 16 pixels into one spot, and still needs several minutes on a good graphics card.

And the work grows faster than the clip: twice as many patches, each looking at twice as many others, is four times the work. That's one reason why Gemini Omni Flash stops at 15 seconds.

For more, you use **extension**: the model gets the end of the clip, and continues from there. What can't be seen in that part is forgotten, so someone who left may come back in another coat.

## Steering a clip

| You give | The model fills in |
|---|---|
| Only words | Everything |
| A first frame | What happens next |
| A first and a last frame | The way from one to the other |
| Pictures of a person or a product | A clip in which they look like that |

A **first frame** is the most useful of these. A picture costs far less than a clip, so try pictures until one is right, and then let it move.

Newer models make the sound as well. In LTX-2, picture and sound look at each other while they're made, so you hear a door when it shuts.

## It looks right, but nothing is calculated

There's no 3D scene inside, and no gravity. The model only knows how things usually look when they move. Walking and waves look good, since there are countless videos of them. Breaking glass often goes wrong. So do things that disappear behind others, because the model has to remember them.

## Where a file comes from

Two kinds of marks can tell you that a file was made by AI:

- **Content Credentials** are a signed note in the file that says which tool made it. A screenshot loses that note.
- **SynthID** is an invisible pattern in the picture itself. It survives light cropping and compressing.

Pictures from ChatGPT have both, and those from Gemini have SynthID. But if nothing is found, that proves nothing: many models leave no marks, and marks get lost.

In the lab, everything starts with real noise. The model is tiny: it knows 540 little pictures and 450 clips, so few that its best guess can be calculated without training.

```sandbox
type: pictures-noise
```

```quiz
title: What holds a clip together?

# pick
In a clip, a sign changes its color whenever someone walks past it. What's the most likely reason?
- The clip has too few frames per second | Then the movement would stutter, and the color would stay.
* Nothing in view tells the model the old color | While it's covered, the model has to remember it.
- The sign has no Content Credentials | Those only say where the file comes from.

# guess
A model needs 2 minutes for a clip of 5 seconds. If every patch looks at all others, how long does it take for 10 seconds, roughly?
scale: 1 to 30
unit: minutes
answer: 8
within: 2
= Twice the patches, each with twice as many to look at, is four times the work.

# pick
You need a clip of your product, and every attempt costs money. What's a good first step?
- Ask for the longest clip, and cut it | You'd pay the most for each attempt.
- Describe it in more and more detail | Words rarely get a product exactly right.
* Make one good picture, and use it as the first frame | A picture is cheap to repeat, and the clip starts from it.

# pick
A checker finds no SynthID in a video. What do you know?
- It was filmed | Many models don't add this mark.
- Another company's model made it | It might have, but the video could also be real.
* Nothing for sure | The mark may be lost, or there never was one.
```
