import { Router } from 'express';
import {
  getMenuItems,
  getMenuItemBySku,
  createMenuItem,
  getOutletMenu,
  assignMenuItemToOutlet,
  getBrands,
  createBrand,
  getStations,
  createStation,
  getBasePreps,
  createBasePrep,
} from './menu.controller';

const router = Router();

// Menu Items
router.get('/items', getMenuItems);
router.get('/items/:sku', getMenuItemBySku);
router.post('/items', createMenuItem);

// Brands
router.get('/brands', getBrands);
router.post('/brands', createBrand);

// Stations
router.get('/stations', getStations);
router.post('/stations', createStation);

// Base Preparations
router.get('/base-preps', getBasePreps);
router.post('/base-preps', createBasePrep);

// Outlet Menu
router.get('/outlets/:outletId/menu', getOutletMenu);
router.post('/items/:menuItemId/outlets/:outletId', assignMenuItemToOutlet);

export default router;
