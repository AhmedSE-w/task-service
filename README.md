# Task Service

A generic project and task service for HudHud apps. Backend only, REST API under `/v1`.

## Run locally

Requires Docker.

```bash
docker compose up -d
```

On start, the service runs the migrations and the seeders. They add a client named `Portal` with the dev API key `portal-dev-key`, and 20 demo users such as `omar` (admin), `ali` (manager) and `ahmed` (worker). Their password is the value of `DEMO_USERS_PASSWORD`, which is `local-demo-password` in `docker-compose.yml`.

## Login

`POST /v1/login` with a username and a password returns a token (JWT) that works for 8 hours. Every other request sends it in the `Authorization: Bearer <token>` header. The service reads the user and the role only from this token.

After 5 wrong tries, a username has to wait 15 minutes, even with the right password. The tries are counted in the memory of the server, so a restart clears them. Users who are already logged in are not affected.

Two environment variables are required:

- `JWT_SECRET`: a random text of at least 32 characters that signs the tokens. Keep it secret.
- `DEMO_USERS_PASSWORD`: the password of the demo users. To change it, set a new value and start the service again.

## API docs

Open http://localhost:3000/docs, press **Authorize**, and set `ApiKey` to `portal-dev-key`. Then run `POST /v1/login`, copy the token, press **Authorize** again and set it as `Token`.

## Tests

Requires Node.js 24, pnpm and Docker. The tests start their own temporary PostgreSQL.

```bash
pnpm install
pnpm test
```
