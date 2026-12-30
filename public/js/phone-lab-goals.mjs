/**
 * Goals for the 25 labs that were written before labs had a goals list of their own.
 * Phones show one goal at a time, so each of these labs needs some.
 *
 * A goal is reached when `when(body)` is true, or when something matching `on` is pressed or edited.
 */

/** Whether the element at `selector` says something that matches `pattern`. */
const says = (selector, pattern = /\S/) => (body) => pattern.test(body.querySelector(selector)?.textContent || '');
const output = (pattern) => says('[data-out]', pattern);
const valueOf = (body, selector) => Number(body.querySelector(selector).value);

export const OLDER_LAB_GOALS = {
  'crypto-three-pillars': [
    { text: 'Read the Base64 text without a key.', when: says('[data-sb1-b64-res]') },
    { text: 'Try to turn the hash back into the message.', when: says('[data-sb1-sha-res]') },
    { text: 'Try to decrypt with the wrong key.', when: says('[data-sb1-aes-res]', /Rejected/) },
    { text: 'Decrypt with the right key.', when: says('[data-sb1-aes-res]', /Decrypted with/) },
  ],
  'crypto-classical-breaker': [
    { text: 'Slide the shift key and watch the letter counts move with it.', on: '#sb2-shift, [data-sb2-rand]' },
    { text: 'Crack the message without knowing the key.', when: says('[data-sb2-crack-res]', /Cracked/) },
  ],
  'crypto-aes-avalanche': [
    { text: 'Compare two messages that differ by one character.', on: '[data-sb3-run]' },
    { text: 'Flip one bit of the key, and see how much of the result changes.', on: '[data-sb3-flipkey]' },
  ],
  'crypto-ecb-vs-gcm': [
    { text: 'Decrypt the message as it arrived.', when: says('[data-sb4-res]', /AUTH TAG VALID/) },
    { text: 'Flip one bit of it, and try to decrypt it again.', when: says('[data-sb4-res]', /TAMPER DETECTED/) },
    { text: 'Open the pattern grid and draw a shape. See which method leaks it.', on: '[data-px-idx]' },
  ],
  'crypto-hash-salt-hmac': [
    { text: 'Hash one password for two people, with and without salt.', when: says('[data-sb5-pw-out]') },
    { text: 'Verify the signed payload as it is.', when: says('[data-sb5-mac-res]', /HMAC VALID/) },
    { text: 'Change the amount in the payload, and verify it again.', when: says('[data-sb5-mac-res]', /MISMATCH/) },
  ],
  'crypto-diffie-hellman': [
    { text: 'Change a secret number. Check that Alice and Bob still reach the same result.', on: '#sb6-a, #sb6-b, [data-sb6-rand]' },
    { text: 'Change the public prime or generator, and check again.', on: '#sb6-p, #sb6-g' },
  ],
  'crypto-ecdsa-signature': [
    { text: 'Verify the signed document.', when: says('[data-sb7-res]', /SIGNATURE VALID/) },
    {
      text: 'Tamper with the document, and verify it again.',
      when: (body) => says('[data-sb7-res]', /INVALID/)(body) && says('[data-sb7-key-label]', /Alice/)(body),
    },
    {
      text: 'Verify with an impostor’s key instead of Alice’s.',
      when: (body) => says('[data-sb7-res]', /INVALID/)(body) && says('[data-sb7-key-label]', /Mallory/)(body),
    },
  ],
  'crypto-tls-handshake': [
    { text: 'Step through all five parts of the handshake.', when: (body) => body.querySelectorAll('.sb-step-item.is-done').length === 5 },
    { text: 'Switch on the forged certificate, and see where the handshake stops.', when: (body) => Boolean(body.querySelector('.sb-step-item.is-fail')) },
  ],
  'crypto-ratchet-pfs': [
    { text: 'Send two more messages.', when: (body) => body.querySelectorAll('.sb-ratchet-row').length > 2 },
    { text: 'Steal the current key. See which messages stay locked.', on: '[data-sb9-steal]' },
    { text: 'Heal the chat with a fresh key exchange.', on: '[data-sb9-heal]' },
  ],
  'crypto-envelope-kms': [
    { text: 'Encrypt a customer record.', on: '[data-sb10-enc]' },
    { text: 'Rotate the master key. See what didn’t have to change.', when: says('[data-sb10-env-out]', /Rotated KEK/) },
    { text: 'Compare two ways to check a secret token.', when: says('[data-sb10-time-out]') },
  ],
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
