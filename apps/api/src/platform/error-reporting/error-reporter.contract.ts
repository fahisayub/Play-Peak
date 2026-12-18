import { describe, expect, it } from 'vitest';
import type { ErrorReporter } from './error-reporter.port';

/** Every ErrorReporter adapter must pass this suite (docs/RULES.md §5). */
export function errorReporterContract(name: string, create: () => ErrorReporter): void {
  describe(`ErrorReporter contract: ${name}`, () => {
    it('accepts an Error, a string and a plain object without throwing', () => {
      const reporter = create();
      expect(() => reporter.report(new Error('boom'), { requestId: 'abc12345' })).not.toThrow();
      expect(() => reporter.report('just text')).not.toThrow();
      expect(() => reporter.report({ odd: true }, {})).not.toThrow();
    });
  });
}
