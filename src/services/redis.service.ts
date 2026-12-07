import { createClient } from 'redis';
import { getRedisUrl } from '../config/env';
import { HotelOffer } from '../types/hotel';

// hotels:{city} stores the full list as JSON.
// hotels:{city}:prices is a sorted set: score = price, member = hotel name.
let client: ReturnType<typeof createClient> | null = null;

function hotelsKey(city: string): string {
  return `hotels:${city}`;
}

function pricesKey(city: string): string {
  return `hotels:${city}:prices`;
}

function getRedisClient(): ReturnType<typeof createClient> {
  if (!client || !client.isOpen) {
    throw new Error('Redis is not connected');
  }

  return client;
}

export async function connectRedis(): Promise<void> {
  const redis = createClient({ url: getRedisUrl() });

  redis.on('error', (error) => {
    console.error('Redis error', error);
  });

  await redis.connect();
  await redis.ping();
  client = redis;
}

export async function checkRedis(): Promise<boolean> {
  if (!client?.isOpen) {
    return false;
  }

  try {
    const reply = await client.ping();
    return reply === 'PONG';
  } catch (error) {
    console.error('Redis health check failed', error);
    return false;
  }
}

export async function closeRedis(): Promise<void> {
  if (!client?.isOpen) {
    client = null;
    return;
  }

  await client.quit();
  client = null;
}

export async function saveHotels(city: string, hotels: HotelOffer[]): Promise<void> {
  const redis = getRedisClient();
  const dataKey = hotelsKey(city);
  const scoreKey = pricesKey(city);

  // Replace the previous list so removed hotels do not stay in the sorted set.
  const transaction = redis.multi();
  transaction.del(dataKey);
  transaction.del(scoreKey);
  transaction.set(dataKey, JSON.stringify(hotels));

  for (const hotel of hotels) {
    transaction.zAdd(scoreKey, { score: hotel.price, value: hotel.name });
  }

  await transaction.exec();
}

export async function getHotelsByPrice(
  city: string,
  minPrice: number,
  maxPrice: number
): Promise<HotelOffer[] | null> {
  const redis = getRedisClient();
  const dataKey = hotelsKey(city);
  const scoreKey = pricesKey(city);

  const exists = await redis.exists(dataKey);
  if (!exists) {
    return null;
  }

  const names = await redis.zRangeByScore(scoreKey, minPrice, maxPrice);
  const raw = await redis.get(dataKey);
  const hotels = parseStoredHotels(raw);
  const hotelsByName = new Map(hotels.map((hotel) => [hotel.name, hotel]));
  const selected: HotelOffer[] = [];

  for (const name of names) {
    const hotel = hotelsByName.get(name);
    if (hotel) {
      selected.push(hotel);
    }
  }

  return selected;
}

function parseStoredHotels(raw: string | null): HotelOffer[] {
  if (!raw) {
    return [];
  }

  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed as HotelOffer[];
}
