import { summaryDraftSchema, type SummaryDraft } from '@playpeak/shared';
import { z } from 'zod';
import { SummarizerError } from '../../summarizer.port';

const interactionSchema = z.looseObject({
  status: z.string(),
  steps: z
    .array(
      z.looseObject({
        type: z.string(),
        content: z
          .array(z.looseObject({ type: z.string(), text: z.string().optional() }))
          .optional(),
      }),
    )
    .default([]),
});

/**
 * Turns Google's answer into our draft, or a `SummarizerError`. Google's own words are never put in the error:
 * they could quote the reviews.
 */
export function draftFromInteraction(body: unknown): SummaryDraft {
  const parsed = interactionSchema.safeParse(body);
  if (!parsed.success) throw new SummarizerError('shape', 'The answer was not an interaction.');
  if (parsed.data.status !== 'completed')
    throw new SummarizerError('refused', `The answer ended as "${parsed.data.status}".`);
  const text = parsed.data.steps
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => step.content ?? [])
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new SummarizerError('refused', 'The answer had no text.');
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new SummarizerError('shape', 'The answer text was not JSON.');
  }
  const draft = summaryDraftSchema.safeParse(json);
  if (!draft.success) throw new SummarizerError('shape', 'The answer was not the agreed shape.');
  return draft.data;
}
