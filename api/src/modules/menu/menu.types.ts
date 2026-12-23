export interface CreateMenuItemDto {
  sku: string;
  name: string;
  brandCode: string;
  basePrepNames: string[];
  priceOwnSite: number; // Integer paise (INR * 100)
  priceApps?: number | null; // Integer paise (INR * 100)
  prepTime: number; // Whole minutes (1..120)
  packagingCode?: string | null;
  isVeg: boolean;
  isLive: boolean;
}

export interface CreateBasePrepDto {
  name: string;
  stationName: string;
  batchSize?: string | null;
  holdingTime?: string | null;
  owner?: string | null;
  isVeg: boolean;
}

export interface CreateBrandDto {
  name: string;
  code: string;
  color?: string | null;
}

export interface CreatePackagingDto {
  brandCode: string;
  code: string;
  name: string;
}

export interface CreateStationDto {
  name: string;
}

export interface BasePrepSummaryResponse {
  id: string;
  name: string;
  isVeg: boolean;
  station: {
    id: string;
    name: string;
    normalizedName: string;
  };
}

export interface MenuItemResponse {
  id: string;
  sku: string;
  name: string;
  brand: {
    id: string;
    name: string;
    code: string;
    color: string | null;
  };
  basePreps: BasePrepSummaryResponse[];
  priceOwnSite: number; // Integer paise
  priceApps: number | null; // Integer paise
  prepTime: number; // Minutes
  packaging: {
    id: string;
    code: string;
    name: string;
  } | null;
  isVeg: boolean;
  isLive: boolean;
  isActive: boolean;
  outlets?: {
    outletId: string;
    outletName: string;
    price: number | null; // Integer paise override
    isAvailable: boolean;
  }[];
}

export interface OutletMenuItemResponse {
  id: string;
  sku: string;
  name: string;
  brand: {
    id: string;
    name: string;
    code: string;
    color: string | null;
  };
  basePreps: BasePrepSummaryResponse[];
  price: number; // Effective price in integer paise
  priceApps: number | null; // Integer paise
  prepTime: number; // Minutes
  packaging: {
    id: string;
    code: string;
    name: string;
  } | null;
  isVeg: boolean;
}
