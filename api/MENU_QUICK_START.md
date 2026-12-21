# Menu Backend - Quick Start Guide

## Overview
This guide will help you quickly set up and test the menu loading backend implementation.

## Prerequisites
- Docker and Docker Compose installed
- Node.js 22+ installed
- PostgreSQL running (via Docker)

## Step-by-Step Setup

### 1. Start the Database
```bash
# From project root
docker-compose up -d postgres redis
```

This starts:
- PostgreSQL on port 5432
- Redis on port 6379

### 2. Install Dependencies
```bash
cd api
npm install
```

### 3. Run Database Migrations
```bash
npx prisma migrate dev
```

This will:
- Create all tables (Organization, Outlet, Brand, Station, BasePreparation, MenuItem, MenuItemOutlet)
- Apply indexes and constraints
- Generate Prisma client

### 4. Seed the Menu Data
```bash
npm run seed:menu
```

Expected output:
```
🌱 Starting menu seed...
1️⃣ Creating organization...
✅ Organization: Bowlful Kitchens Pvt. Ltd.
2️⃣ Creating outlets...
✅ Outlets: HSR Layout, Whitefield
3️⃣ Creating brands...
✅ Created 3 brands: Bowlful, WrapStreet, Desi Dabba
4️⃣ Creating stations...
✅ Created 7 stations
5️⃣ Creating base preparations...
✅ Created 24 base preparations
6️⃣ Creating sample menu items...
✅ Created 3 menu items
✅ Menu seed completed successfully!
```

### 5. Start the API Server
```bash
npm run dev
```

Server starts on `http://localhost:3000`

## Testing the API

### Option 1: Using cURL

**Get all menu items:**
```bash
curl "http://localhost:3000/api/v1/menu/items?organizationId=bowlful-org-id"
```

**Get menu item by SKU:**
```bash
curl "http://localhost:3000/api/v1/menu/items/BO105"
```

**Get HSR outlet menu:**
```bash
curl "http://localhost:3000/api/v1/menu/outlets/hsr-outlet-id/menu"
```

**Get all brands:**
```bash
curl "http://localhost:3000/api/v1/menu/brands?organizationId=bowlful-org-id"
```

**Get all stations:**
```bash
curl "http://localhost:3000/api/v1/menu/stations?organizationId=bowlful-org-id"
```

### Option 2: Using VS Code REST Client

1. Install "REST Client" extension in VS Code
2. Open `api/test-menu-api.http`
3. Click "Send Request" above any request

### Option 3: Using Postman

Import these endpoints into Postman:

**Base URL:** `http://localhost:3000/api/v1/menu`

**GET Requests:**
- `/items?organizationId=bowlful-org-id`
- `/items/BO105`
- `/outlets/hsr-outlet-id/menu`
- `/brands?organizationId=bowlful-org-id`
- `/stations?organizationId=bowlful-org-id`
- `/base-preps?organizationId=bowlful-org-id`

## Sample Response

### GET /api/v1/menu/items/BO105

```json
{
  "success": true,
  "data": {
    "id": "uuid-here",
    "sku": "BO105",
    "name": "Chicken Biryani Bowl",
    "brand": {
      "id": "uuid-here",
      "name": "Bowlful",
      "code": "BO"
    },
    "basePrep": {
      "id": "uuid-here",
      "name": "Chicken biryani",
      "station": {
        "id": "uuid-here",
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
        "outletId": "hsr-outlet-id",
        "outletName": "HSR Layout",
        "isAvailable": true
      },
      {
        "outletId": "whitefield-outlet-id",
        "outletName": "Whitefield",
        "isAvailable": true
      }
    ]
  }
}
```

## Verify Database

### Using Prisma Studio
```bash
npx prisma studio
```

Opens a web interface at `http://localhost:5555` where you can:
- Browse all tables
- View seeded data
- Edit records visually

### Using psql
```bash
docker exec -it tableturn-kitchen-management-postgres-1 psql -U postgres -d tableturn
```

Then run queries:
```sql
-- Check all tables
\dt

-- Count records
SELECT 'Organizations' as table_name, COUNT(*) FROM "Organization"
UNION ALL
SELECT 'Outlets', COUNT(*) FROM "Outlet"
UNION ALL
SELECT 'Brands', COUNT(*) FROM "Brand"
UNION ALL
SELECT 'Stations', COUNT(*) FROM "Station"
UNION ALL
SELECT 'BasePreparations', COUNT(*) FROM "BasePreparation"
UNION ALL
SELECT 'MenuItems', COUNT(*) FROM "MenuItem"
UNION ALL
SELECT 'MenuItemOutlets', COUNT(*) FROM "MenuItemOutlet";

-- View menu items with brands and stations
SELECT 
  m.sku,
  m.name,
  b.name as brand,
  bp.name as base_prep,
  s.name as station,
  m."priceOwnSite",
  m."prepTime",
  m."isVeg",
  m."isLive"
FROM "MenuItem" m
JOIN "Brand" b ON m."brandId" = b.id
JOIN "BasePreparation" bp ON m."basePrepId" = bp.id
JOIN "Station" s ON bp."stationId" = s.id
ORDER BY m.sku;
```

## Troubleshooting

### Database Connection Error
```
Error: DATABASE_URL is not configured
```
**Solution:** Check `.env` file in `api/` folder has:
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/tableturn?schema=public"
```

### Migration Error
```
Error: Can't reach database server
```
**Solution:** Ensure PostgreSQL is running:
```bash
docker-compose ps
docker-compose up -d postgres
```

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::3000
```
**Solution:** Kill the process using port 3000:
```bash
lsof -ti:3000 | xargs kill -9
```

### Seed Already Run
The seed script is idempotent. Running it multiple times will:
- Update existing records
- Not create duplicates
- Safe to run after modifications

## What's Loaded

After seeding, you'll have:

**3 Menu Items:**
1. BO105 - Chicken Biryani Bowl (Bowlful)
2. WR124 - Kadai Chicken Wrap (WrapStreet)
3. DE132 - Rajma Chawal Dabba (Desi Dabba)

**3 Brands:**
- Bowlful (BO)
- WrapStreet (WR)
- Desi Dabba (DE)

**7 Stations:**
- Curry station
- Wok station
- Tawa station
- Biryani
- Grill
- Fryer
- Cold/Assembly

**24 Base Preparations:**
Including Butter chicken gravy, Rajma, Chole, Chicken biryani, etc.

**2 Outlets:**
- HSR Layout
- Whitefield

## Next Steps

1. ✅ Backend is complete and tested
2. Frontend team can start integration
3. Additional menu items can be added via POST endpoints
4. Outlet-specific pricing can be configured
5. Items can be marked available/unavailable per outlet

## API Documentation

For detailed API documentation, see:
- `api/src/modules/menu/README.md` - Full module documentation
- `api/src/modules/menu/DATA_MODEL.md` - Database schema and relationships
- `api/test-menu-api.http` - Example API requests

## Support

If you encounter issues:
1. Check the logs: `npm run dev` output
2. Verify database: `npx prisma studio`
3. Test with curl or REST client
4. Review error messages in the console

---

**Branch:** `feature/menu-loading`
**Status:** ✅ Ready for review and merge
