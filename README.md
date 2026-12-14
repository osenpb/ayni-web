<p align="center">
  <img src="public/img/logo.png" alt="Ayni" width="220">
</p>

<h1 align="center">Ayni · Hotel reservations across Peru</h1>

<p align="center">
  Find a hotel on the coast, in the Andes or in the Amazon, see which dates are really free, and book it in three steps.
</p>

![Ayni home page: destination search and featured regions](docs/screenshots/home.jpg)

## Why Ayni

Booking a regional hotel often means messaging the property and waiting to hear whether the room is free. Ayni puts affiliated hotels in one place, with availability and price visible before you pay, and gives the hotel side a panel to see what was sold.

## For travelers

### Explore by destination

Browse 10 destinations and 50 hotels, filter by coast, highlands or jungle, or pick a region straight from the map.

| Interactive map | Destinations |
| --- | --- |
| ![Map of Peru with the number of hotels per destination](docs/screenshots/mapa.jpg) | ![Destination cards with coast, highlands and jungle filters](docs/screenshots/departamentos.jpg) |

![Hotels in Lima with their starting price per night](docs/screenshots/hoteles.jpg)

### Book knowing what you will pay

The calendar blocks dates with no rooms left. Choose your stay, add one or more rooms and the total updates before you continue to payment with Mercado Pago. An approved payment confirms the booking.

![Booking screen with a selected date range, room and total](docs/screenshots/reservar.jpg)

### Manage your trips

See every booking and its status, filter by date, pay a pending one, change its dates or cancel it.

![My reservations list with confirmed and pending stays](docs/screenshots/mis-reservas.jpg)

## For the business

### Sales at a glance

Bookings and revenue per month, booking status and hotel coverage in one dashboard.

![Admin dashboard with totals and monthly charts](docs/screenshots/admin-dashboard.jpg)

### Day-to-day operations

Manage destinations, hotels, rooms, reservations and contact messages. When a hotel cancels a booking it must give a reason, and the guest is notified.

![Reservation management table in read-only demo mode](docs/screenshots/admin-reservas.jpg)

A read-only demo role can tour the panel without changing anything, with guests' personal data masked.

<sub>Screenshots use fictitious demo data.</sub>

## Video preview

https://github.com/user-attachments/assets/1b0d6227-b9ed-4354-9fe0-cc9b10fda8fe

## Run it locally

You need Node.js and a running [Ayni API](https://github.com/osenpb/ayni-api) on `http://localhost:8080`.

```bash
npm install
npm start      # http://localhost:4200
```

## Built with

Angular 20 · TypeScript · Tailwind CSS 4 · Leaflet · Chart.js · Lucide icons

---

© 2026 Ayni · Copyright by Osen
