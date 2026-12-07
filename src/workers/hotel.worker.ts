import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { NativeConnection, Worker } from '@temporalio/worker';
import * as activities from '../activities/hotel.activities';
import { getTemporalAddress } from '../config/env';
import { HOTEL_TASK_QUEUE } from '../config/temporal';

export async function createHotelWorker(): Promise<Worker> {
  const connection = await NativeConnection.connect({
    address: getTemporalAddress(),
  });

  return Worker.create({
    connection,
    namespace: 'default',
    taskQueue: HOTEL_TASK_QUEUE,
    workflowsPath: getWorkflowsPath(),
    activities,
  });
}

function getWorkflowsPath(): string {
  const jsPath = path.join(__dirname, '../workflows/hotel.workflow.js');
  const tsPath = path.join(__dirname, '../workflows/hotel.workflow.ts');

  if (fs.existsSync(jsPath)) {
    return jsPath;
  }

  if (fs.existsSync(tsPath)) {
    return tsPath;
  }

  throw new Error('Hotel workflow file was not found');
}

async function main(): Promise<void> {
  const worker = await createHotelWorker();
  console.log(`Temporal worker started on task queue ${HOTEL_TASK_QUEUE}`);
  await worker.run();
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Temporal worker failed to start', error);
    process.exit(1);
  });
}
