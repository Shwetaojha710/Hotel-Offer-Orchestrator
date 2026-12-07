import { Client, Connection } from '@temporalio/client';
import { getTemporalAddress } from './env';

export const HOTEL_TASK_QUEUE = 'hotel-task-queue';

let client: Client | null = null;

export async function connectTemporal(): Promise<void> {
  const connection = await Connection.connect({
    address: getTemporalAddress(),
  });

  client = new Client({ connection });
}

export function getTemporalClient(): Client {
  if (!client) {
    throw new Error('Temporal is not connected');
  }

  return client;
}

export async function checkTemporal(): Promise<boolean> {
  if (!client) {
    return false;
  }

  try {
    await client.connection.workflowService.getSystemInfo({});
    return true;
  } catch (error) {
    console.error('Temporal health check failed', error);
    return false;
  }
}

export async function closeTemporal(): Promise<void> {
  if (!client) {
    return;
  }

  await client.connection.close();
  client = null;
}
