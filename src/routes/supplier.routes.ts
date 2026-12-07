import { Router, Request, Response } from 'express';
import { getSupplierHotels } from '../data/suppliers.data';

export const supplierRouter = Router();

supplierRouter.get('/supplierA/hotels', (req: Request, res: Response) => {
  sendSupplierHotels(res, 'A', req.query.city);
});

supplierRouter.get('/supplierB/hotels', (req: Request, res: Response) => {
  sendSupplierHotels(res, 'B', req.query.city);
});

function sendSupplierHotels(res: Response, supplier: 'A' | 'B', cityValue: unknown): void {
  try {
    const city = parseCity(cityValue);
    if ('error' in city) {
      res.status(400).json({ message: city.error });
      return;
    }

    res.json(getSupplierHotels(supplier, city.value));
  } catch (error) {
    console.error(`Supplier ${supplier} request failed`, error);
    res.status(500).json({ message: `Supplier ${supplier} is unavailable` });
  }
}

function parseCity(value: unknown): { value: string } | { error: string } {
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
