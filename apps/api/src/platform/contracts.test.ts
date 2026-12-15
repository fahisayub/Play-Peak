import { Writable } from 'node:stream';
import { errorReporterContract } from './error-reporting/error-reporter.contract';
import { createMemoryReporter } from './error-reporting/providers/memory/memory.reporter';
import { loggerContract } from './logging/logger.contract';
import { createMemoryLogger } from './logging/providers/memory/memory.logger';
import { createPinoLogger } from './logging/providers/pino/pino.logger';

const sink = () => new Writable({ write: (_chunk, _enc, done) => done() });

loggerContract('pino', () => createPinoLogger({ level: 'debug', destination: sink() }));
loggerContract('memory', () => createMemoryLogger());
errorReporterContract('memory', () => createMemoryReporter());
