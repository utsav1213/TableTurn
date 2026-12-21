import { PrismaClient } from '../../generated/prisma/client';
import {
  CreateMenuItemDto,
  CreateBasePrepDto,
  CreateBrandDto,
  CreateStationDto,
  MenuItemResponse,
} from './menu.types';

export class MenuService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Normalize station names for matching
   * Maps variations like "Curry", "CURRY", "Curry station" to "CURRY"
   */
  private normalizeStationName(stationName: string): string {
    return stationName
      .toUpperCase()
      .replace(/\s+STATION$/i, '')
      .trim();
  }

  /**
   * Parse veg/non-veg marking from various formats
   */
  private parseVegMark(vegNv: string): boolean {
    const normalized = vegNv.toLowerCase().trim();
    return normalized === 'veg' || normalized === 'vegetarian';
  }

  /**
   * Parse prep time from various formats (12, "12 min", "0:12", "10-12")
   */
  private parsePrepTime(prepTime: string | number): number {
    if (typeof prepTime === 'number') return prepTime;
    
    const str = prepTime.toString().trim();
    
    // Handle "0:12" format
    if (str.includes(':')) {
      const parts = str.split(':');
      return parseInt(parts[1], 10);
    }
    
    // Handle "10-12" format (take the max)
    if (str.includes('-')) {
      const parts = str.split('-');
      return parseInt(parts[1], 10);
    }
    
    // Handle "12 min", "12min", "12 mins"
    const match = str.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 12; // default to 12 if parsing fails
  }

  /**
   * Create or find a brand
   */
  async createBrand(dto: CreateBrandDto) {
    // Check if brand already exists
    const existing = await this.prisma.brand.findFirst({
      where: {
        code: dto.code,
        organizationId: dto.organizationId,
      },
    });

    if (existing) return existing;

    return this.prisma.brand.create({
      data: dto,
    });
  }

  /**
   * Create or find a station
   */
  async createStation(dto: CreateStationDto) {
    const normalizedName = this.normalizeStationName(dto.name);

    // Check if station already exists
    const existing = await this.prisma.station.findFirst({
      where: {
        normalizedName,
        organizationId: dto.organizationId,
      },
    });

    if (existing) return existing;

    return this.prisma.station.create({
      data: {
        ...dto,
        normalizedName,
      },
    });
  }

  /**
   * Create or find a base preparation
   */
  async createBasePrep(dto: CreateBasePrepDto) {
    // First, ensure the station exists
    const station = await this.createStation({
      name: dto.stationName,
      organizationId: dto.organizationId,
    });

    // Check if base prep already exists
    const existing = await this.prisma.basePreparation.findFirst({
      where: {
        name: dto.name,
        organizationId: dto.organizationId,
      },
    });

    if (existing) return existing;

    return this.prisma.basePreparation.create({
      data: {
        name: dto.name,
        stationId: station.id,
        batchSize: dto.batchSize,
        holdingTime: dto.holdingTime,
        owner: dto.owner,
        isVeg: dto.isVeg,
        organizationId: dto.organizationId,
      },
    });
  }

  /**
   * Create a menu item
   */
  async createMenuItem(dto: CreateMenuItemDto) {
    // Ensure brand exists
    const brand = await this.prisma.brand.findFirst({
      where: {
        code: dto.brandCode,
        organizationId: dto.organizationId,
      },
    });

    if (!brand) {
      throw new Error(`Brand with code ${dto.brandCode} not found`);
    }

    // Ensure base prep exists
    const basePrep = await this.prisma.basePreparation.findFirst({
      where: {
        name: dto.basePrepName,
        organizationId: dto.organizationId,
      },
    });

    if (!basePrep) {
      throw new Error(`Base preparation ${dto.basePrepName} not found`);
    }

    // Check if menu item already exists (by SKU)
    const existing = await this.prisma.menuItem.findUnique({
      where: { sku: dto.sku },
    });

    if (existing) {
      // Update existing item
      return this.prisma.menuItem.update({
        where: { sku: dto.sku },
        data: {
          name: dto.name,
          brandId: brand.id,
          basePrepId: basePrep.id,
          priceOwnSite: dto.priceOwnSite,
          priceApps: dto.priceApps,
          prepTime: dto.prepTime,
          packaging: dto.packaging,
          isVeg: dto.isVeg,
          isLive: dto.isLive,
        },
        include: {
          brand: true,
          basePrep: {
            include: {
              station: true,
            },
          },
        },
      });
    }

    // Create new item
    return this.prisma.menuItem.create({
      data: {
        sku: dto.sku,
        name: dto.name,
        brandId: brand.id,
        basePrepId: basePrep.id,
        priceOwnSite: dto.priceOwnSite,
        priceApps: dto.priceApps,
        prepTime: dto.prepTime,
        packaging: dto.packaging,
        isVeg: dto.isVeg,
        isLive: dto.isLive,
        organizationId: dto.organizationId,
      },
      include: {
        brand: true,
        basePrep: {
          include: {
            station: true,
          },
        },
      },
    });
  }

  /**
   * Get menu item by SKU
   */
  async getMenuItemBySku(sku: string): Promise<MenuItemResponse | null> {
    const item = await this.prisma.menuItem.findUnique({
      where: { sku },
      include: {
        brand: true,
        basePrep: {
          include: {
            station: true,
          },
        },
        outlets: {
          include: {
            outlet: true,
          },
        },
      },
    });

    if (!item) return null;

    return {
      id: item.id,
      sku: item.sku,
      name: item.name,
      brand: {
        id: item.brand.id,
        name: item.brand.name,
        code: item.brand.code,
      },
      basePrep: {
        id: item.basePrep.id,
        name: item.basePrep.name,
        station: {
          id: item.basePrep.station.id,
          name: item.basePrep.station.name,
        },
      },
      priceOwnSite: item.priceOwnSite,
      priceApps: item.priceApps ?? undefined,
      prepTime: item.prepTime,
      packaging: item.packaging ?? undefined,
      isVeg: item.isVeg,
      isLive: item.isLive,
      outlets: item.outlets.map((o) => ({
        outletId: o.outlet.id,
        outletName: o.outlet.name,
        price: o.price ?? undefined,
        isAvailable: o.isAvailable,
      })),
    };
  }

  /**
   * Get all menu items for an organization
   */
  async getMenuItems(organizationId: string): Promise<MenuItemResponse[]> {
    const items = await this.prisma.menuItem.findMany({
      where: { organizationId },
      include: {
        brand: true,
        basePrep: {
          include: {
            station: true,
          },
        },
        outlets: {
          include: {
            outlet: true,
          },
        },
      },
      orderBy: {
        sku: 'asc',
      },
    });

    return items.map((item) => ({
      id: item.id,
      sku: item.sku,
      name: item.name,
      brand: {
        id: item.brand.id,
        name: item.brand.name,
        code: item.brand.code,
      },
      basePrep: {
        id: item.basePrep.id,
        name: item.basePrep.name,
        station: {
          id: item.basePrep.station.id,
          name: item.basePrep.station.name,
        },
      },
      priceOwnSite: item.priceOwnSite,
      priceApps: item.priceApps ?? undefined,
      prepTime: item.prepTime,
      packaging: item.packaging ?? undefined,
      isVeg: item.isVeg,
      isLive: item.isLive,
      outlets: item.outlets.map((o) => ({
        outletId: o.outlet.id,
        outletName: o.outlet.name,
        price: o.price ?? undefined,
        isAvailable: o.isAvailable,
      })),
    }));
  }

  /**
   * Assign menu item to outlet with optional price override
   */
  async assignMenuItemToOutlet(
    menuItemId: string,
    outletId: string,
    price?: number
  ) {
    // Check if already assigned
    const existing = await this.prisma.menuItemOutlet.findUnique({
      where: {
        menuItemId_outletId: {
          menuItemId,
          outletId,
        },
      },
    });

    if (existing) {
      // Update if exists
      return this.prisma.menuItemOutlet.update({
        where: {
          menuItemId_outletId: {
            menuItemId,
            outletId,
          },
        },
        data: {
          price,
          isAvailable: true,
        },
      });
    }

    // Create new assignment
    return this.prisma.menuItemOutlet.create({
      data: {
        menuItemId,
        outletId,
        price,
        isAvailable: true,
      },
    });
  }

  /**
   * Get menu for a specific outlet (only available items)
   */
  async getOutletMenu(outletId: string) {
    const menuItemOutlets = await this.prisma.menuItemOutlet.findMany({
      where: {
        outletId,
        isAvailable: true,
        menuItem: {
          isLive: true,
        },
      },
      include: {
        menuItem: {
          include: {
            brand: true,
            basePrep: {
              include: {
                station: true,
              },
            },
          },
        },
      },
    });

    return menuItemOutlets.map((mio) => ({
      id: mio.menuItem.id,
      sku: mio.menuItem.sku,
      name: mio.menuItem.name,
      brand: {
        id: mio.menuItem.brand.id,
        name: mio.menuItem.brand.name,
        code: mio.menuItem.brand.code,
      },
      basePrep: {
        id: mio.menuItem.basePrep.id,
        name: mio.menuItem.basePrep.name,
        station: {
          id: mio.menuItem.basePrep.station.id,
          name: mio.menuItem.basePrep.station.name,
        },
      },
      price: mio.price ?? mio.menuItem.priceOwnSite,
      priceApps: mio.menuItem.priceApps,
      prepTime: mio.menuItem.prepTime,
      packaging: mio.menuItem.packaging,
      isVeg: mio.menuItem.isVeg,
    }));
  }

  /**
   * Helper method to extract brand code from SKU
   */
  extractBrandCode(sku: string): string {
    // SKU format: "BO105", "WR124", "DE132"
    const match = sku.match(/^([A-Z]+)/);
    return match ? match[1] : '';
  }

  /**
   * Get all brands for an organization
   */
  async getBrands(organizationId: string) {
    return this.prisma.brand.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get all stations for an organization
   */
  async getStations(organizationId: string) {
    return this.prisma.station.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get all base preparations for an organization
   */
  async getBasePreps(organizationId: string) {
    return this.prisma.basePreparation.findMany({
      where: { organizationId },
      include: {
        station: true,
      },
      orderBy: { name: 'asc' },
    });
  }
}
