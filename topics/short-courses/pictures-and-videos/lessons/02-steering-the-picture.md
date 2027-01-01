# 📍 Lesson 2 of 3 — Steering the Picture

Noise alone gives you *some* picture. To get yours, something has to push every guess in the right direction: words, a mask, or another picture.

## How words get in

A **text encoder** turns your words into lists of numbers that carry their meaning. In FLUX.2, a whole language model does that job. Then the picture model cuts the noisy picture into patches. Each patch looks at all the words, and at all the other patches. This is **attention**, the same as in ChatGPT.

So the sky knows that it already has a moon. If patches saw only their neighbors, every corner would look fine, and the whole would have two moons and half a cat.

The model knows what words look like from the **captions** of its training pictures. What captions rarely mention, such as exact numbers, is harder to ask for.

## How much the words count

```chalk
pictures-guidance
```

Captions are often sloppy, so words alone push too weakly. That's why the model guesses twice, once without them, and exaggerates the difference:

```js
const plain = model(image, '');
const asked = model(image, prompt);
const guess =
  plain + scale * (asked - plain);
```

This is called **guidance**. In the Python library Diffusers, it's `guidance_scale`, often between 2 and 8. Too little, and your words are ignored. Too much, and the pictures all look alike, with harsh colors.

## Starting from your own picture

You don't have to start with pure noise. Put some noise over a photo, and let the model clean that up:

| You want | What it's called | What gets noise |
|---|---|---|
| The same scene, as a watercolor | Image-to-image | All of it, but not fully |
| Another thing in one place | **Inpainting** | Only the part under your mask |
| The same person, elsewhere | Reference pictures | Everything, and your photos are looked at |

For image-to-image, `strength` says how much noise. With 0.8 and 50 steps, it runs the last 40. With 1, nothing of your photo is left.

Inpainting sees what's around the mask, so light and shadows fit. Photoshop's Generative Fill works this way. Draw the mask a little too large: if an old edge sticks out, the model fits something onto it.

ChatGPT takes a mask only as a hint, so compare the rest with your original. Gemini can look at up to 14 reference pictures at once.

For a look of your own, there's **LoRA**: a small file that's trained with a few dozen pictures, and added to a big model.

## Before anything is drawn

In many apps, a language model reads your words first. Gemini plans the picture, and may try a draft or two. Other models get your words as they are, so it matters how you write:

- Name what should be there. "An empty street" works better than "no cars", since "cars" pulls toward cars.
- Say where the light comes from, and how close the camera is, or you get the average.
- Put text that should appear in quotation marks.

```quiz
title: Who steers?

# pick
You ask the same model for "a red door" four times, and get four nearly identical pictures with glaring colors. What do you change?
- More steps | The pictures would be a little cleaner, and just as alike.
* Lower the guidance | The words count less, so each noise can lead somewhere else.
- A longer prompt with more colors | Then the words would push even harder.

# pick
In a photo, you mask a dog and ask for a chair. The result is a chair with a tail. What happened?
* The tail stuck out of the mask | It wasn't under noise, so the model had to fit something onto it.
- The guidance was too low | Then you would see a dog, or nothing special.
- The seed was still the old one | The seed only decides which chair you get.

# guess
With 50 steps and a `strength` of 0.3, how many steps does image-to-image run?
scale: 0 to 50
unit: steps
answer: 15
within: 2
= 0.3 times 50. It starts with little noise, so most of your photo stays.

# pick
Why does each patch look at all the others, and not only at the ones beside it?
- So that fewer steps are needed | Looking at everything costs more time, and saves no steps.
- So that words aren't needed | Words and patches are looked at together.
* So that the whole picture fits together | Otherwise one side wouldn't know that the other has a moon already.
```
