import { SupplierHotel } from '../types/hotel';

// Delhi and Mumbai have hotels. Any other city returns an empty list.
const supplierAHotels: SupplierHotel[] = [
  { hotelId: 'a1', name: 'Holtin', price: 6000, city: 'delhi', commissionPct: 10 },
  { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 13 },
  { hotelId: 'a3', name: 'Taj Hotel', price: 8500, city: 'delhi', commissionPct: 12 },
  { hotelId: 'a4', name: 'The Oberoi', price: 12000, city: 'delhi', commissionPct: 8 },
  { hotelId: 'a5', name: 'Leela Palace', price: 15000, city: 'delhi', commissionPct: 11 },
  { hotelId: 'a6', name: 'Holtin', price: 5100, city: 'mumbai', commissionPct: 10 },
  { hotelId: 'a7', name: 'Taj Lands End', price: 9200, city: 'mumbai', commissionPct: 12 },
  { hotelId: 'a8', name: 'Trident', price: 7500, city: 'mumbai', commissionPct: 11 },
  { hotelId: 'a9', name: 'Oberoi Mumbai', price: 14000, city: 'mumbai', commissionPct: 9 },
  { hotelId: 'a10', name: 'Marriott', price: 6800, city: 'mumbai', commissionPct: 13 },
];

const supplierBHotels: SupplierHotel[] = [
  { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 20 },
  { hotelId: 'b2', name: 'Radison', price: 6200, city: 'delhi', commissionPct: 15 },
  { hotelId: 'b3', name: 'Taj Hotel', price: 7000, city: 'delhi', commissionPct: 15 },
  { hotelId: 'b4', name: 'ITC Maurya', price: 9800, city: 'delhi', commissionPct: 18 },
  { hotelId: 'b5', name: 'Leela Palace', price: 14500, city: 'delhi', commissionPct: 14 },
  { hotelId: 'b6', name: 'Holtin', price: 4800, city: 'mumbai', commissionPct: 18 },
  { hotelId: 'b7', name: 'Taj Lands End', price: 8700, city: 'mumbai', commissionPct: 16 },
  { hotelId: 'b8', name: 'Trident', price: 7900, city: 'mumbai', commissionPct: 14 },
  { hotelId: 'b9', name: 'ITC Grand Central', price: 8200, city: 'mumbai', commissionPct: 15 },
  { hotelId: 'b10', name: 'JW Marriott', price: 11000, city: 'mumbai', commissionPct: 12 },
];

export function getSupplierHotels(supplier: 'A' | 'B', city: string): SupplierHotel[] {
  const normalizedCity = city.trim().toLowerCase();
  const hotels = supplier === 'A' ? supplierAHotels : supplierBHotels;
  return hotels.filter((hotel) => hotel.city === normalizedCity);
}
