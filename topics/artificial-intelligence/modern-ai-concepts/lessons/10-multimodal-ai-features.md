# 📍 Lesson 10 of 15 — Multimodal AI Features

## Definition & Framing

A **multimodal** AI feature accepts or produces more than text. The common cases are images, screenshots, audio, and documents that contain both pictures and words. The language model still works with tokens and vectors. A separate encoder turns the non-text input into a form the model can condition on.

“Multimodal” describes the inputs and outputs. It does not mean the product has human senses. A photo becomes patches, an audio clip becomes a sequence of acoustic frames or a transcript, and a PDF often becomes extracted text plus page images.

## Deep Explanation

### Images become patches

A vision encoder splits an image into patches and turns each patch into a vector. Those vectors are projected into the same kind of space the language model uses for text tokens. The model can then attend from a question such as “What error is on this screen?” to the image patches that matter.

The image still consumes context budget. A large screenshot can use many image tokens, leaving less room for instructions and the answer.

![A typical convolutional network: an input image passes through convolutions, feature maps, subsampling, and a fully connected output (Wikimedia Commons)](assets/wikimedia/typical-cnn.png)

> **How to read this diagram:** The robot image is the input. **Convolutions** scan local neighborhoods and produce **feature maps**. **Subsampling** shrinks those maps. Later layers combine the features into an output. Modern vision encoders are not all classic CNNs, but they still turn pixels into features before a language model reasons over them.

### Audio and documents

Speech features often go through a speech model that produces text, and the chat model then reads the transcript. That design is easier to log and cite. Some products also pass audio features directly. Either way, the product should show the user what it heard when the transcript affects an important action.

Documents are a mix. A clean text PDF can be extracted and chunked for RAG. A scanned page needs OCR or a page image. Tables, stamps, and handwriting are common failure points, so a multimodal answer about a contract should point at the page it used.

```diagram-compare
CARD: Text-only chat | Prompt tokens only | Cheapest context use | Weak on screenshots and scans
CARD: Image + question | Image patches plus text | Uses more context | Good for UI bugs and photos
GOOD: Document feature | Extracted text, OCR, and page cites | Needs permission checks | Answers should name the page
caption: Choose the input path that matches the source. Do not pretend every file is plain text.
```

### Generation the other way

Some features generate images or audio from text. The same product rules apply: the prompt steers the output, the result can be wrong or unsafe, and the application still decides whether to show, store, or discard it.

## Interactive Sandbox Lab

```sandbox
type: ai-multimodal
title: Live Lab — Image Patches as Model Input
prompt: Toggle cells on the 4×4 grid to stand in for image patches, then ask the lab to describe the image. Empty patches give the encoder little to work with.
```

## Real-World Code Snippet

```js
async function answerAboutScreenshot(question, imageBytes) {
  const patches = await visionEncoder.encode(imageBytes); // image -> vectors
  return chatModel.complete({
    question,
    imageTokens: patches,
    instruction: 'Describe only what is visible. If the screenshot is unreadable, say so.',
  });
}
```

The encoder and the chat model are separate stages. If encoding fails, the chat model should not be asked to invent the missing screen.

## Gotchas / Common Misconceptions

- **“The model saw the image, so it read every word correctly.”** Small text, glare, and cropped screenshots cause confident misreads.
- **“Uploading a file is the same as granting the model the whole drive.”** The product should send only the file the user chose, and only to the services the feature needs.
- **“A transcript is a perfect copy of the audio.”** Names, numbers, and overlapping speech are frequent transcript errors.

## Active Recall Check

1. How does an image become something a language model can condition on?
2. Why might a scanned PDF need OCR or page images before a RAG pipeline can use it?

## Model Answer

1. A **vision encoder** splits the image into patches and turns each patch into a vector in the same kind of space as text tokens. The model can then attend to those patches as it does to words. They also use up part of the context window.
2. A scanned page is a picture, so it contains no text to extract. Chunking and embedding would find nothing to index. **OCR** turns the picture into text, or the page images can go to a model that accepts images.
