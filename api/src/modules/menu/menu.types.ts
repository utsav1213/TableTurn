export interface MenuItemData {
  sku: string;
  name: string;
  brand: string;
  basePrep: string;
  station: string;
  priceOwnSite: number;
  priceApps?: number;
  prepTime: number;
  packaging?: string;
  vegNv: string;
  isLive: boolean;
}

export interface BasePrepData {
  name: string;
  station: string;
  batchSize?: string;
  holdingTime?: string;
  owner?: string;
}

export interface CreateMenuItemDto {
  sku: string;
  name: string;
  brandCode: string;
  basePrepName: string;
  priceOwnSite: number;
  priceApps?: number;
  prepTime: number;
  packaging?: string;
  isVeg: boolean;
  isLive: boolean;
  organizationId: string;
}

export interface CreateBasePrepDto {
  name: string;
  stationName: string;
  batchSize?: string;
  holdingTime?: string;
  owner?: string;
  isVeg: boolean;
  organizationId: string;
}

export interface CreateBrandDto {
  name: string;
  code: string;
  color?: string;
  organizationId: string;
}

export interface CreateStationDto {
  name: string;
  organizationId: string;
}

export interface MenuItemResponse {
  id: string;
  sku: string;
  name: string;
  brand: {
    id: string;
    name: string;
    code: string;
  };
  basePrep: {
    id: string;
    name: string;
    station: {
      id: string;
      name: string;
    };
  };
  priceOwnSite: number;
  priceApps?: number;
  prepTime: number;
  packaging?: string;
  isVeg: boolean;
  isLive: boolean;
  outlets?: {
    outletId: string;
    outletName: string;
    price?: number;
    isAvailable: boolean;
  }[];
}
