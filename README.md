# GRAMYA

Artisan Intelligence Platform for corporate orders, rural artisan production and fulfilment.

## Frontend

The React, JavaScript and Vite application lives in [`frontend/`](./frontend/). Its UI uses Material UI components alongside the existing GRAMYA design system and CSS.

```sh
cd frontend
npm install
npm run dev
```

Create a production build with `npm run build`. The interface uses synthetic demonstration data; it is not connected to a live ERP backend or AI service. Demo orders, artisan task updates and workflow approvals are stored in the browser's local storage.