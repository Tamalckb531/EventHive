# EventHive API

A REST backend for publishing community events and booking tickets. Organizers create and manage events, attendees browse and book them, and seat inventory is kept consistent under concurrent bookings.

**Live API:** https://event-hive-six.vercel.app <br>
**Interview video:**  https://drive.google.com/file/d/1UM67pwCz0phs87QHs1wzmov6nAxMsv7Q/view <br>

## Tech Stack

- Node.js, TypeScript (strict mode)
- Express 5
- PostgreSQL via the native `pg` driver (`Pool`), raw parameterized SQL, no ORM
- JWT (`jsonwebtoken`) and `bcrypt` for authentication
- Zod for request validation
- Hosted on Vercel, database on NeonDB

## Architecture

Feature-based modules with a layered flow: `route -> controller -> service -> repository`. Only the repository layer talks to the database. Errors are thrown as `AppError` instances and handled by a single error middleware, so unexpected failures never leak SQL or stack traces to the client.

```text
src/
├── app.ts
├── server.ts
├── config/          # environment variables
├── db/              # pg Pool and schema initialisation
├── middleware/      # auth (JWT + role check), error handler
├── utils/           # AppError, response helper, shared types
└── modules/
    ├── auth/
    ├── event/
    └── booking/
```

## Roles

| Role | Permissions |
| :--- | :--- |
| `attendee` | Browse events, book tickets, view and cancel own bookings |
| `organizer` | Everything an attendee can do (except booking their own events), plus create, update and delete their own events |


## Local Setup

**Prerequisites:** Node.js 22 or 24, and a PostgreSQL database (local or hosted, e.g. NeonDB).

```bash
git clone https://github.com/Tamalckb531/EventHive
cd EventHive
npm install
cp .env.example .env     # then fill in the values
npm run dev
```

On startup the app runs `schema.sql`, which creates the `users`, `events` and `bookings` tables if they do not exist. You can also run the file manually with `psql "$DATABASE_URL" -f schema.sql`.

### Environment variables

| Variable | Description | Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | Secret used to sign tokens | `a-long-random-string` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `PORT` | Port the server listens on | `8000` |


## API Reference

### Conventions

**Authentication.** Protected endpoints read the token from the `Authorization` header. Both formats are accepted:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

The JWT payload is `{ "id": <user id>, "role": "<role>" }`.

**Success response**

```json
{ "success": true, "message": "Operation description", "data": [] }
```

**Error response**

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

`errors` appears on validation failures. Other errors return only `success` and `message`.

**Status codes**

| Code | Meaning |
| :--- | :--- |
| `200` | Successful GET, PATCH, DELETE |
| `201` | Resource created |
| `400` | Validation failure, invalid id, insufficient seats, event already passed, deletion blocked by confirmed bookings |
| `401` | Missing, malformed, expired or invalid token |
| `403` | Wrong role, organizer booking own event, resource owned by another user |
| `404` | Resource not found |
| `409` | Duplicate email, booking already cancelled |
| `500` | Unexpected server error |

For endpoints with an `:id`, existence is checked first (`404`), then ownership (`403`).

### Endpoint summary

| # | Method | Path | Access |
| :-: | :--- | :--- | :--- |
| 1 | `POST` | `/auth/signup` | Public |
| 2 | `POST` | `/auth/login` | Public |
| 3 | `POST` | `/events` | Organizer |
| 4 | `GET` | `/events?search=` | Public |
| 5 | `GET` | `/events/:id` | Public |
| 6 | `PATCH` | `/events/:id` | Organizer (owner) |
| 7 | `DELETE` | `/events/:id` | Organizer (owner) |
| 8 | `POST` | `/bookings` | Attendee, Organizer |
| 9 | `GET` | `/bookings` | Any authenticated user |
| 10 | `PATCH` | `/bookings/:id/cancel` | Booking owner |

---

### Auth

#### 1. Sign up

`POST /api/v1/auth/signup`

`role` is optional (`attendee` or `organizer`) and defaults to `attendee`.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

`201 Created`

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: `400` validation, `409` email already registered.

#### 2. Log in

`POST /api/v1/auth/login`

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

`200 OK`

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
  }
}
```

Errors: `400` validation, `401` invalid email or password (same message for both).

---

### Events

All event responses use this shape (`price` is a string):

```json
{
  "id": 1,
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "available_seats": 50,
  "price": "1500.00",
  "organizer_id": 1,
  "created_at": "2026-11-15T10:30:00.000Z",
  "updated_at": "2026-11-15T10:30:00.000Z"
}
```

#### 3. Create event

`POST /api/v1/events` (organizer only)

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

`201 Created` with message `Event created successfully` and the event object as `data`. `organizer_id` is taken from the token, and `available_seats` starts equal to `total_seats`.

Errors: `400` validation, `401` missing or invalid token, `403` caller is not an organizer.

#### 4. List events

`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript`

`search` is optional and does a case-insensitive partial match on `title` or `description`. Results are ordered by `created_at`, newest first.

`200 OK` with message `Events retrieved successfully` and an array of event objects as `data`. An empty result returns `"data": []`.

#### 5. Get event

`GET /api/v1/events/:id`

`200 OK` with message `Event retrieved successfully`. The event object includes a nested `organizer`:

```json
{
  "id": 1,
  "title": "TypeScript Advanced Architecture",
  "...": "...",
  "organizer_id": 1,
  "organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" }
}
```

Errors: `400` invalid id, `404` event not found.

#### 6. Update event

`PATCH /api/v1/events/:id` (organizer who owns the event)

Send at least one of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`. Only the fields provided are changed.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

When `total_seats` changes, `available_seats = new_total_seats - confirmed_tickets_sold`. If that would be negative the request is rejected. Without `total_seats` in the body, `available_seats` is untouched. Changing `price` affects future bookings only.

`200 OK` with message `Event updated successfully` and the updated event as `data`.

Errors: `400` validation, empty body, or `total_seats` below tickets sold; `401`; `403` not the owner; `404` event not found.

#### 7. Delete event

`DELETE /api/v1/events/:id` (organizer who owns the event)

Deletion is blocked while the event has any `confirmed` booking. Remaining `cancelled` bookings are removed with the event (cascade).

`200 OK`

```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```

Errors: `400` event has confirmed bookings, `401`, `403` not the owner, `404` event not found.

---

### Bookings

#### 8. Book tickets

`POST /api/v1/bookings` (attendee or organizer)

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Rules, checked in order: event exists (`404`), caller is not the event's organizer (`403`), event date has not passed (`400`), enough seats available (`400`). The total is `event.price * tickets_booked`, and the seat decrement and booking insert happen in one transaction.

`201 Created`

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

Errors: `400` validation, insufficient seats, or event already passed; `401`; `403` organizer booking own event; `404` event not found.

#### 9. My bookings

`GET /api/v1/bookings`

Returns only the caller's bookings, newest first.

`200 OK`

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

An empty list returns `"data": []`. Error: `401`.

#### 10. Cancel booking

`PATCH /api/v1/bookings/:id/cancel` (booking owner)

Rules, checked in order: booking exists (`404`), caller owns it (`403`), not already cancelled (`409`), event has not started (`400`). The booking is marked `cancelled` and its tickets are returned to the event's `available_seats`.

`200 OK` with message `Booking cancelled successfully` and the booking (`status: "cancelled"`) as `data`.

Errors: `400` invalid id or event already passed, `401`, `403` booking belongs to another user, `404` booking not found, `409` already cancelled.

---

## Database

Defined in [`schema.sql`](./schema.sql): `users`, `events`, `bookings`.

- `users.email` is unique; `role` is restricted to `attendee` or `organizer`.
- `events`: `total_seats > 0`, `0 <= available_seats <= total_seats`, `price >= 0`, `organizer_id` references `users`.
- `bookings`: `tickets_booked > 0`, `status` is `confirmed` or `cancelled`, `event_id` references `events` with `ON DELETE CASCADE`.