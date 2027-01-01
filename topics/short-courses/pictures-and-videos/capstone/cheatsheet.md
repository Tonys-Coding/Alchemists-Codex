# Cheat Sheet

## From noise to a picture

1. Make noise from a seed.
2. Guess what's behind it.
3. Go a part of the way, and guess again.
4. Unpack the result into pixels.

Early steps settle the light and the large shapes. Late steps settle the details.

## What you can set

| Setting | What it does | If it's too high |
|---|---|---|
| Seed | Picks the noise | Any number is fine |
| Steps | How often it guesses | You only wait longer |
| Guidance | How much your words count | All alike, with harsh colors |
| Strength | How much noise goes over your photo | Nothing of it is left |

## In Python, with Diffusers

```python
import torch
from diffusers import Flux2Pipeline

pipe = Flux2Pipeline.from_pretrained(
    "black-forest-labs/FLUX.2-dev",
    torch_dtype=torch.bfloat16,
)
pipe.to("cuda")

image = pipe(
    "A cat on a roof at night",
    num_inference_steps=50,
    guidance_scale=2.5,
    generator=torch.Generator("cpu")
        .manual_seed(7),
).images[0]
image.save("cat.png")
```

It needs a large graphics card.

## When something's wrong

| You see | Try |
|---|---|
| A good picture, built the wrong way | Another seed |
| Your words are ignored | More guidance, or fewer words |
| A bad face in the background | Enlarge that part, and redo it |
| One wrong thing | A mask, a little too large |
| A person who changes | Reference pictures |
| A clip that goes the wrong way | A first and a last frame |

## Is it made by AI?

- Look for Content Credentials and SynthID.
- A mark that's found tells you something. No mark tells you nothing.
