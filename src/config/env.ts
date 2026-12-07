function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

export function getPort(): number {
  const raw = process.env.PORT ?? '3000';
  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a whole number between 1 and 65535');
  }

  return port;
}

export function getRedisUrl(): string {
  return requiredEnv('REDIS_URL');
}

export function getTemporalAddress(): string {
  return requiredEnv('TEMPORAL_ADDRESS');
}

export function getSupplierBaseUrl(): string {
  return requiredEnv('SUPPLIER_BASE_URL').replace(/\/$/, '');
}
