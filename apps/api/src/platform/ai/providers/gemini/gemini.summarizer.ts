import { SummarizerError, type ReviewSummarizer } from '../../summarizer.port';
import { answerSchema, buildInput, systemInstruction } from './gemini.prompt';
import { draftFromInteraction } from './gemini.response';

const URL_OF_API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const TIMEOUT_MS = 15_000;
const TEMPERATURE = 0.2;
const MAX_OUTPUT_TOKENS = 800;
const TOO_MANY = 429;
const SERVER_ERRORS_FROM = 500;

export interface GeminiOptions {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** The status says what to do: wait (`quota`), have a person look (`rejected`) or try again later (`down`). */
function failureOf(status: number): SummarizerError {
  if (status === TOO_MANY) return new SummarizerError('quota', 'Google said the quota is used up.');
  if (status >= SERVER_ERRORS_FROM) return new SummarizerError('down', `Google said ${status}.`);
  return new SummarizerError('rejected', `Google refused the request with ${status}.`);
}

/**
 * Writes the summary with Google's Gemini, through its Interactions API and plain `fetch` (no package).
 * The key travels only in the `x-goog-api-key` header. Nothing is stored at Google (`store: false`).
 * The request and answer shapes follow Google's documents of 2026-12-17 and have not yet been tried with a
 * real key (spec 005, "Live check").
 */
export function createGeminiSummarizer(options: GeminiOptions): ReviewSummarizer {
  const { apiKey, model, fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = options;
  return {
    async summarize(input) {
      let response: Response;
      try {
        response = await fetchImpl(URL_OF_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            model,
            input: buildInput(input),
            system_instruction: systemInstruction(),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: answerSchema(),
            },
            generation_config: { temperature: TEMPERATURE, max_output_tokens: MAX_OUTPUT_TOKENS },
            store: false,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        // The reason is left out on purpose: a network error can quote the request.
        throw new SummarizerError('down', 'Google did not answer.');
      }
      if (!response.ok) throw failureOf(response.status);
      const body: unknown = await response.json().catch(() => {
        throw new SummarizerError('shape', 'Google sent something that is not JSON.');
      });
      return { draft: draftFromInteraction(body), model };
    },
  };
}

/** One writer per model name, in order: the main model first, then any second model (`GEMINI_FALLBACK_MODEL`). */
export const createGeminiSummarizers = (options: {
  apiKey: string;
  models: string[];
}): ReviewSummarizer[] =>
  options.models.map((model) => createGeminiSummarizer({ apiKey: options.apiKey, model }));
