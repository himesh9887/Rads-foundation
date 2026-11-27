# API documentation

Authentication: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and `POST /api/auth/change-password`.

Protected administration: `GET /api/admin/dashboard` and generic authenticated resource routes under `/api/admin/*`.

Public: `POST /api/contact`, `GET /api/public/gallery`, and `GET /api/public/payment-config`.

All protected mutations require the CSRF value returned by the session endpoint.
