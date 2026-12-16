import { putReviewBody, type PutReviewBody } from '@playpeak/shared';

/** The shared schema's verdict on what the shopper typed, with the first message for each field. */
export function checkReview(input: { rating: number; title: string; body: string }): {
  data: PutReviewBody | null;
  errors: Record<string, string>;
} {
  // No stars picked is "Choose a rating", not a rating of 0.
  const parsed = putReviewBody.safeParse({ ...input, rating: input.rating || undefined });
  if (parsed.success) return { data: parsed.data, errors: {} };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return { data: null, errors };
}
