import { PrismaClient } from '../../generated/prisma/client';
import { conflict, notFound, unprocessable } from './menu.errors';
import {
  collapseWhitespace,
  getTodayIstDate,
  normalizeBasePrepName,
  normalizePackagingCode,
  normalizeSku,
  normalizeStationName,
  parseIsoDateOnly,
} from './menu.normalizers';
import {
  CreateBasePrepDto,
  CreateBrandDto,
  CreateMenuItemDto,
  CreatePackagingDto,
  CreateStationDto,
  MenuItemResponse,
  OutletMenuItemResponse,
} from './menu.types';

const MENU_ITEM_INCLUDE = {
  brand: true,
  packaging: true,
  dishBases: {
    include: {
      basePrep: {
        include: {
          station: true,
        },
      },
    },
    orderBy: {
      basePrep: {
        name: 'asc' as const,
      },
    },
  },
  outlets: {
    include: {
      outlet: true,
    },
  },
};

function mapMenuItemResponse(item: {
  id: string;
  sku: string;
  name: string;
  priceOwnSite: number;
  priceApps: number | null;
  prepTime: number;
  isVeg: boolean;
  isLive: boolean;
  isActive: boolean;
  brand: { id: string; name: string; code: string; color: string | null };
  packaging: { id: string; code: string; name: string } | null;
  dishBases: {
    basePrep: {
      id: string;
      name: string;
      isVeg: boolean;
      station: { id: string; name: string; normalizedName: string };
    };
  }[];
  outlets?: {
    price: number | null;
    isAvailable: boolean;
    outlet: { id: string; name: string };
  }[];
}): MenuItemResponse {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    brand: {
      id: item.brand.id,
      name: item.brand.name,
      code: item.brand.code,
      color: item.brand.color,
    },
    basePreps: item.dishBases.map((db) => ({
      id: db.basePrep.id,
      name: db.basePrep.name,
      isVeg: db.basePrep.isVeg,
      station: {
        id: db.basePrep.station.id,
        name: db.basePrep.station.name,
        normalizedName: db.basePrep.station.normalizedName,
      },
    })),
    priceOwnSite: item.priceOwnSite,
    priceApps: item.priceApps,
    prepTime: item.prepTime,
    packaging: item.packaging
      ? {
          id: item.packaging.id,
          code: item.packaging.code,
          name: item.packaging.name,
        }
      : null,
    isVeg: item.isVeg,
    isLive: item.isLive,
    isActive: item.isActive,
    outlets: item.outlets?.map((o) => ({
      outletId: o.outlet.id,
      outletName: o.outlet.name,
      price: o.price,
      isAvailable: o.isAvailable,
    })),
  };
}

export class MenuService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create or return a brand scoped to organizationId.
   */
  async createBrand(organizationId: string, dto: CreateBrandDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.brand.findUnique({
      where: {
        organizationId_code: { organizationId, code },
      },
    });
    if (existing) return existing;

    return this.prisma.brand.create({
      data: {
        organizationId,
        name: collapseWhitespace(dto.name),
        code,
        color: dto.color ?? null,
      },
    });
  }

  /**
   * Create or return a packaging option for a brand scoped to organizationId.
   */
  async createPackaging(organizationId: string, dto: CreatePackagingDto) {
    const brandCode = dto.brandCode.trim().toUpperCase();
    const brand = await this.prisma.brand.findUnique({
      where: {
        organizationId_code: { organizationId, code: brandCode },
      },
    });
    if (!brand) {
      throw notFound(`Brand "${brandCode}" not found`);
    }

    const code = normalizePackagingCode(dto.code);
    const existing = await this.prisma.packaging.findUnique({
      where: {
        organizationId_brandId_code: { organizationId, brandId: brand.id, code },
      },
    });
    if (existing) return existing;

    return this.prisma.packaging.create({
      data: {
        organizationId,
        brandId: brand.id,
        code,
        name: collapseWhitespace(dto.name),
      },
    });
  }

  /**
   * Create or return a canonical station scoped to organizationId.
   */
  async createStation(organizationId: string, dto: CreateStationDto) {
    const normalizedName = normalizeStationName(dto.name);
    const existing = await this.prisma.station.findUnique({
      where: {
        organizationId_normalizedName: { organizationId, normalizedName },
      },
    });
    if (existing) return existing;

    return this.prisma.station.create({
      data: {
        organizationId,
        name: collapseWhitespace(dto.name),
        normalizedName,
      },
    });
  }

  /**
   * Create or return a base preparation (case- and spacing-insensitive match).
   */
  async createBasePrep(organizationId: string, dto: CreateBasePrepDto) {
    const station = await this.createStation(organizationId, { name: dto.stationName });
    const normalizedName = normalizeBasePrepName(dto.name);

    const existing = await this.prisma.basePreparation.findUnique({
      where: {
        organizationId_normalizedName: { organizationId, normalizedName },
      },
      include: { station: true },
    });
    if (existing) return existing;

    return this.prisma.basePreparation.create({
      data: {
        organizationId,
        name: collapseWhitespace(dto.name),
        normalizedName,
        stationId: station.id,
        batchSize: dto.batchSize ?? null,
        holdingTime: dto.holdingTime ?? null,
        owner: dto.owner ?? null,
        isVeg: dto.isVeg,
      },
      include: { station: true },
    });
  }

  /**
   * Update a base preparation's veg flag. Setting isVeg=false automatically marks
   * every dish linked via DishBase as non-veg (enforced by app + PostgreSQL trigger).
   */
  async updateBasePrepVeg(organizationId: string, basePrepId: string, isVeg: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.basePreparation.findFirst({
        where: { id: basePrepId, organizationId },
      });
      if (!existing) {
        throw notFound('Base preparation not found');
      }

      const affectedDishes = !isVeg
        ? await tx.menuItem.findMany({
            where: {
              organizationId,
              isVeg: true,
              dishBases: { some: { basePrepId: existing.id } },
            },
            select: { id: true, sku: true, name: true },
          })
        : [];

      // Trigger trg_cascade_nonveg_base_to_dishes atomically flips linked dishes to non-veg
      const updated = await tx.basePreparation.update({
        where: { id: existing.id },
        data: { isVeg },
        include: { station: true },
      });

      return {
        basePrep: updated,
        affectedDishCount: affectedDishes.length,
        affectedDishes,
      };
    });
  }

  /**
   * Create a menu item with many-to-many DishBase links and strict business checks:
   * - Tenant-scoped brand, packaging, and base preps (cross-tenant -> 404)
   * - Unique (organizationId, brandId, sku) (duplicate -> 409)
   * - R6 / D-002: dish cannot be marked veg if ANY linked base is non-veg (422)
   * - Design Doc v1.2 §4.3: dish marked non-veg with all-veg bases cannot go live (422)
   * - Design Doc v1.2 §4.3: dish with missing packaging cannot go live (422)
   */
  async createMenuItem(organizationId: string, dto: CreateMenuItemDto): Promise<MenuItemResponse> {
    const sku = normalizeSku(dto.sku);
    const brandCode = dto.brandCode.trim().toUpperCase();

    const brand = await this.prisma.brand.findUnique({
      where: {
        organizationId_code: { organizationId, code: brandCode },
      },
    });
    if (!brand) {
      throw notFound(`Brand "${brandCode}" not found`);
    }

    const existing = await this.prisma.menuItem.findUnique({
      where: {
        organizationId_brandId_sku: { organizationId, brandId: brand.id, sku },
      },
    });
    if (existing) {
      throw conflict('DUPLICATE_SKU', `SKU "${sku}" already exists for brand "${brandCode}"`);
    }

    // Deduplicate and normalize base preparation names
    const normalizedBaseNames = Array.from(new Set(dto.basePrepNames.map(normalizeBasePrepName)));
    const basePreps = await this.prisma.basePreparation.findMany({
      where: {
        organizationId,
        normalizedName: { in: normalizedBaseNames },
        isActive: true,
      },
    });

    const foundNames = new Set(basePreps.map((bp) => bp.normalizedName));
    const missingNames = normalizedBaseNames.filter((name) => !foundNames.has(name));
    if (missingNames.length > 0) {
      throw notFound(`Base preparation(s) not found: ${missingNames.join(', ')}`);
    }

    // R6 / D-002: a dish is veg ONLY if every linked base is veg
    const allBasesVeg = basePreps.every((bp) => bp.isVeg);
    if (dto.isVeg && !allBasesVeg) {
      const nonVegBases = basePreps.filter((bp) => !bp.isVeg).map((bp) => bp.name);
      throw unprocessable(
        'VEG_RULE_VIOLATION',
        `Dish "${dto.name}" cannot be marked veg because it uses non-veg base(s): ${nonVegBases.join(', ')}`
      );
    }

    if (!dto.isVeg && allBasesVeg && dto.isLive) {
      throw unprocessable(
        'VEG_MISMATCH_REQUIRES_OFF_SALE',
        `Dish "${dto.name}" is marked non-veg while all linked bases are veg; keep isLive=false until confirmed by the Head Chef or Founder`
      );
    }

    let packagingId: string | null = null;
    if (dto.packagingCode) {
      const normalizedCode = normalizePackagingCode(dto.packagingCode);
      const packaging = await this.prisma.packaging.findUnique({
        where: {
          organizationId_brandId_code: {
            organizationId,
            brandId: brand.id,
            code: normalizedCode,
          },
        },
      });
      if (!packaging) {
        throw notFound(`Packaging "${normalizedCode}" not found for brand "${brandCode}"`);
      }
      packagingId = packaging.id;
    }

    if (dto.isLive && !packagingId) {
      throw unprocessable(
        'PACKAGING_REQUIRED_FOR_LIVE',
        `Dish "${dto.name}" cannot be set live without a packaging code`
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const item = await tx.menuItem.create({
        data: {
          organizationId,
          brandId: brand.id,
          sku,
          name: collapseWhitespace(dto.name),
          priceOwnSite: dto.priceOwnSite,
          priceApps: dto.priceApps ?? null,
          prepTime: dto.prepTime,
          packagingId,
          isVeg: dto.isVeg,
          isLive: dto.isLive,
        },
      });

      await tx.dishBase.createMany({
        data: basePreps.map((bp) => ({
          organizationId,
          menuItemId: item.id,
          basePrepId: bp.id,
        })),
      });

      return tx.menuItem.findUniqueOrThrow({
        where: { id: item.id },
        include: MENU_ITEM_INCLUDE,
      });
    });

    return mapMenuItemResponse(created);
  }

  /**
   * Toggle a dish's live status while enforcing packaging and veg-confirmation guards.
   */
  async setMenuItemLive(organizationId: string, menuItemId: string, isLive: boolean): Promise<MenuItemResponse> {
    const item = await this.prisma.menuItem.findFirst({
      where: { id: menuItemId, organizationId, isActive: true },
      include: {
        dishBases: { include: { basePrep: true } },
      },
    });
    if (!item) {
      throw notFound('Menu item not found');
    }

    if (isLive) {
      if (item.dishBases.length === 0) {
        throw unprocessable('BASE_REQUIRED_FOR_LIVE', 'Cannot set a dish live without at least one base preparation');
      }
      if (!item.packagingId) {
        throw unprocessable('PACKAGING_REQUIRED_FOR_LIVE', 'Cannot set a dish live without packaging');
      }
      const allBasesVeg = item.dishBases.every((db) => db.basePrep.isVeg);
      if (item.isVeg && !allBasesVeg) {
        throw unprocessable('VEG_RULE_VIOLATION', 'Dish cannot go live marked veg with a non-veg base');
      }
      if (!item.isVeg && allBasesVeg) {
        throw unprocessable(
          'VEG_MISMATCH_REQUIRES_OFF_SALE',
          'Dish is marked non-veg while all bases are veg; confirm veg mark before setting live'
        );
      }
    }

    const updated = await this.prisma.menuItem.update({
      where: { id: item.id },
      data: { isLive },
      include: MENU_ITEM_INCLUDE,
    });
    return mapMenuItemResponse(updated);
  }

  /**
   * Get menu item by SKU strictly scoped to organizationId (and optional brandCode).
   */
  async getMenuItemBySku(
    organizationId: string,
    sku: string,
    brandCode?: string
  ): Promise<MenuItemResponse | null> {
    const normalizedSku = normalizeSku(sku);
    const where: {
      organizationId: string;
      sku: string;
      isActive: boolean;
      brand?: { code: string };
    } = {
      organizationId,
      sku: normalizedSku,
      isActive: true,
    };

    if (brandCode) {
      where.brand = { code: brandCode.trim().toUpperCase() };
    }

    const item = await this.prisma.menuItem.findFirst({
      where,
      include: MENU_ITEM_INCLUDE,
    });

    return item ? mapMenuItemResponse(item) : null;
  }

  /**
   * List all active menu items for an organization.
   */
  async getMenuItems(organizationId: string): Promise<MenuItemResponse[]> {
    const items = await this.prisma.menuItem.findMany({
      where: { organizationId, isActive: true },
      include: MENU_ITEM_INCLUDE,
      orderBy: [{ brand: { code: 'asc' } }, { sku: 'asc' }],
    });

    return items.map(mapMenuItemResponse);
  }

  /**
   * Assign a menu item to an outlet strictly within the same organization.
   */
  async assignMenuItemToOutlet(
    organizationId: string,
    menuItemId: string,
    outletId: string,
    price?: number | null,
    isAvailable = true
  ) {
    const [menuItem, outlet] = await Promise.all([
      this.prisma.menuItem.findFirst({
        where: { id: menuItemId, organizationId, isActive: true },
      }),
      this.prisma.outlet.findFirst({
        where: { id: outletId, organizationId, isActive: true },
      }),
    ]);

    if (!menuItem || !outlet) {
      throw notFound('Menu item or outlet not found');
    }

    return this.prisma.menuItemOutlet.upsert({
      where: {
        menuItemId_outletId: { menuItemId: menuItem.id, outletId: outlet.id },
      },
      update: {
        ...(price !== undefined ? { price } : {}),
        isAvailable,
      },
      create: {
        organizationId,
        menuItemId: menuItem.id,
        outletId: outlet.id,
        price: price ?? null,
        isAvailable,
      },
    });
  }

  /**
   * Mark a base preparation sold out or back in stock for ONE kitchen (R21, D-004).
   * Returns the list of affected dishes (for R22 manual app-update checklist).
   */
  async setOutletBaseSoldOut(
    organizationId: string,
    outletId: string,
    basePrepId: string,
    soldOut: boolean,
    changedBy?: string | null
  ) {
    const [outlet, basePrep] = await Promise.all([
      this.prisma.outlet.findFirst({
        where: { id: outletId, organizationId, isActive: true },
      }),
      this.prisma.basePreparation.findFirst({
        where: { id: basePrepId, organizationId, isActive: true },
      }),
    ]);

    if (!outlet || !basePrep) {
      throw notFound('Outlet or base preparation not found');
    }

    const status = await this.prisma.outletBaseStatus.upsert({
      where: {
        outletId_basePrepId: { outletId: outlet.id, basePrepId: basePrep.id },
      },
      update: {
        soldOut,
        changedAt: new Date(),
        changedBy: changedBy ?? null,
      },
      create: {
        organizationId,
        outletId: outlet.id,
        basePrepId: basePrep.id,
        soldOut,
        changedBy: changedBy ?? null,
      },
    });

    const affectedDishes = await this.prisma.menuItem.findMany({
      where: {
        organizationId,
        isActive: true,
        dishBases: { some: { basePrepId: basePrep.id } },
        outlets: { some: { outletId: outlet.id } },
      },
      include: { brand: true },
      orderBy: [{ brand: { name: 'asc' } }, { name: 'asc' }],
    });

    return {
      outlet: { id: outlet.id, name: outlet.name },
      basePrep: { id: basePrep.id, name: basePrep.name },
      status,
      // R22: Order desk checklist of items to toggle off/on manually in delivery apps
      appItemsToUpdate: affectedDishes.map((dish) => ({
        id: dish.id,
        sku: dish.sku,
        name: dish.name,
        brandName: dish.brand.name,
        brandCode: dish.brand.code,
        isLiveOnOwnSite: dish.isLive,
      })),
    };
  }

  /**
   * Stop or reopen a brand for a given IST date at ONE kitchen (R2).
   */
  async setOutletBrandStopped(
    organizationId: string,
    outletId: string,
    brandId: string,
    stoppedForDate: string | null
  ) {
    const [outlet, brand] = await Promise.all([
      this.prisma.outlet.findFirst({
        where: { id: outletId, organizationId, isActive: true },
      }),
      this.prisma.brand.findFirst({
        where: { id: brandId, organizationId, isActive: true },
      }),
    ]);

    if (!outlet || !brand) {
      throw notFound('Outlet or brand not found');
    }

    const parsedDate = stoppedForDate ? parseIsoDateOnly(stoppedForDate) : null;

    return this.prisma.outletBrand.upsert({
      where: {
        outletId_brandId: { outletId: outlet.id, brandId: brand.id },
      },
      update: { stoppedForDate: parsedDate },
      create: {
        organizationId,
        outletId: outlet.id,
        brandId: brand.id,
        stoppedForDate: parsedDate,
      },
    });
  }

  /**
   * Public/authenticated outlet menu endpoint (Annexure A.3: GET /api/v1/outlets/{id}/menu).
   * Design Doc v1.2 §3.6 availability rule:
   *  - outlet exists & isActive (and matches authOrganizationId when supplied -> else 404)
   *  - dish isActive & isLive
   *  - MenuItemOutlet.isAvailable = true
   *  - brand isActive & NOT stopped today (IST) at this outlet (R2)
   *  - dish has >= 1 linked base AND NONE of its bases are sold out at this outlet (R21, D-004)
   */
  async getOutletMenu(
    outletId: string,
    options?: { brandFilter?: string; authOrganizationId?: string; now?: Date }
  ): Promise<OutletMenuItemResponse[]> {
    const outlet = await this.prisma.outlet.findFirst({
      where: {
        id: outletId,
        isActive: true,
        ...(options?.authOrganizationId ? { organizationId: options.authOrganizationId } : {}),
      },
    });

    if (!outlet) {
      throw notFound('Outlet not found');
    }

    const organizationId = outlet.organizationId;
    let brandIdFilter: string | undefined;

    if (options?.brandFilter) {
      const bf = collapseWhitespace(options.brandFilter);
      const brand = await this.prisma.brand.findFirst({
        where: {
          organizationId,
          isActive: true,
          OR: [
            { id: bf },
            { code: bf.toUpperCase() },
            { name: { equals: bf, mode: 'insensitive' } },
          ],
        },
      });
      if (!brand) {
        throw notFound(`Brand "${bf}" not found`);
      }
      brandIdFilter = brand.id;
    }

    const todayIst = getTodayIstDate(options?.now);

    const [stoppedBrands, soldOutBases] = await Promise.all([
      this.prisma.outletBrand.findMany({
        where: {
          organizationId,
          outletId: outlet.id,
          stoppedForDate: todayIst,
        },
        select: { brandId: true },
      }),
      this.prisma.outletBaseStatus.findMany({
        where: {
          organizationId,
          outletId: outlet.id,
          soldOut: true,
        },
        select: { basePrepId: true },
      }),
    ]);

    const stoppedBrandIds = new Set(stoppedBrands.map((b) => b.brandId));
    if (brandIdFilter && stoppedBrandIds.has(brandIdFilter)) {
      return [];
    }

    const soldOutBaseIds = Array.from(new Set(soldOutBases.map((b) => b.basePrepId)));

    const menuItemOutlets = await this.prisma.menuItemOutlet.findMany({
      where: {
        organizationId,
        outletId: outlet.id,
        isAvailable: true,
        menuItem: {
          organizationId,
          isActive: true,
          isLive: true,
          ...(brandIdFilter
            ? { brandId: brandIdFilter }
            : stoppedBrandIds.size > 0
              ? { brandId: { notIn: Array.from(stoppedBrandIds) } }
              : {}),
          brand: { isActive: true },
          dishBases: {
            some: {},
            ...(soldOutBaseIds.length > 0 ? { none: { basePrepId: { in: soldOutBaseIds } } } : {}),
          },
        },
      },
      include: {
        menuItem: {
          include: {
            brand: true,
            packaging: true,
            dishBases: {
              include: {
                basePrep: {
                  include: { station: true },
                },
              },
              orderBy: { basePrep: { name: 'asc' } },
            },
          },
        },
      },
      orderBy: [{ menuItem: { brand: { name: 'asc' } } }, { menuItem: { name: 'asc' } }],
    });

    // When both brandIdFilter and stoppedBrandIds are present, Prisma's spread above would
    // overwrite brandId; apply brandIdFilter explicitly (already checked stoppedBrandIds above).
    const filtered = brandIdFilter
      ? menuItemOutlets.filter((mio) => mio.menuItem.brandId === brandIdFilter)
      : menuItemOutlets;

    return filtered.map((mio) => ({
      id: mio.menuItem.id,
      sku: mio.menuItem.sku,
      name: mio.menuItem.name,
      brand: {
        id: mio.menuItem.brand.id,
        name: mio.menuItem.brand.name,
        code: mio.menuItem.brand.code,
        color: mio.menuItem.brand.color,
      },
      basePreps: mio.menuItem.dishBases.map((db) => ({
        id: db.basePrep.id,
        name: db.basePrep.name,
        isVeg: db.basePrep.isVeg,
        station: {
          id: db.basePrep.station.id,
          name: db.basePrep.station.name,
          normalizedName: db.basePrep.station.normalizedName,
        },
      })),
      price: mio.price ?? mio.menuItem.priceOwnSite,
      priceApps: mio.menuItem.priceApps,
      prepTime: mio.menuItem.prepTime,
      packaging: mio.menuItem.packaging
        ? {
            id: mio.menuItem.packaging.id,
            code: mio.menuItem.packaging.code,
            name: mio.menuItem.packaging.name,
          }
        : null,
      isVeg: mio.menuItem.isVeg,
    }));
  }

  /**
   * Extract brand prefix from SKU (e.g., "BO105" -> "BO").
   */
  extractBrandCode(sku: string): string {
    const match = normalizeSku(sku).match(/^([A-Z]+)/);
    return match ? match[1] : '';
  }

  async getBrands(organizationId: string) {
    return this.prisma.brand.findMany({
      where: { organizationId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async getPackaging(organizationId: string) {
    return this.prisma.packaging.findMany({
      where: { organizationId, isActive: true },
      include: { brand: true },
      orderBy: [{ brand: { code: 'asc' } }, { code: 'asc' }],
    });
  }

  async getStations(organizationId: string) {
    return this.prisma.station.findMany({
      where: { organizationId, isActive: true },
      orderBy: { normalizedName: 'asc' },
    });
  }

  async getBasePreps(organizationId: string) {
    return this.prisma.basePreparation.findMany({
      where: { organizationId, isActive: true },
      include: { station: true },
      orderBy: { name: 'asc' },
    });
  }
}
