import { loadRootEnvFile, loadSettings, SettingsError } from './config/load-settings';
import { compose } from './composition';

const SHUTDOWN_GRACE_MS = 10_000;

async function main(): Promise<void> {
  loadRootEnvFile();
  const settings = loadSettings();
  const { app, database, logger } = await compose(settings);
  const server = app.listen(settings.PORT, () =>
    logger.info('API listening', { port: settings.PORT }),
  );

  // Stop taking requests, let running ones finish, then close the database (Build plan 2.3).
  const shutdown = (signal: string) => {
    logger.info('Shutting down', { signal });
    const force = setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS);
    force.unref();
    server.close(() => {
      database.close().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error: unknown) => {
  const message =
    error instanceof SettingsError
      ? error.message
      : `The API could not start: ${error instanceof Error ? error.message : String(error)}`;
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
