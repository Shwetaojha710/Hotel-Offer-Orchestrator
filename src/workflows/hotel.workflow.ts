import { proxyActivities } from '@temporalio/workflow';
import type * as activities from '../activities/hotel.activities';
import type { HotelOffer, SupplierHotel } from '../types/hotel';

// Keep this file deterministic: no HTTP, Redis, or Express code here.
const { fetchHotelsFromSupplierA, fetchHotelsFromSupplierB } = proxyActivities<typeof activities>({
  startToCloseTimeout: '15 seconds',
  retry: {
    maximumAttempts: 3,
  },
});

export async function hotelOfferWorkflow(city: string): Promise<HotelOffer[]> {
  const [supplierAHotels, supplierBHotels] = await Promise.all([
    fetchHotelsFromSupplierA(city),
    fetchHotelsFromSupplierB(city),
  ]);

  return selectLowestPriceOffers(supplierAHotels, supplierBHotels);
}

function selectLowestPriceOffers(
  supplierAHotels: SupplierHotel[],
  supplierBHotels: SupplierHotel[]
): HotelOffer[] {
  const bestByName = new Map<string, HotelOffer>();

  for (const hotel of supplierAHotels) {
    keepIfCheaper(bestByName, hotel, 'Supplier A');
  }

  for (const hotel of supplierBHotels) {
    keepIfCheaper(bestByName, hotel, 'Supplier B');
  }

  return Array.from(bestByName.values()).sort((left, right) => compareNames(left.name, right.name));
}

function keepIfCheaper(
  bestByName: Map<string, HotelOffer>,
  hotel: SupplierHotel,
  supplier: string
): void {
  const offer: HotelOffer = {
    name: hotel.name.trim(),
    price: hotel.price,
    supplier,
    commissionPct: hotel.commissionPct,
  };

  const key = offer.name.toLowerCase();
  const existing = bestByName.get(key);

  if (!existing || offer.price < existing.price) {
    bestByName.set(key, offer);
  }
}

function compareNames(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}
