import type { ApiSettings } from '../../config/settings';
import { createFakeSummarizer } from './providers/fake/fake.summarizer';
import { createGeminiSummarizers } from './providers/gemini/gemini.summarizer';
import { withFallback, type FallbackOptions } from './summarizer.fallback';
import type { ReviewSummarizer } from './summarizer.port';

type ProviderName = ApiSettings['AI_PROVIDERS'][number];

/**
 * The one place that knows which services exist. A new service is a new folder under `providers/` and one line
 * here, plus its name in the `AI_PROVIDERS` setting. Each entry gives its writers, or none when it is not set
 * up (for example Gemini without a key).
 */
const REGISTRY: Record<ProviderName, (settings: ApiSettings) => ReviewSummarizer[]> = {
  gemini: (settings) =>
    settings.GEMINI_API_KEY
      ? createGeminiSummarizers({
          apiKey: settings.GEMINI_API_KEY,
          models: [settings.GEMINI_MODEL, settings.GEMINI_FALLBACK_MODEL].filter(
            (model): model is string => Boolean(model),
          ),
        })
      : [],
  fake: (settings) => {
    if (settings.NODE_ENV === 'production') {
      throw new Error('AI_PROVIDERS may not include fake in production (docs/SETUP.md).');
    }
    return [createFakeSummarizer()];
  },
};

/**
 * The summary writers named in `AI_PROVIDERS`, in order, so that if one cannot answer the next does. With none set
 * up there is no writer: the shop works the same and shows no summary.
 */
export function chooseSummarizer(
  settings: ApiSettings,
  options: FallbackOptions = {},
): ReviewSummarizer | null {
  const writers = settings.AI_PROVIDERS.flatMap((name) => REGISTRY[name](settings));
  return writers.length ? withFallback(writers, options) : null;
}
