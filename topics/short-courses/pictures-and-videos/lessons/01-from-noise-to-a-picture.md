# 📍 Lesson 1 of 3 — From Noise to a Picture

Ask for a cat on a roof, and no cat is looked up or cut out. Models like FLUX and Stable Diffusion begin with random noise, like the static on an old TV, and clean it up until there's a picture.

## One skill: guessing what's behind noise

```chalk
pictures-training
```

To train such a model, you take a picture, put noise over it, and let the model guess what's behind it. Then you compare its guess with the real picture, and adjust the model a little. You do that with a huge number of pictures, and with little noise or a lot.

A model like this is called a **diffusion model**. Now give it pure noise, with nothing behind it. It will guess anyway.

## Many small steps

The first guess is a blur: the average of everything that could be there. So the model goes only part of the way, and guesses again.

```js
let image = noise(seed);

for (let n = 20; n > 0; n--) {
  const guess = model(image, prompt);
  image = mix(image, guess, 1 / n);
}
```

First comes the light and where the large shapes are, then what they are, and last the eyes, hairs, and letters. What was settled early stays. If you don't like how a picture is built, you need other noise, not more steps.

That's what the **seed** is for, the number that the noise is made from. The same seed, words, and settings give you the same picture again, or nearly the same on another graphics card. Keep the seed, change one word, and you see what it does.

## From 50 steps to 4

Every step is a full run of the model, so fewer steps save time. Two ideas help:

- **Flow matching:** the model learns a straight way from noise to picture, so you can take larger steps. Stable Diffusion 3 and FLUX do this.
- **Distillation:** a second model learns to reach in a few steps what the first one reaches in many. FLUX.2 takes up to 50 steps, and its small distilled version takes 4.

## It doesn't work on pixels

A picture of 512 by 512 pixels is 786,432 numbers. So a second network, an **autoencoder**, learns to pack pictures into far fewer numbers, and to unpack them again.

| | Numbers |
|---|---|
| Pixels, 512 × 512 × 3 | 786,432 |
| Packed, 64 × 64 × 4 | 16,384 |

This packed form is called a **latent**. All the steps happen there, and only the last result is unpacked into pixels. That's fast, but small things suffer. A face in the background gets only a handful of numbers, and the rest is made up while unpacking. So let faces and print fill more of the picture, or enlarge that part and have it redone.

## Another way: piece by piece

Not every model begins with noise. OpenAI called the picture maker in GPT‑4o **autoregressive**: it makes a picture like a text, piece by piece, and each piece depends on those before. It's part of the language model, so it knows your chat.

```quiz
title: What's behind the noise?

# guess
A model works on a latent of 64 × 64 × 4 numbers, in place of 512 × 512 × 3. How many times fewer numbers is that?
scale: 1 to 1000 log
unit: times
answer: 48
within: 1.3
= 786,432 divided by 16,384 is 48.

# pick
The pose in your picture is just right, but the eyes look odd. The app lets you set a seed. What do you try first?
- Another seed, and the same words | New noise gives you a new pose, too.
- The same seed, with twice as many words | So many changes will most likely move the pose as well.
* The same seed, and one word about the eyes | The noise stays the same, so most of the picture has a good chance to stay.

# pick
What does a diffusion model see in its very first guess?
* A blur of everything that fits the words | With only noise to go by, the average is the best guess.
- A sharp picture from its training | It doesn't keep a collection of pictures to choose from.
- An empty, gray area | The guess already has colors, such as a light sky.

# line
Which line makes sure that you get the same picture tomorrow?
> let image = noise(seed);
| const guess = model(image, prompt);
| image = mix(image, guess, 1 / n);
= All the chance is in the noise. The steps after that are plain arithmetic.
```
