# Menu Module Data Model

## Entity Relationship Diagram

```
┌──────────────────┐
│  Organization    │
│  ──────────────  │
│  id              │◄─────────────────┐
│  name            │                  │
│  createdAt       │                  │
│  updatedAt       │                  │
└──────────────────┘                  │
         │                            │
         │                            │
         │ 1:N                        │ N:1
         │                            │
         ▼                            │
┌──────────────────┐          ┌──────────────────┐
│     Outlet       │          │      Brand       │
│  ──────────────  │          │  ──────────────  │
│  id              │          │  id              │
│  name            │          │  name            │
│  location        │          │  code (BO/WR/DE) │
│  organizationId  │          │  color           │
│  isActive        │          │  organizationId  │
└──────────────────┘          │  isActive        │
         │                    └──────────────────┘
         │                             │
         │                             │
         │ 1:N                         │ 1:N
         │                             │
         │                             ▼
         │                    ┌──────────────────┐
         │                    │    MenuItem      │
         │                    │  ──────────────  │
         │                    │  id              │
         │                    │  sku (unique)    │
         │              ┌────►│  name            │
         │              │     │  brandId         │
         │              │     │  basePrepId      │
         │              │     │  priceOwnSite    │
         │              │     │  priceApps       │
         │              │     │  prepTime        │
         │              │     │  packaging       │
         │              │     │  isVeg           │
         │              │     │  isLive          │
         │              │     │  organizationId  │
         │              │     └──────────────────┘
         │              │              │
         │              │              │
         │              │ N:1          │ 1:N
         │              │              │
         │              │              ▼
         │              │     ┌──────────────────┐
         │              │     │ MenuItemOutlet   │
         │              │     │  ──────────────  │
         │              │     │  id              │
         │              └─────┤  menuItemId      │
         │                    │  outletId        ├──┐
         │                    │  price (override)│  │
         │                    │  isAvailable     │  │
         │                    └──────────────────┘  │
         └────────────────────────────────────────┘
                                                   N:1


┌──────────────────┐
│     Station      │
│  ──────────────  │
│  id              │
│  name            │
│  normalizedName  │◄──────┐
│  organizationId  │       │
│  isActive        │       │
└──────────────────┘       │
         │                 │
         │                 │
         │ 1:N             │ N:1
         │                 │
         ▼                 │
┌──────────────────┐       │
│ BasePreparation  │       │
│  ──────────────  │       │
│  id              │       │
│  name            │       │
│  stationId       │───────┘
│  batchSize       │
│  holdingTime     │
│  owner           │
│  isVeg           │
│  organizationId  │
└──────────────────┘
         │
         │
         │ 1:N
         │
         ▼
   (MenuItem.basePrepId)
```

## Key Relationships

### Organization → Brand (1:N)
- One organization can have multiple brands
- Brands belong to exactly one organization

### Organization → Outlet (1:N)
- One organization can have multiple outlets/kitchens
- Outlets belong to exactly one organization

### Organization → Station (1:N)
- Stations are defined per organization
- Same organization can have multiple stations

### Organization → BasePreparation (1:N)
- Base preparations belong to an organization
- Shared across all outlets of the organization

### Station → BasePreparation (1:N)
- Each base preparation is made at one station
- One station can have many base preparations

### BasePreparation → MenuItem (1:N)
- Each menu item uses one primary base preparation
- One base prep can be used in many menu items

### Brand → MenuItem (1:N)
- Each menu item belongs to one brand
- One brand has many menu items

### MenuItem ↔ Outlet (N:N via MenuItemOutlet)
- Menu items can be available at multiple outlets
- Outlets can have many menu items
- Junction table allows outlet-specific pricing

## Business Rules

### 1. Veg/Non-Veg Validation
```
MenuItem.isVeg = true 
  ONLY IF 
BasePreparation.isVeg = true
```
A dish can only be marked vegetarian if its base preparation is vegetarian.

### 2. Station Normalization
```
Input: "Curry", "CURRY", "Curry station"
Normalized: "CURRY"
```
Station names are normalized to handle variations in the client data.

### 3. Price Hierarchy
```
Final Price = MenuItemOutlet.price ?? MenuItem.priceOwnSite
```
Outlet-specific price overrides the item's default price if set.

### 4. Menu Availability
```
Show in outlet menu IF:
  - MenuItem.isLive = true
  - MenuItemOutlet.isAvailable = true
  - MenuItemOutlet exists for this outlet
```

### 5. Multi-tenancy
```
All queries filtered by organizationId
```
Data isolation ensures different restaurant companies cannot see each other's data.

## Sample Data Flow

### Creating a Menu Item

1. **Create Brand** (if not exists)
   ```
   Brand: Bowlful (code: BO)
   ```

2. **Create Station** (if not exists)
   ```
   Station: Biryani (normalized: BIRYANI)
   ```

3. **Create Base Preparation**
   ```
   BasePrep: Chicken biryani
   Station: Biryani
   isVeg: false
   ```

4. **Create Menu Item**
   ```
   MenuItem: Chicken Biryani Bowl
   SKU: BO105
   Brand: Bowlful
   BasePrep: Chicken biryani (links to Biryani station)
   Price: ₹269 (own site), ₹282 (apps)
   isVeg: false (must match basePrep)
   ```

5. **Assign to Outlets**
   ```
   MenuItemOutlet:
     - HSR Layout (default price)
     - Whitefield (custom price: ₹275)
   ```

### Querying Outlet Menu

```sql
SELECT MenuItem.*
FROM MenuItem
JOIN MenuItemOutlet ON MenuItem.id = MenuItemOutlet.menuItemId
WHERE MenuItemOutlet.outletId = 'hsr-outlet-id'
  AND MenuItem.isLive = true
  AND MenuItemOutlet.isAvailable = true
```

Returns:
- All live menu items
- Available at HSR outlet
- With outlet-specific or default pricing
- Includes brand, base prep, and station details

## Indexes for Performance

```prisma
@@index([organizationId])        // Filter by org
@@index([brandId])                // Filter by brand
@@index([basePrepId])             // Join to base prep
@@index([isLive])                 // Filter active items
@@index([outletId])               // Outlet menu queries
@@unique([sku])                   // Fast SKU lookup
@@unique([organizationId, name])  // Prevent duplicates
```

## Data Size Estimates

For Bowlful Kitchens:
- Organizations: 1
- Outlets: 2
- Brands: 3
- Stations: 7
- Base Preparations: 24
- Menu Items: ~40 (from Excel file)
- MenuItemOutlet: ~80 (40 items × 2 outlets)

**Total Records:** ~160 rows across all tables
