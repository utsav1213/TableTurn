# Menu Module

This module handles the menu management for the TableTurn kitchen management system. It manages brands, stations, base preparations, and menu items with their relationships.

## Features

- **Multi-brand support**: Bowlful, WrapStreet, and Desi Dabba
- **Station management**: Different cooking stations (Curry, Wok, Grill, Fry, etc.)
- **Base preparations**: Shared ingredients/preparations across dishes
- **Menu items**: Dishes with pricing, prep time, and packaging info
- **Outlet-specific menus**: Each outlet can have customized pricing

## Database Schema

### Models

1. **Brand** - Restaurant brands (Bowlful, WrapStreet, Desi Dabba)
2. **Station** - Kitchen stations (Curry, Wok, Grill, Fry, Tawa, Biryani, Cold)
3. **BasePreparation** - Shared base preparations (Butter chicken gravy, Rajma, etc.)
4. **MenuItem** - Actual dishes with SKU, prices, and prep time
5. **Outlet** - Physical kitchen locations
6. **MenuItemOutlet** - Junction table for outlet-specific menu items and pricing

## API Endpoints

### Menu Items

- `GET /api/v1/menu/items?organizationId=<id>` - Get all menu items
- `GET /api/v1/menu/items/:sku` - Get a specific menu item by SKU
- `POST /api/v1/menu/items` - Create a new menu item

### Brands

- `GET /api/v1/menu/brands?organizationId=<id>` - Get all brands
- `POST /api/v1/menu/brands` - Create a new brand

### Stations

- `GET /api/v1/menu/stations?organizationId=<id>` - Get all stations
- `POST /api/v1/menu/stations` - Create a new station

### Base Preparations

- `GET /api/v1/menu/base-preps?organizationId=<id>` - Get all base preparations
- `POST /api/v1/menu/base-preps` - Create a new base preparation

### Outlet Menu

- `GET /api/v1/menu/outlets/:outletId/menu` - Get menu for a specific outlet
- `POST /api/v1/menu/items/:menuItemId/outlets/:outletId` - Assign menu item to outlet

## Usage

### Seeding the Database

To seed the database with sample menu data:

```bash
npm run seed:menu
```

This will create:
- 1 Organization (Bowlful Kitchens Pvt. Ltd.)
- 2 Outlets (HSR Layout, Whitefield)
- 3 Brands (Bowlful, WrapStreet, Desi Dabba)
- 7 Stations
- 24 Base Preparations
- 3 Sample Menu Items

### Example: Get Menu Item

```bash
curl http://localhost:3000/api/v1/menu/items/BO105
```

Response:
```json
{
  "success": true,
  "data": {
    "id": "...",
    "sku": "BO105",
    "name": "Chicken Biryani Bowl",
    "brand": {
      "id": "...",
      "name": "Bowlful",
      "code": "BO"
    },
    "basePrep": {
      "id": "...",
      "name": "Chicken biryani",
      "station": {
        "id": "...",
        "name": "Biryani"
      }
    },
    "priceOwnSite": 269,
    "priceApps": 282,
    "prepTime": 12,
    "packaging": "bowl 750ml",
    "isVeg": false,
    "isLive": true,
    "outlets": [
      {
        "outletId": "...",
        "outletName": "HSR Layout",
        "isAvailable": true
      }
    ]
  }
}
```

### Example: Create Menu Item

```bash
curl -X POST http://localhost:3000/api/v1/menu/items \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "BO102",
    "name": "Paneer Makhani Rice Bowl",
    "brandCode": "BO",
    "basePrepName": "Makhani gravy",
    "priceOwnSite": 229,
    "priceApps": 239,
    "prepTime": 12,
    "packaging": "BWL750",
    "isVeg": true,
    "isLive": true,
    "organizationId": "bowlful-org-id"
  }'
```

### Example: Get Outlet Menu

```bash
curl http://localhost:3000/api/v1/menu/outlets/hsr-outlet-id/menu
```

This returns only the menu items that are:
- Available at the specified outlet
- Marked as live (isLive = true)
- With outlet-specific pricing if configured

## Business Logic

### Veg/Non-Veg Validation

A dish is considered vegetarian only if ALL its base preparations are vegetarian. This is enforced in the business logic.

### Station Normalization

Station names are normalized to handle variations:
- "Curry", "CURRY", "Curry station" → all normalized to "CURRY"
- This ensures consistent matching when creating base preparations

### Prep Time Parsing

The system handles various prep time formats:
- `12` → 12 minutes
- `"12 min"` → 12 minutes
- `"0:12"` → 12 minutes
- `"10-12"` → 12 minutes (takes the max)

### Price Structure

- **priceOwnSite**: Price on the restaurant's own website (includes GST)
- **priceApps**: Price on delivery apps (includes app commission)
- **MenuItemOutlet.price**: Outlet-specific price override (optional)

## Sample Data

The seed includes these three sample menu items as specified in the task:

1. **BO105 - Chicken Biryani Bowl** (Bowlful)
   - Base: Chicken biryani
   - Station: Biryani
   - Price: ₹269 (own site), ₹282 (apps)
   - Live: Yes

2. **WR124 - Kadai Chicken Wrap** (WrapStreet)
   - Base: Kadai masala
   - Station: Curry station
   - Price: ₹209 (own site), ₹219 (apps)
   - Live: Yes

3. **DE132 - Rajma Chawal Dabba** (Desi Dabba)
   - Base: Rajma
   - Station: Curry station
   - Price: ₹179 (own site), ₹188 (apps)
   - Live: No

## Task Completion

✅ Menu Item table added to Prisma schema with:
- name
- station (via basePrep relationship)
- outlet prices (via MenuItemOutlet junction table)
- All additional fields (SKU, brand, prep time, packaging, veg/non-veg, etc.)

✅ Three sample items loaded from client's menu file

✅ Each item linked to correct kitchen station

✅ Backend API endpoints created for all CRUD operations

✅ Outlet-specific pricing support
