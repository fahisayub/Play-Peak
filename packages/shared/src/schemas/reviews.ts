import { z } from 'zod';
import { TEXT_LIMITS } from '../limits';
import { optionalText } from './common';

export const putReviewBody = z.object({
  rating: z
    .number({ error: 'Choose a rating from 1 to 5.' })
    .int('Choose a rating from 1 to 5.')
    .min(1, 'Choose a rating from 1 to 5.')
    .max(5, 'Choose a rating from 1 to 5.'),
  title: optionalText(TEXT_LIMITS.reviewTitle, 'The title'),
  body: optionalText(TEXT_LIMITS.reviewBody, 'Your review'),
});

export type PutReviewBody = z.infer<typeof putReviewBody>;

/** The team hides a summary, or shows it again (spec 005, SUM-11). */
export const setSummaryHiddenBody = z.object({ hidden: z.boolean() });

export type SetSummaryHiddenBody = z.infer<typeof setSummaryHiddenBody>;
