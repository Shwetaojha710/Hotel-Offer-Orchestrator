import { getSupplierBaseUrl } from '../config/env';
import { SupplierHotel } from '../types/hotel';

export async function fetchHotelsFromSupplierA(city: string): Promise<SupplierHotel[]> {
  return fetchSupplierHotels('Supplier A', '/supplierA/hotels', city);
}

export async function fetchHotelsFromSupplierB(city: string): Promise<SupplierHotel[]> {
  return fetchSupplierHotels('Supplier B', '/supplierB/hotels', city);
}

async function fetchSupplierHotels(
  supplierName: string,
  path: string,
  city: string
): Promise<SupplierHotel[]> {
  const url = `${getSupplierBaseUrl()}${path}?city=${encodeURIComponent(city)}`;
  console.log(`[${new Date().toISOString()}] Fetching hotels from ${supplierName} for ${city}`);

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'request failed';
    throw new Error(`${supplierName} is unavailable: ${reason}`);
  }

  if (!response.ok) {
    throw new Error(`${supplierName} request failed with status ${response.status}`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`${supplierName} returned an invalid response`);
  }

  const hotels = data.map((item) => {
    if (!isSupplierHotel(item)) {
      throw new Error(`${supplierName} returned an invalid hotel`);
    }
    return item;
  });

  console.log(
    `[${new Date().toISOString()}] ${supplierName} returned ${hotels.length} hotels for ${city}`
  );
  return hotels;
}

function isSupplierHotel(value: unknown): value is SupplierHotel {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const hotel = value as Partial<SupplierHotel>;
  return (
    typeof hotel.hotelId === 'string' &&
    typeof hotel.name === 'string' &&
    typeof hotel.price === 'number' &&
    typeof hotel.city === 'string' &&
    typeof hotel.commissionPct === 'number'
  );
}
