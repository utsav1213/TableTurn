# API contract: first slice

**Status:** Draft v0.1, 23 December 2026. Needs agreement from backend and frontend.
**Source:** BRD v1.0 and Design Document v1.2. Existing code must be changed to match this file, not the other way round.
**The rest of the system:** [SYSTEM_SPEC.md](./SYSTEM_SPEC.md)
**Covers:** staff login, the Bowlful menu at HSR Layout, one website order, and the Curry station screen.

This is the agreement between frontend and backend. The frontend sends exactly what is written here, and the backend returns exactly what is written here. To change something, update this file in a pull request that both sides approve.

## 1. The whole flow

```
GUEST PAGE                      BACKEND                         CURRY SCREEN
                                                                POST /auth/login
GET /outlets/{id}/menu    →     sends dishes
guest chooses dishes
POST /orders              →     checks dishes, works out
                                total, time and code,
                                saves order and ticket   →      "ticket.created" event
shows code and time       ←     returns the order               shows the ticket
                                                         ←      POST /kitchen/tickets/{id}/ready
GET /orders/{id}          →     returns new status
```

| Screen | Uses |
|---|---|
| Staff login | 4.1, 4.2 |
| Guest menu and cart | 4.3 |
| Checkout | 4.4 |
| Order confirmation | 4.5 |
| Curry station | 4.6, 4.7, 4.8 |

| No. | Address | Login needed | Status |
|---|---|---|---|
| 4.1 | `POST /auth/login` | No | To build, **owner not decided** |
| 4.2 | `POST /auth/refresh`, `POST /auth/logout` | Refresh cookie | To build, **owner not decided** |
| 4.3 | `GET /outlets/{id}/menu` | No | Draft code on `feature/menu-loading`; must be changed to match this file |
| 4.4 | `POST /orders` | No, for website orders | **Built and tested**, not yet merged |
| 4.5 | `GET /orders/{id}` | Staff token or order token | **Built and tested**, not yet merged |
| 4.6 | `GET /kitchen/tickets?station=` | Staff | **Built and tested**, not yet merged |
| 4.7 | `POST /kitchen/tickets/{id}/ready` | Staff | **Built and tested**, not yet merged |
| 4.8 | Live event `ticket.created` | Staff | **Built and tested**, not yet merged |

## 2. Rules for every request

- **Base address:** `http://localhost:4000/api/v1`
- **Format:** JSON, with names in `camelCase`
- **Money:** whole paise. `16900` means ₹169. Frontend shows `price / 100`.
- **Time:** UTC, such as `2026-12-23T14:45:00.000Z`. Frontend shows it in India time.
- **IDs:** plain text. Do not guess their format.
- **Staff requests** send `Authorization: Bearer <accessToken>`.
- **The frontend never sends** a price, total, promised time or company ID. The server works these out.

**Success:**

```json
{ "success": true, "data": {} }
```

Lists also include `"count"`.

**Error:**

```json
{ "error": "DISH_NOT_AVAILABLE", "message": "Some dishes are not available now", "details": {} }
```

Frontend code checks `error`, not `message`, because the message text can change. `details` is optional.

| HTTP code | Meaning | Frontend does |
|---|---|---|
| 400 | Wrong or missing data | Show the message |
| 401 | Not logged in, or token expired | Refresh once, then go to login |
| 403 | Logged in, but this role is not allowed | Show "not allowed" |
| 404 | Does not exist, or belongs to another company | Show "not found" |
| 409 | Conflicts with the current state | Reload the data |
| 422 | Breaks a business rule | Show the message |
| 429 | Too many attempts | Ask the user to wait |
| 500 | Server problem | Show "try again" |

## 3. Fixed values

- **Station:** `CURRY` `WOK` `TAWA` `BIRYANI` `GRILL` `FRY` `COLD`
- **Role:** `ADMINISTRATOR` `HEAD_CHEF` `SHIFT_LEAD` `STATION` `ORDER_DESK` `PACKER` `VIEWER`
- **Order status:** `PLACED` `ACCEPTED` `PREPARING` `READY_TO_PACK` `PACKED` `HANDED_OVER` `CANCELLED`
- **Ticket status:** `OPEN` `READY`
- **Order source:** `WEBSITE` only in this slice

## 4. Addresses

### 4.1 `POST /auth/login`

Request:

```json
{ "loginId": "curry.hsr", "password": "..." }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "expiresInSeconds": 900,
    "user": {
      "id": "user-1",
      "name": "Curry Station",
      "role": "STATION",
      "allOutlets": false,
      "outletId": "hsr-outlet-id",
      "station": "CURRY"
    }
  }
}
```

The server also sets a 12-hour refresh cookie that JavaScript cannot read. For Administrator and Head Chef, `allOutlets` is `true` and `outletId` is `null`.

Errors: `401 INVALID_CREDENTIALS`, `429 TOO_MANY_ATTEMPTS` (5 wrong attempts, wait 5 minutes)

### 4.2 `POST /auth/refresh` and `POST /auth/logout`

No body. The browser sends the cookie, so the frontend uses `credentials: "include"`.

- Refresh returns a new `accessToken` and `expiresInSeconds`.
- Logout ends the session on the server and returns `204` with no body.

### 4.3 `GET /outlets/{outletId}/menu?brand=BO`

Returns only what is on sale at this kitchen now. `brand` is the brand code.

Response `200`:

```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": "dish-111",
      "sku": "BO111",
      "name": "Dal Khichdi Bowl",
      "brand": { "id": "brand-bo", "name": "Bowlful", "code": "BO", "color": "#FF6B35" },
      "price": 16900,
      "prepMinutes": 12,
      "isVeg": true
    }
  ]
}
```

- A dish is on sale when it is switched on, its brand is not stopped today at this kitchen, and none of its bases is sold out at this kitchen.
- `price` is the own-site price, including GST.
- Guests do not receive app prices, packaging or bases, because they do not need them.
- An empty list is a normal answer. Show "Nothing available right now".
- The brand colour here is only an example. The client must confirm the real ones.

Error: `404 NOT_FOUND` for an unknown kitchen or brand

### 4.4 `POST /orders`

Request:

```json
{
  "outletId": "hsr-outlet-id",
  "brandId": "brand-bo",
  "source": "WEBSITE",
  "lines": [{ "dishId": "dish-111", "quantity": 2 }]
}
```

- `dishId` is the `id` from the menu, not the SKU.
- `quantity` is a whole number from 1 to 100. Each dish appears once in `lines`, with at most 50 dishes.
- All dishes must belong to the one brand.

Response `201`:

```json
{
  "success": true,
  "data": {
    "id": "order-1",
    "orderNumber": 101,
    "outletId": "hsr-outlet-id",
    "brand": { "id": "brand-bo", "name": "Bowlful", "code": "BO", "color": "#FF6B35" },
    "source": "WEBSITE",
    "status": "PLACED",
    "placedAt": "2026-12-23T14:30:00.000Z",
    "promisedAt": "2026-12-23T14:45:00.000Z",
    "lines": [
      {
        "id": "line-1",
        "dishId": "dish-111",
        "name": "Dal Khichdi Bowl",
        "isVeg": true,
        "quantity": 2,
        "unitPrice": 16900,
        "lineTotal": 33800
      }
    ],
    "total": 33800,
    "handoverCode": "4827",
    "orderToken": "long-random-text"
  }
}
```

- `orderNumber` is the short number to show people. Use `id` in addresses.
- `promisedAt` = time placed + longest prep time + 3 minutes.
- `handoverCode` is **text**, because a code can start with 0, such as `"0427"`.
- `orderToken` is returned only here. The guest page keeps it to open the order again.
- Disable the "Place order" button while waiting, so a double tap does not create two orders.

| Error | When |
|---|---|
| `400 VALIDATION_ERROR` | Empty order or wrong quantity |
| `404 NOT_FOUND` | Unknown kitchen, brand or dish |
| `409 DISH_NOT_AVAILABLE` | A dish went off sale; `details.dishIds` lists which |
| `422 MIXED_BRANDS` | A dish belongs to another brand |

### 4.5 `GET /orders/{id}`

Guest sends the header `X-Order-Token: <orderToken>`. Staff send their normal `Authorization` header.

Response `200`: the same `data` as 4.4, with the current `status` and without `orderToken`. `handoverCode` is included only for the guest.

Errors: `404 NOT_FOUND`, also for a wrong token; `401` when no token is sent

### 4.6 `GET /kitchen/tickets?station=CURRY`

Returns open tickets for the user's own kitchen, earliest `promisedAt` first. Administrator and Head Chef also send `&outletId=`.

Response `200`:

```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": "ticket-1",
      "orderId": "order-1",
      "orderNumber": 101,
      "station": "CURRY",
      "status": "OPEN",
      "brand": { "id": "brand-bo", "name": "Bowlful", "code": "BO", "color": "#FF6B35" },
      "placedAt": "2026-12-23T14:30:00.000Z",
      "promisedAt": "2026-12-23T14:45:00.000Z",
      "readyAt": null,
      "parts": [
        {
          "id": "part-1",
          "basePrepId": "base-dal-khichdi",
          "baseName": "Dal khichdi",
          "dishName": "Dal Khichdi Bowl",
          "quantity": 2
        }
      ]
    }
  ]
}
```

- The screen groups parts by `basePrepId`, across all tickets.
- **Amber:** 5 minutes or less before `promisedAt`. **Red:** after `promisedAt`. The screen works this out itself, so colours change without a new request.

Errors: `400` unknown station, `400 OUTLET_REQUIRED` when Administrator or Head Chef sends no `outletId`, `401`, `403` another station's screen, `404` another kitchen

### 4.7 `POST /kitchen/tickets/{id}/ready`

No body. Response `200`:

```json
{
  "success": true,
  "data": {
    "id": "ticket-1",
    "status": "READY",
    "readyAt": "2026-12-23T14:41:00.000Z",
    "orderId": "order-1",
    "orderStatus": "READY_TO_PACK"
  }
}
```

`orderStatus` becomes `READY_TO_PACK` only when every ticket of the order is ready. If the order was not yet moved to `ACCEPTED` or `PREPARING`, the server first records those steps in the history, so no step is skipped. Sending the same request twice returns the same result.

Allowed roles: Station (own station), Shift Lead, Head Chef.

Errors: `401`, `403`, `404`, `409 ORDER_CANCELLED`

### 4.8 Live tickets (Socket.io)

```ts
const socket = io("http://localhost:4000", {
  auth: (send) => send({ token: getAccessToken() }),  // a function, so a fresh token is used each time
});

socket.on("connect", loadTickets);        // 4.6, also runs after Wi-Fi returns
socket.on("ticket.created", addTicket);   // one ticket, same shape as 4.6
socket.on("ticket.ready", removeTicket);  // { "id": "ticket-1" }
```

- The server uses the token to send only that kitchen's and station's tickets.
- When the token expires, the server drops the connection. The screen reconnects by itself, so refresh the token before it expires.
- Shift Lead, Head Chef and Administrator also send `station`. Head Chef and Administrator also send `outletId`.
- A refused connection gives `connect_error` with the error code as its message, such as `UNAUTHORIZED`.
- If a ticket with the same `id` is already on the screen, replace it. Do not show it twice.

## 5. How both sides work at the same time

**Frontend does not wait for the backend.** Copy the JSON examples above into mock files and build the screens with them. When a real address is ready, replace the mock.

**Backend does not wait for the frontend.** Send the example requests from a `.http` file and check that the answers match this document.

**Connecting locally:** in `web/vite.config.ts`, add this inside `defineConfig({ ... })`, then call `/api/v1/...` from the frontend:

```ts
server: { proxy: { "/api": "http://localhost:4000" } }
```

**Suggested connection order:** menu → place order → login → tickets → live updates. Connect each one as soon as it is ready, not all at the end.

**First slice is done when** a guest orders a Dal Khichdi Bowl on the website and it appears on the logged-in Curry screen within 2 seconds.

**Testing before login exists:** in the `api` folder, `npm run seed:slice` adds the test dish and prints its IDs, and `npm run dev:token` prints a Curry screen token. The login API must create its tokens with `signAccessToken()` from `api/src/lib/auth.ts`.

## 6. To agree before building

| No. | Question | Suggestion | Who |
|---|---|---|---|
| 1 | Who builds login? | Decide today | Team |
| 2 | LogicVeda tests the fixed addresses automatically. What exact field names does it send and expect? | Ask for a sample; it may change this document | Mentor |
| 3 | Do we collect the guest's name, phone and address? The design has no fields for them, but these are delivery orders | Ask before adding | Client |
| 4 | Is `orderToken` fine for guests viewing their order? | Yes | Team |
| 5 | Who moves an order to `ACCEPTED` and `PREPARING`? The design lists these steps but not who does them | Order Desk or Shift Lead can; otherwise the server records them (4.7) | Team |
| 6 | How does a guest get HSR or Whitefield? | HSR only in this slice; ask for later | Client |

**Agreed by:** Backend: ________  Frontend: ________  Date: ________
