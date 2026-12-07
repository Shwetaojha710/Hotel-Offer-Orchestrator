import { randomUUID } from 'crypto';
import { Router, Request, Response } from 'express';
import { HOTEL_TASK_QUEUE, getTemporalClient } from '../config/temporal';
import { getHotelsByPrice, saveHotels } from '../services/redis.service';
import { hotelOfferWorkflow } from '../workflows/hotel.workflow';

export const apiRouter = Router();

apiRouter.get('/hotels', async (req: Request, res: Response) => {
  try {
    const city = parseCity(req.query.city);
    if ('error' in city) {
      res.status(400).json({ message: city.error });
      return;
    }

    const hasMinPrice = req.query.minPrice !== undefined;
    const hasMaxPrice = req.query.maxPrice !== undefined;

    if (hasMinPrice || hasMaxPrice) {
      const prices = parsePriceRange(req.query.minPrice, req.query.maxPrice);
      if ('error' in prices) {
        res.status(400).json({ message: prices.error });
        return;
      }

      console.log(
        `Reading cached hotels for ${city.value} between ${prices.minPrice} and ${prices.maxPrice}`
      );
      const cached = await getHotelsByPrice(city.value, prices.minPrice, prices.maxPrice);
      if (cached === null) {
        res.status(404).json({
          message: `No hotel data found for ${city.value}. Please call /api/hotels?city=${encodeURIComponent(city.value)} without price filters first.`,
        });
        return;
      }

      res.json(cached);
      return;
    }

    const workflowId = `hotel-offer-${city.value.replace(/\s+/g, '-')}-${randomUUID()}`;
    console.log(`Starting workflow ${workflowId} for ${city.value}`);

    const hotels = await getTemporalClient().workflow.execute(hotelOfferWorkflow, {
      taskQueue: HOTEL_TASK_QUEUE,
      workflowId,
      args: [city.value],
    });

    await saveHotels(city.value, hotels);
    console.log(`Saved ${hotels.length} hotels to Redis key hotels:${city.value}`);
    res.json(hotels);
  } catch (error) {
    console.error('Hotel request failed', error);
    sendWorkflowError(res, error);
  }
});

function sendWorkflowError(res: Response, error: unknown): void {
  if (errorText(error).includes('Supplier')) {
    res.status(502).json({
      message: 'Failed to fetch hotels from a supplier. Please try again later.',
    });
    return;
  }

  res.status(503).json({
    message: 'Unable to fetch hotel offers right now. Please try again later.',
  });
}

function errorText(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;

  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    parts.push(current.message);
    current = 'cause' in current ? current.cause : undefined;
  }

  return parts.join(' ');
}

function parseCity(value: unknown): { value: string } | { error: string } {
  if (Array.isArray(value)) {
    return { error: 'Query parameter city must be a single value' };
  }

  if (typeof value !== 'string') {
    return { error: 'Query parameter city is required' };
  }

  const city = value.trim().toLowerCase();
  if (!city) {
    return { error: 'Query parameter city is required' };
  }

  if (city.length > 50 || !/^[a-z\s-]+$/.test(city)) {
    return { error: 'Query parameter city must contain only letters, spaces, or hyphens' };
  }

  return { value: city };
}

function parsePriceRange(
  minValue: unknown,
  maxValue: unknown
): { minPrice: number; maxPrice: number } | { error: string } {
  if (Array.isArray(minValue) || Array.isArray(maxValue)) {
    return { error: 'minPrice and maxPrice must each be a single value' };
  }

  if (typeof minValue !== 'string' || typeof maxValue !== 'string') {
    return { error: 'Both minPrice and maxPrice are required for price filtering' };
  }

  const minPrice = parsePrice(minValue, 'minPrice');
  if ('error' in minPrice) {
    return minPrice;
  }

  const maxPrice = parsePrice(maxValue, 'maxPrice');
  if ('error' in maxPrice) {
    return maxPrice;
  }

  if (minPrice.value > maxPrice.value) {
    return { error: 'minPrice cannot be greater than maxPrice' };
  }

  return { minPrice: minPrice.value, maxPrice: maxPrice.value };
}

function parsePrice(value: string, label: string): { value: number } | { error: string } {
  if (value.trim() === '') {
    return { error: `${label} must be a number greater than or equal to 0` };
  }

  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) {
    return { error: `${label} must be a number greater than or equal to 0` };
  }

  return { value: price };
}
