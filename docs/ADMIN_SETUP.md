# Admin setup

The first administrator is created only by `npm.cmd run seed:admin`; there is no public registration endpoint. Admin login uses an HttpOnly server session cookie. Admin API endpoints require a valid session and CSRF token for state-changing requests.
