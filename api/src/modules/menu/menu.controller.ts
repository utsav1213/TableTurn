import { Request, Response } from 'express';
import { MenuService } from './menu.service';
import { prisma } from '../../lib/prisma';

const menuService = new MenuService(prisma);

/**
 * GET /api/v1/menu/items
 * Get all menu items for the organization
 */
export const getMenuItems = async (req: Request, res: Response) => {
  try {
    const organizationId = req.query.organizationId as string;

    if (!organizationId) {
      return res.status(400).json({
        error: 'organizationId is required',
      });
    }

    const items = await menuService.getMenuItems(organizationId);

    return res.json({
      success: true,
      data: items,
      count: items.length,
    });
  } catch (error) {
    console.error('Error fetching menu items:', error);
    return res.status(500).json({
      error: 'Failed to fetch menu items',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * GET /api/v1/menu/items/:sku
 * Get a single menu item by SKU
 */
export const getMenuItemBySku = async (req: Request, res: Response) => {
  try {
    const { sku } = req.params;

    if (typeof sku !== 'string') {
      return res.status(400).json({
        error: 'Invalid SKU parameter',
      });
    }

    const item = await menuService.getMenuItemBySku(sku);

    if (!item) {
      return res.status(404).json({
        error: 'Menu item not found',
      });
    }

    return res.json({
      success: true,
      data: item,
    });
  } catch (error) {
    console.error('Error fetching menu item:', error);
    return res.status(500).json({
      error: 'Failed to fetch menu item',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * POST /api/v1/menu/items
 * Create a new menu item
 */
export const createMenuItem = async (req: Request, res: Response) => {
  try {
    const item = await menuService.createMenuItem(req.body);

    return res.status(201).json({
      success: true,
      data: item,
    });
  } catch (error) {
    console.error('Error creating menu item:', error);
    return res.status(500).json({
      error: 'Failed to create menu item',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * GET /api/v1/outlets/:outletId/menu
 * Get menu for a specific outlet
 */
export const getOutletMenu = async (req: Request, res: Response) => {
  try {
    const { outletId } = req.params;

    if (typeof outletId !== 'string') {
      return res.status(400).json({
        error: 'Invalid outlet ID parameter',
      });
    }

    const menu = await menuService.getOutletMenu(outletId);

    return res.json({
      success: true,
      data: menu,
      count: menu.length,
    });
  } catch (error) {
    console.error('Error fetching outlet menu:', error);
    return res.status(500).json({
      error: 'Failed to fetch outlet menu',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * POST /api/v1/menu/items/:menuItemId/outlets/:outletId
 * Assign menu item to outlet
 */
export const assignMenuItemToOutlet = async (req: Request, res: Response) => {
  try {
    const { menuItemId, outletId } = req.params;

    if (typeof menuItemId !== 'string' || typeof outletId !== 'string') {
      return res.status(400).json({
        error: 'Invalid menu item ID or outlet ID parameter',
      });
    }

    const { price } = req.body;

    const assignment = await menuService.assignMenuItemToOutlet(
      menuItemId,
      outletId,
      price
    );

    return res.status(201).json({
      success: true,
      data: assignment,
    });
  } catch (error) {
    console.error('Error assigning menu item to outlet:', error);
    return res.status(500).json({
      error: 'Failed to assign menu item to outlet',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * GET /api/v1/menu/brands
 * Get all brands for an organization
 */
export const getBrands = async (req: Request, res: Response) => {
  try {
    const organizationId = req.query.organizationId as string;

    if (!organizationId) {
      return res.status(400).json({
        error: 'organizationId is required',
      });
    }

    const brands = await menuService.getBrands(organizationId);

    return res.json({
      success: true,
      data: brands,
      count: brands.length,
    });
  } catch (error) {
    console.error('Error fetching brands:', error);
    return res.status(500).json({
      error: 'Failed to fetch brands',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * POST /api/v1/menu/brands
 * Create a new brand
 */
export const createBrand = async (req: Request, res: Response) => {
  try {
    const brand = await menuService.createBrand(req.body);

    return res.status(201).json({
      success: true,
      data: brand,
    });
  } catch (error) {
    console.error('Error creating brand:', error);
    return res.status(500).json({
      error: 'Failed to create brand',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * GET /api/v1/menu/stations
 * Get all stations for an organization
 */
export const getStations = async (req: Request, res: Response) => {
  try {
    const organizationId = req.query.organizationId as string;

    if (!organizationId) {
      return res.status(400).json({
        error: 'organizationId is required',
      });
    }

    const stations = await menuService.getStations(organizationId);

    return res.json({
      success: true,
      data: stations,
      count: stations.length,
    });
  } catch (error) {
    console.error('Error fetching stations:', error);
    return res.status(500).json({
      error: 'Failed to fetch stations',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * POST /api/v1/menu/stations
 * Create a new station
 */
export const createStation = async (req: Request, res: Response) => {
  try {
    const station = await menuService.createStation(req.body);

    return res.status(201).json({
      success: true,
      data: station,
    });
  } catch (error) {
    console.error('Error creating station:', error);
    return res.status(500).json({
      error: 'Failed to create station',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * GET /api/v1/menu/base-preps
 * Get all base preparations for an organization
 */
export const getBasePreps = async (req: Request, res: Response) => {
  try {
    const organizationId = req.query.organizationId as string;

    if (!organizationId) {
      return res.status(400).json({
        error: 'organizationId is required',
      });
    }

    const basePreps = await menuService.getBasePreps(organizationId);

    return res.json({
      success: true,
      data: basePreps,
      count: basePreps.length,
    });
  } catch (error) {
    console.error('Error fetching base preparations:', error);
    return res.status(500).json({
      error: 'Failed to fetch base preparations',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

/**
 * POST /api/v1/menu/base-preps
 * Create a new base preparation
 */
export const createBasePrep = async (req: Request, res: Response) => {
  try {
    const basePrep = await menuService.createBasePrep(req.body);

    return res.status(201).json({
      success: true,
      data: basePrep,
    });
  } catch (error) {
    console.error('Error creating base preparation:', error);
    return res.status(500).json({
      error: 'Failed to create base preparation',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
