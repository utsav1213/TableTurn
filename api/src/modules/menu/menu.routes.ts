import { Router } from 'express';
import { requireRole, type StaffAuth } from '../../lib/auth';
import { prisma } from '../../lib/prisma';
import {
  assignMenuItemToOutlet,
  createBasePrep,
  createBrand,
  createMenuItem,
  createPackaging,
  createStation,
  getBasePreps,
  getBrands,
  getMenuItemBySku,
  getMenuItems,
  getPackaging,
  getStations,
  setMenuItemLive,
  setOutletBaseSoldOut,
  setOutletBrandStopped,
  updateBasePrepVeg,
} from './menu.controller';
import { getSampleItems } from './menu.samples';

const router = Router();

// The three sample items, compared with the client's file
router.get('/samples', requireRole('ADMINISTRATOR', 'HEAD_CHEF'), async (_req, res) => {
  const { organizationId } = res.locals.auth as StaffAuth;
  const items = await getSampleItems(prisma, organizationId);
  res.json({ success: true, data: items, count: items.length });
});

// Menu Items
router.get('/items', getMenuItems);
router.get('/items/:sku', getMenuItemBySku);
router.post('/items', createMenuItem);
router.patch('/items/:menuItemId/live', setMenuItemLive);
router.post('/items/:menuItemId/outlets/:outletId', assignMenuItemToOutlet);

// Brands & per-kitchen stop-for-day (R2)
router.get('/brands', getBrands);
router.post('/brands', createBrand);
router.post('/outlets/:outletId/brands/:brandId/stop', setOutletBrandStopped);

// Packaging (R4, R17)
router.get('/packaging', getPackaging);
router.post('/packaging', createPackaging);

// Stations (R5)
router.get('/stations', getStations);
router.post('/stations', createStation);

// Base Preparations & per-kitchen sold-out (R5, R6, R21, R22, D-004)
router.get('/base-preps', getBasePreps);
router.post('/base-preps', createBasePrep);
router.patch('/base-preps/:basePrepId/veg', updateBasePrepVeg);
router.post('/outlets/:outletId/base-preps/:basePrepId/sold-out', setOutletBaseSoldOut);

export default router;
