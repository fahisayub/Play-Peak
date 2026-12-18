import { describe, expect, it } from 'vitest';
import type { Logger } from './logger.port';

/** Every Logger adapter must pass this suite (docs/RULES.md §5). */
export function loggerContract(name: string, create: () => Logger): void {
  describe(`Logger contract: ${name}`, () => {
    it('has all four levels and child loggers, and never throws', () => {
      const logger = create();
      expect(() => {
        logger.debug('d');
        logger.info('i', { a: 1 });
        logger.warn('w');
        logger.error('e', { err: new Error('x') });
        logger.child({ requestId: 'r' }).info('from a child');
      }).not.toThrow();
    });
  });
}
