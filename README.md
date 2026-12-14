# Study Tracker

A small application for organising study work: a **course** (for example "Web Programming") groups **tasks**, and every task has a status: `todo`, `doing` or `done`.

| Part | Technology |
| --- | --- |
| `client/` | React 19 (function components, hooks, React Router), built with Vite, served by **nginx** |
| `server/` | Node.js 26 LTS, **Express 5**, **Mongoose 9**, ES modules |
| database | official **`mongo`** image with authentication and a named volume |
| orchestration | **Docker Compose** (`compose.yaml`) |

Only nginx publishes a port. The browser talks to nginx; nginx serves the React build and forwards `/api/...` to the API; the API talks to MongoDB over the Compose network.

```
browser ──► nginx :80 (published as ${WEB_PORT}) ──/api/──► api :3000 ──► mongo :27017
                 └── React build (index.html fallback)
```

---

## 1. Run the whole stack from a clean clone

Requirements: Docker Engine with the Compose plugin.

```bash
git clone https://github.com/windium/study-tracker.git
cd study-tracker
cp .env.example .env
# edit .env and set real values (see the table below)
docker compose up -d --build
docker compose exec api node seed.js      # optional: sample courses and tasks
```

Then open **http://localhost:8080** (or `http://<server-ip>:<WEB_PORT>`).

Variables in the root `.env` (read by Compose; the file is never committed):

| Variable | Required | Meaning |
| --- | --- | --- |
| `WEB_PORT` | no (default `8080`) | host port published by nginx |
| `MONGO_ROOT_USER` | **yes** | MongoDB root user, created on the first start |
| `MONGO_ROOT_PASSWORD` | **yes** | its password. Use letters and digits only (for example `openssl rand -hex 24`), because it is placed inside the connection string |
| `MONGO_DB` | no (default `study-tracker`) | database used by the API |
| `NODE_ENV` | no (default `production`) | API environment |

Compose stops with a clear message if `MONGO_ROOT_USER` or `MONGO_ROOT_PASSWORD` is missing (`${VAR:?message}`).

The seed script can be run as often as you like: it upserts by course code and by course + title, so it never creates duplicates.

Useful commands:

```bash
docker compose ps                 # state of the three services
docker compose logs -f api        # API logs (the full error of every 500 is logged here)
docker compose down               # stop and remove the containers, keep the data
docker compose down -v            # ... and also delete the database volume
```

## 2. Run the server and the client without Docker (development)

You need Node.js 24+ and a MongoDB you can reach (local install, or any MongoDB with a user).

**API** (port 3000):

```bash
cd server
cp .env.example .env              # set MONGODB_URI (required); PORT defaults to 3000
npm install
npm run dev                       # node --env-file=.env --watch server.js
npm run seed                      # optional sample data
```

**Client** (port 5173):

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server **proxies `/api` to `http://localhost:3000`** (`client/vite.config.js`), so the React code only uses relative URLs such as `/api/tasks`, exactly like in production behind nginx. Refreshing `/courses/<id>` works in development because the Vite dev server answers unknown paths with `index.html`.

### Why Node's `--env-file` and not `dotenv`

I load `server/.env` with Node's built-in `--env-file` option (in the `dev` and `seed` npm scripts). It has been part of Node since version 20.6, so it needs no extra dependency and no `import 'dotenv/config'` line in the code. It is also only used in development: the production command is plain `node server.js`, and in Compose the variables come from the `environment:` section, so the image never needs (or contains) a `.env` file.

## 3. File organisation

```
study-tracker/
├─ compose.yaml            three services: nginx, api, mongo; one named volume
├─ .env.example            every Compose variable with a placeholder
├─ server/
│  ├─ config.js            the ONLY file reading process.env: reads once, converts, validates, freezes
│  ├─ db.js                connect to MongoDB with retries; disconnect
│  ├─ app.js               builds the Express app: JSON parser, routers, notFound, errorHandler (last)
│  ├─ server.js            connects to the DB, then listens on 0.0.0.0:PORT; graceful shutdown
│  ├─ seed.js              idempotent sample data
│  ├─ models/
│  │  ├─ toJSON.js         shared toJSON options: _id → id, no __v
│  │  ├─ Course.js         name (2–80), code (upper case, unique index), timestamps
│  │  └─ Task.js           title (1–120), course ref, status enum, dueDate, timestamps
│  ├─ routes/
│  │  ├─ courses.js        /api/courses CRUD; 409 when deleting a course that still has tasks
│  │  └─ tasks.js          /api/tasks CRUD; status/course filters, page/limit pagination
│  ├─ middleware/
│  │  ├─ HttpError.js      error class with status, message and optional details
│  │  ├─ notFound.js       every unmatched URL → HttpError(404, "Cannot GET /api/...")
│  │  └─ errorHandler.js   the single error handler: maps every error to { error: { status, message, details? } }
│  ├─ utils/pick.js        keeps only allowed body fields (id, createdAt, updatedAt are ignored)
│  ├─ Dockerfile           pinned Node LTS, npm ci --omit=dev, non-root "node" user
│  └─ .dockerignore / .env.example
└─ client/
   ├─ src/api/             request.js (fetch wrapper, throws the server's error.message), courses.js, tasks.js
   ├─ src/hooks/           useTasks (loading, actions, immutable updates), useCourses, usePageParams (filters in the URL)
   ├─ src/components/      Layout, TaskForm, TaskList, CourseForm, Pagination, ErrorMessage, Loading
   ├─ src/pages/           TasksPage (/), CoursesPage (/courses), CoursePage (/courses/:id), NotFoundPage
   ├─ nginx.conf           serves the build, try_files fallback, proxies /api/ to api:3000 without stripping /api
   ├─ Dockerfile           multi-stage: Node builds, nginx serves only dist/ and nginx.conf
   └─ vite.config.js       dev proxy /api → http://localhost:3000
```

### API summary

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/courses` | 200 | |
| `GET /api/courses/:id` | 200 | 400, 404 |
| `POST /api/courses` | 201 | 400, 409 (duplicate code) |
| `PATCH /api/courses/:id` | 200 | 400, 404, 409 |
| `DELETE /api/courses/:id` | 204 | 400, 404, 409 (course still has tasks) |
| `GET /api/tasks?status=&course=&page=&limit=` | 200 `{ items, page, limit, total }` | 400 |
| `GET /api/tasks/:id` | 200 | 400, 404 |
| `POST /api/tasks` | 201 | 400, 404 (unknown course) |
| `PATCH /api/tasks/:id` | 200 | 400, 404 |
| `DELETE /api/tasks/:id` | 204 | 400, 404 |

Every error, including an unknown URL, has the same JSON shape:

```json
{ "error": { "status": 400, "message": "Validation failed", "details": [ { "field": "title", "message": "Title is required" } ] } }
```

---

## 4. Testing evidence

EVIDENCE_PLACEHOLDER

---

## 5. Reasoning questions

**1. Why are `app.js` and `server.js` separate files?**
`app.js` only describes the application: middleware, routers and the error handler. `server.js` does the side effects: it connects to MongoDB and opens a network port. Keeping them apart means the app can be imported without starting anything, for example by a test that sends requests to it directly or by a tool. It also makes the start-up order explicit in one place: connect first, then listen.

**2. Why must the error-handling middleware be registered last? What would happen if it were registered before the routers?**
Express runs middleware in the order it was registered, and when a route throws, Express skips forward to the next error-handling middleware (the one with four parameters). If the handler came before the routers, there would be no error handler after them, so a thrown error would reach Express's built-in default handler, which answers with an HTML page (and a stack trace in development) instead of our JSON shape. Registering it last guarantees it sees the errors of every router and of the not-found middleware.

**3. Why does refreshing the browser on `/courses/:id` return 404 when the server only serves files, and how does `try_files` fix it?**
`/courses/:id` is a route that only exists inside React Router, in the JavaScript running in the browser. On a refresh the browser asks the server for that path, and a server that only serves files looks for a file called `courses/<id>`, does not find one, and answers 404. `try_files $uri $uri/ /index.html` tells nginx to try the real file first, then a directory, and otherwise to return `index.html`; the React app then loads, reads the URL and renders the right page.

**4. Why does the API connect to `mongo:27017` inside Compose, and why would `localhost:27017` fail?**
Each container has its own network namespace, so inside the API container `localhost` means the API container itself, where nothing listens on 27017. Compose puts the services on a shared network and its embedded DNS resolves every service name to that container's address, so `mongo` points to the database container. That is why the connection string uses the service name.

**5. Why must the database have no published port? Why is a firewall rule on the host not a reliable protection for a port that a container publishes?**
Only the API needs the database and it reaches it over the internal Compose network, so publishing 27017 would just add an attack surface, and exposed MongoDB servers are constantly scanned and attacked. A host firewall such as `ufw` is not reliable here because Docker writes its own iptables rules for published ports, and those rules are evaluated before the `ufw` chains. The port can therefore be reachable from the internet even though `ufw status` says it is blocked. The safe option is not to publish the port at all.

**6. Compare serving the React build from Express with serving it from nginx. For which kind of project would you choose each?**
Serving the build from Express (`express.static` plus a fallback to `index.html`) means one process, one image and one origin, which is simple for a small app, a prototype or a course project. nginx is built for static files: it is faster, handles caching headers, compression and many connections cheaply, and it can sit in front of several services as a reverse proxy, so the Node process only handles API work. I would use Express alone for a small internal tool, and nginx (as here) for anything public or anything that may later need several backend services, HTTPS termination or scaling the API separately.

**7. What is the difference between `docker compose down` and `docker compose down -v`?**
`docker compose down` stops and removes the containers and the default network, but named volumes stay, so the MongoDB data in `mongo-data` survives and is still there after the next `up`. `docker compose down -v` also removes the named volumes declared in the file, so the database is deleted and starts empty next time (and the root user is created again from `.env`).

---

## 6. Self-study notes

**Waiting for MongoDB in Compose.**
`depends_on` alone only waits until the dependency container has *started*, not until the database accepts connections. With a `healthcheck` on the `mongo` service (here `mongosh --eval "db.adminCommand('ping').ok"`) and `depends_on: mongo: condition: service_healthy` on the API, Compose waits until the check passes before starting the API. I used both approaches: the healthcheck condition, plus a retry loop in `server/db.js` (10 attempts, 3 s apart, configurable) and `restart: unless-stopped`. That way the API also recovers when MongoDB restarts later, not only on the first start.

**Pagination with Mongoose.**
`sort({ createdAt: -1, _id: -1 })` gives a stable order (newest first, `_id` breaks ties), `skip((page - 1) * limit)` jumps over the previous pages and `limit(limit)` returns one page. `countDocuments(filter)` returns the total with the same filter, so the client can compute the number of pages. Both queries run in parallel with `Promise.all`. `limit` needs a maximum (50 here) because otherwise a client could ask for `limit=1000000` and make the server load and serialise the whole collection in one request, which costs memory and time and is an easy denial of service.

**Compose environment handling.**
`${VARIABLE}` interpolation is done by Compose itself while it reads `compose.yaml`: it takes the values from the shell or from the `.env` file next to the compose file and substitutes them into the YAML (that is how `MONGODB_URI` is built from `MONGO_ROOT_USER` and `MONGO_ROOT_PASSWORD`). `environment:` sets variables inside the container explicitly, one by one. `env_file:` loads every line of a given file into the container's environment. I used interpolation plus `environment:`, so each container receives only the variables it needs and the file shows which ones they are, without the real values.

---

## 7. Challenges

- **Getting every error into one JSON shape.** Malformed JSON is rejected by `express.json()` before any route runs, so the error handler has to recognise its `entity.parse.failed` type. A malformed id inside a body (`course: "abc"`) arrives as a `ValidationError`, while a malformed id in the URL arrives as a `CastError`, so both cases had to be mapped.
- **A 409 for duplicate codes that really comes from the database.** The unique index has to exist before the first request, so `server.js` awaits `Course.init()` after connecting; the error handler then turns MongoDB error `11000` into `409 Duplicate value`.
- **Never leaving a task without its course.** Creating a task checks that the course exists, and checks again after saving in case the course was deleted at the same moment; deleting a course is refused with `409` while it still has tasks.
- **nginx and a stopped API.** With a plain `proxy_pass http://api:3000`, nginx resolves `api` once at start-up and refuses to start if the API container is not there. Using Docker's DNS resolver (`127.0.0.11`) and a variable makes nginx resolve the name per request, so it keeps running, and a JSON `502` is returned while the API is down.
