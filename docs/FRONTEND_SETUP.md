# Frontend setup

Run the React/Vite app with hot reload:

```powershell
npm.cmd run dev:frontend
```

The Vite proxy sends same-origin `/api` calls to the local Worker at `http://localhost:3000`. Do not place server credentials in `frontend/.env.example` or use `VITE_` prefixes for secrets. Run `npm.cmd run build` before testing Worker static asset serving.
