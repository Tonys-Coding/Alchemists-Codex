/** The rooms of the Modern AI course, by the name each lesson uses for its lab. */
import { attentionLab } from './lab-attention.mjs?v=2';
import { costLab } from './lab-cost.mjs?v=2';
import { featureLab } from './lab-feature.mjs?v=2';
import { injectionLab } from './lab-injection.mjs?v=2';
import { notesLab } from './lab-notes.mjs?v=2';
import { pictureLab } from './lab-picture.mjs?v=2';
import { proofLab } from './lab-proof.mjs?v=2';
import { samplingLab } from './lab-sampling.mjs?v=2';
import { tokensLab } from './lab-tokens.mjs?v=2';
import { toolsLab } from './lab-tools.mjs?v=2';
import { trainingLab } from './lab-training.mjs?v=2';
import { tuningLab } from './lab-tuning.mjs?v=2';
import { wordsLab } from './lab-words.mjs?v=2';

export const AI_LABS = {
  'ai-next-token': trainingLab,
  'ai-tokenizer': tokensLab,
  'ai-attention': attentionLab,
  'ai-sampling': samplingLab,
  'ai-embeddings': wordsLab,
  'ai-rag': notesLab,
  'ai-tool-call': toolsLab,
  'ai-multimodal': pictureLab,
  'ai-adaptation': tuningLab,
  'ai-eval': proofLab,
  'ai-injection': injectionLab,
  'ai-routing': costLab,
  'ai-feature-pipeline': featureLab,
};
