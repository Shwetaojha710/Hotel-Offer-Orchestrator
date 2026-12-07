import express, { Request, Response } from 'express';
import { getSupplierBaseUrl } from './config/env';
import { checkTemporal } from './config/temporal';
import { apiRouter } from './routes/hotel.routes';
import { supplierRouter } from './routes/supplier.routes';
import { checkRedis } from './services/redis.service';

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());
  app.get('/health', healthCheck);
  app.use('/api', apiRouter);
  app.use(supplierRouter);

  app.use((_req, res) => {
    res.status(404).json({ message: 'Route not found' });
  });

  return app;
}

async function healthCheck(_req: Request, res: Response): Promise<void> {
  try {
    const [redis, temporal, supplierA, supplierB] = await Promise.all([
      checkRedis(),
      checkTemporal(),
      checkSupplier('/supplierA/hotels'),
      checkSupplier('/supplierB/hotels'),
    ]);

    res.json({
      server: 'healthy',
      redis: redis ? 'healthy' : 'unavailable',
      temporal: temporal ? 'healthy' : 'unavailable',
      supplierA: supplierA ? 'healthy' : 'unavailable',
      supplierB: supplierB ? 'healthy' : 'unavailable',
    });
  } catch (error) {
    console.error('Health check failed', error);
    res.status(500).json({ message: 'Health check failed' });
  }
}

async function checkSupplier(path: string): Promise<boolean> {
  try {
    const response = await fetch(`${getSupplierBaseUrl()}${path}?city=delhi`, {
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      return false;
    }

    const body: unknown = await response.json();
    return Array.isArray(body);
  } catch (error) {
    console.error(`Supplier health check failed for ${path}`, error);
    return false;
  }
}
