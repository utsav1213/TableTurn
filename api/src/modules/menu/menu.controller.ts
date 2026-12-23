import { Request, Response } from 'express';
import { prisma } from '../../lib/prisma';
import { badRequest, mapKnownError, notFound, unauthorized } from './menu.errors';
import { MenuService } from './menu.service';
import {
  assignMenuItemToOutletSchema,
  createBasePrepSchema,
  createBrandSchema,
  createMenuItemSchema,
  createPackagingSchema,
  createStationSchema,
  parseBody,
  setOutletBaseSoldOutSchema,
  setOutletBrandStoppedSchema,
  updateBasePrepVegSchema,
  updateMenuItemLiveSchema,
} from './menu.validation';

const menuService = new MenuService(prisma);

function getStringParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw badRequest('INVALID_PARAM', `Invalid ${name} parameter`);
  }
  return value.trim();
}

/**
 * Resolve organizationId strictly from server-verified auth context (res.locals.auth).
 * Until src/modules/auth attaches a signed-token context, callers only pass via
 * x-organization-id header when ALLOW_DEV_TENANT_HEADER="true" is explicitly enabled.
 * Never reads organizationId from query params or request body.
 */
function resolveOrganizationId(res: Response, req: Request): string {
  const authOrgId = (res.locals as { auth?: { organizationId?: string } }).auth?.organizationId;
  if (typeof authOrgId === 'string' && authOrgId.trim()) {
    return authOrgId.trim();
  }

  if (process.env.ALLOW_DEV_TENANT_HEADER === 'true') {
    const devHeader = req.header('x-organization-id');
    if (typeof devHeader === 'string' && devHeader.trim()) {
      return devHeader.trim();
    }
  }

  throw unauthorized('Authentication required');
}

function handleError(res: Response, error: unknown, fallbackMessage: string) {
  const mapped = mapKnownError(error);
  if (mapped) {
    return res.status(mapped.statusCode).json({
      error: mapped.code,
      message: mapped.message,
      ...(mapped.details !== undefined ? { details: mapped.details } : {}),
    });
  }

  console.error(fallbackMessage, error);
  return res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: fallbackMessage,
  });
}

export const getMenuItems = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const items = await menuService.getMenuItems(organizationId);
    return res.json({ success: true, data: items, count: items.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch menu items');
  }
};

export const getMenuItemBySku = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const sku = getStringParam(req.params.sku, 'sku');
    const brandCode = typeof req.query.brand === 'string' ? req.query.brand : undefined;

    const item = await menuService.getMenuItemBySku(organizationId, sku, brandCode);
    if (!item) {
      throw notFound('Menu item not found');
    }

    return res.json({ success: true, data: item });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch menu item');
  }
};

export const createMenuItem = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const dto = parseBody(createMenuItemSchema, req.body);
    const item = await menuService.createMenuItem(organizationId, dto);
    return res.status(201).json({ success: true, data: item });
  } catch (error) {
    return handleError(res, error, 'Failed to create menu item');
  }
};

export const setMenuItemLive = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const menuItemId = getStringParam(req.params.menuItemId, 'menuItemId');
    const dto = parseBody(updateMenuItemLiveSchema, req.body);
    const item = await menuService.setMenuItemLive(organizationId, menuItemId, dto.isLive);
    return res.json({ success: true, data: item });
  } catch (error) {
    return handleError(res, error, 'Failed to update menu item status');
  }
};

/**
 * GET /api/v1/outlets/:outletId/menu (Annexure A.3 — public guest or authenticated staff view)
 */
export const getOutletMenu = async (req: Request, res: Response) => {
  try {
    const outletId = getStringParam(req.params.outletId, 'outletId');
    const brandFilter = typeof req.query.brand === 'string' && req.query.brand.trim()
      ? req.query.brand.trim()
      : undefined;
    const authOrganizationId = (res.locals as { auth?: { organizationId?: string } }).auth?.organizationId;

    const menu = await menuService.getOutletMenu(outletId, {
      brandFilter,
      authOrganizationId,
    });

    return res.json({ success: true, data: menu, count: menu.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch outlet menu');
  }
};

export const assignMenuItemToOutlet = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const menuItemId = getStringParam(req.params.menuItemId, 'menuItemId');
    const outletId = getStringParam(req.params.outletId, 'outletId');
    const dto = parseBody(assignMenuItemToOutletSchema, req.body ?? {});

    const assignment = await menuService.assignMenuItemToOutlet(
      organizationId,
      menuItemId,
      outletId,
      dto.price,
      dto.isAvailable
    );

    return res.status(201).json({ success: true, data: assignment });
  } catch (error) {
    return handleError(res, error, 'Failed to assign menu item to outlet');
  }
};

export const setOutletBaseSoldOut = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const outletId = getStringParam(req.params.outletId, 'outletId');
    const basePrepId = getStringParam(req.params.basePrepId, 'basePrepId');
    const dto = parseBody(setOutletBaseSoldOutSchema, req.body);

    const result = await menuService.setOutletBaseSoldOut(
      organizationId,
      outletId,
      basePrepId,
      dto.soldOut,
      (res.locals as { auth?: { userId?: string } }).auth?.userId // from the login, never from the request
    );

    return res.json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error, 'Failed to update base sold-out status');
  }
};

export const setOutletBrandStopped = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const outletId = getStringParam(req.params.outletId, 'outletId');
    const brandId = getStringParam(req.params.brandId, 'brandId');
    const dto = parseBody(setOutletBrandStoppedSchema, req.body);

    const result = await menuService.setOutletBrandStopped(
      organizationId,
      outletId,
      brandId,
      dto.stoppedForDate
    );

    return res.json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error, 'Failed to update brand operating status');
  }
};

export const getBrands = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const brands = await menuService.getBrands(organizationId);
    return res.json({ success: true, data: brands, count: brands.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch brands');
  }
};

export const createBrand = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const dto = parseBody(createBrandSchema, req.body);
    const brand = await menuService.createBrand(organizationId, dto);
    return res.status(201).json({ success: true, data: brand });
  } catch (error) {
    return handleError(res, error, 'Failed to create brand');
  }
};

export const getPackaging = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const packaging = await menuService.getPackaging(organizationId);
    return res.json({ success: true, data: packaging, count: packaging.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch packaging');
  }
};

export const createPackaging = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const dto = parseBody(createPackagingSchema, req.body);
    const packaging = await menuService.createPackaging(organizationId, dto);
    return res.status(201).json({ success: true, data: packaging });
  } catch (error) {
    return handleError(res, error, 'Failed to create packaging');
  }
};

export const getStations = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const stations = await menuService.getStations(organizationId);
    return res.json({ success: true, data: stations, count: stations.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch stations');
  }
};

export const createStation = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const dto = parseBody(createStationSchema, req.body);
    const station = await menuService.createStation(organizationId, dto);
    return res.status(201).json({ success: true, data: station });
  } catch (error) {
    return handleError(res, error, 'Failed to create station');
  }
};

export const getBasePreps = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const basePreps = await menuService.getBasePreps(organizationId);
    return res.json({ success: true, data: basePreps, count: basePreps.length });
  } catch (error) {
    return handleError(res, error, 'Failed to fetch base preparations');
  }
};

export const createBasePrep = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const dto = parseBody(createBasePrepSchema, req.body);
    const basePrep = await menuService.createBasePrep(organizationId, dto);
    return res.status(201).json({ success: true, data: basePrep });
  } catch (error) {
    return handleError(res, error, 'Failed to create base preparation');
  }
};

export const updateBasePrepVeg = async (req: Request, res: Response) => {
  try {
    const organizationId = resolveOrganizationId(res, req);
    const basePrepId = getStringParam(req.params.basePrepId, 'basePrepId');
    const dto = parseBody(updateBasePrepVegSchema, req.body);
    const result = await menuService.updateBasePrepVeg(organizationId, basePrepId, dto.isVeg);
    return res.json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error, 'Failed to update base preparation veg flag');
  }
};
