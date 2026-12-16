import { describe, expect, it } from 'vitest';
import { errorReporterContract } from '../../error-reporter.contract';
import { createSentryReporter } from './sentry.reporter';

/** A transport that keeps each envelope instead of sending it. */
function capture() {
  const sent: string[] = [];
  const transport = () => ({
    send: async (envelope: unknown) => {
      sent.push(JSON.stringify(envelope));
      return {};
    },
    flush: async () => true,
  });
  return { sent, transport };
}

const DSN = 'https://publickey@o0.ingest.sentry.io/0';

errorReporterContract('sentry', () =>
  createSentryReporter({ dsn: DSN, environment: 'test', transport: capture().transport }),
);

describe('Sentry reporter', () => {
  it('sends the error with the request id and nothing about the request or the person', async () => {
    const { sent, transport } = capture();
    const reporter = createSentryReporter({ dsn: DSN, environment: 'test', transport });
    reporter.report(new Error('boom at checkout'), { requestId: 'req-12345' });
    await reporter.flush();
    const all = sent.join('\n');
    expect(all).toContain('boom at checkout');
    expect(all).toContain('req-12345');
    for (const leak of ['"cookie"', '"authorization"', '"user"', '"request"', 'ip_address']) {
      expect(all).not.toContain(leak);
    }
  });

  it('turns text and odd values into errors instead of dropping them', async () => {
    const { sent, transport } = capture();
    const reporter = createSentryReporter({ dsn: DSN, environment: 'test', transport });
    reporter.report('just text');
    await reporter.flush();
    expect(sent.join('\n')).toContain('just text');
  });
});
