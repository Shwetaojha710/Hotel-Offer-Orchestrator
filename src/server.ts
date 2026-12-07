import 'dotenv/config';
import { createApp } from './app';
import { getPort } from './config/env';
import { HOTEL_TASK_QUEUE, closeTemporal, connectTemporal } from './config/temporal';
import { closeRedis, connectRedis } from './services/redis.service';
import { createHotelWorker } from './workers/hotel.worker';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function connectWithRetry(name: string, connect: () => Promise<void>): Promise<void> {
  const maxAttempts = 20;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await connect();
      console.log(`${name} connected`);
      return;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      console.log(`${name} is not ready (${attempt}/${maxAttempts}): ${reason}`);

      if (attempt === maxAttempts) {
        throw new Error(`Could not connect to ${name}`);
      }

      await sleep(2000);
    }
  }
}

async function startWorkerWithRetry() {
  const maxAttempts = 20;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const worker = await createHotelWorker();
      void worker.run().catch((error) => {
        console.error('Temporal worker stopped', error);
      });
      console.log(`Temporal worker started on task queue ${HOTEL_TASK_QUEUE}`);
      return worker;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      console.log(`Temporal worker is not ready (${attempt}/${maxAttempts}): ${reason}`);

      if (attempt === maxAttempts) {
        throw new Error('Could not start the Temporal worker');
      }

      await sleep(2000);
    }
  }

  throw new Error('Could not start the Temporal worker');
}

async function main(): Promise<void> {
  await connectWithRetry('Redis', connectRedis);
  await connectWithRetry('Temporal', connectTemporal);

  const worker = await startWorkerWithRetry();

  const app = createApp();
  const port = getPort();
  const server = app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });

  server.on('error', (error) => {
    console.error('Server failed to start', error);
    process.exit(1);
  });

  const shutdown = async (): Promise<void> => {
    console.log('Shutting down');
    server.close();
    await worker.shutdown();
    await closeTemporal();
    await closeRedis();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
