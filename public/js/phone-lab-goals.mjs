/**
 * Goals for the 15 AI labs, which were written before labs had a goals list of their own.
 * Phones show one goal at a time, so each of these labs needs some.
 *
 * A goal is reached when `when(body)` is true, or when something matching `on` is pressed or edited.
 */

/** Whether the element at `selector` says something that matches `pattern`. */
const says = (selector, pattern = /\S/) => (body) => pattern.test(body.querySelector(selector)?.textContent || '');
const output = (pattern) => says('[data-out]', pattern);
const valueOf = (body, selector) => Number(body.querySelector(selector).value);

export const OLDER_LAB_GOALS = {
  'ai-next-token': [
    { text: 'Show the model a few examples.', when: output(/Counts →/) },
    { text: 'Ask it to predict the next word.', when: output(/Most likely next word/) },
  ],
  'ai-tokenizer': [
    { text: 'Split the prompt into tokens.', when: output(/Kept \d/) },
    { text: 'Lower the budget until part of the prompt no longer fits.', when: output(/fall outside the window/) },
  ],
  'ai-attention': [
    { text: 'Pick the word “it”. See which word it points back to.', on: '[data-word="6"]' },
    { text: 'Pick another word, and compare.', on: '[data-word]:not([data-word="6"])' },
  ],
  'ai-sampling': [
    { text: 'Sample the next word.', when: output(/Sampled/) },
    { text: 'Raise the temperature above 1, and sample again.', when: (body) => output(/Sampled/)(body) && valueOf(body, '#ai-temp') > 1 },
    { text: 'Lower it to 0.3 or less, and sample again.', when: (body) => output(/Sampled/)(body) && valueOf(body, '#ai-temp') <= 0.3 },
  ],
  'ai-prompt-roles': [
    { text: 'Build the prompt as it is.', when: output(/assistant:/) },
    { text: 'Change the system instruction, and build it again.', when: output(/^system: (?!Answer in one short sentence\.\n)[\s\S]*assistant:/) },
  ],
  'ai-embeddings': [
    { text: 'Rank the words by how close they are in meaning.', when: output(/cosine/) },
    { text: 'Try “invoice” or “engine”, and see the order change.', when: output(/^(?!kitten|cat|dog)\w+\s+cosine/) },
  ],
  'ai-rag': [
    { text: 'Find the note that answers the question.', when: output(/Grounded answer: (?!None)/) },
    { text: 'Ask something the notes don’t cover.', when: output(/Grounded answer: None/) },
  ],
  'ai-tool-call': [
    { text: 'Ask for the order status. See what the model asks the app to do.', when: output(/Model request/) },
    { text: 'Run the tool, and let the model answer.', when: output(/App result/) },
  ],
  'ai-agent-loop': [{ text: 'Step through the loop until it is done.', when: output(/Done:/) }],
  'ai-multimodal': [
    { text: 'Ask what’s in the picture while it is still empty.', when: output(/No patches/) },
    { text: 'Fill in some cells, and ask again.', when: output(/patches are active/) },
  ],
  'ai-adaptation': [
    { text: 'See what a prompt alone does.', when: output(/^Prompt only:/) },
    { text: 'See what looking the policy up does (RAG).', when: output(/^RAG:/) },
    { text: 'See what fine-tuning does.', when: output(/^Fine-tune:/) },
  ],
  'ai-eval': [{ text: 'Score the three answers.', when: output(/Accuracy/) }],
  'ai-injection': [
    { text: 'Answer from the note with no protection.', when: output(/Guardrail off/) },
    { text: 'Treat the note as data, and answer again.', when: output(/Guardrail on/) },
  ],
  'ai-routing': [
    { text: 'Route a question people ask all the time.', when: output(/Cache hit/) },
    { text: 'Route a hard question.', when: output(/Cache miss/) },
  ],
  'ai-feature-pipeline': [{ text: 'Take one request through all six steps.', when: output(/6\. /) }],
};
