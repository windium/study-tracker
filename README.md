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

All of the following is real output from the running Compose stack, copied from the terminal. The commands are in [`scripts/api-checks.sh`](scripts/api-checks.sh) and the raw log is in [`docs/evidence.txt`](docs/evidence.txt). `jq` is only used to shorten some list outputs.

### Seeding

The seed upserts by natural keys, so running it twice inserts nothing the second time.

```text
$ docker compose exec api node seed.js
Connected to MongoDB (attempt 1/3)
Seed finished: 3 new course(s), 7 new task(s) (0 course(s) and 0 task(s) already existed).

$ docker compose exec api node seed.js
Connected to MongoDB (attempt 1/3)
Seed finished: 0 new course(s), 0 new task(s) (3 course(s) and 7 task(s) already existed).
```

### 1. `docker compose ps`

Only `nginx` has a published port (`0.0.0.0:8080->80/tcp`). `api` (3000) and `mongo` (27017) only expose their ports inside the Compose network.

```text
$ docker compose ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
SERVICE   IMAGE                 STATUS                    PORTS
api       study-tracker-api     Up 33 seconds (healthy)   3000/tcp
mongo     mongo:9.0.9           Up 39 seconds (healthy)   27017/tcp
nginx     study-tracker-nginx   Up 33 seconds             0.0.0.0:8080->80/tcp, [::]:8080->80/tcp
```

### 2. Error responses

Every error row of Section 3 goes through the one error handler and comes back with the same `{ "error": { status, message, details? } }` shape. The last request shows that `id` and `createdAt` sent by the client are ignored and that the code is stored in upper case.

```text
# Malformed JSON in the request body

$ curl -si -X POST http://localhost:8080/api/courses -H 'Content-Type: application/json' -d '{"name": "Broken", ' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Invalid JSON"}}
# Malformed id

$ curl -si http://localhost:8080/api/courses/not-an-id | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Invalid id","details":[{"field":"_id","message":"Malformed id"}]}}
# Unknown (well-formed) id

$ curl -si http://localhost:8080/api/courses/000000000000000000000000 | sed -n '1p;$p'
HTTP/1.1 404 Not Found
{"error":{"status":404,"message":"Course not found"}}
# Validation failure (empty title, unknown status)

$ curl -si -X POST http://localhost:8080/api/tasks -H 'Content-Type: application/json' -d '{"title": "", "status": "later", "course": "6b202362c10b387fc02fcc52"}' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Validation failed","details":[{"field":"title","message":"Title is required"},{"field":"status","message":"Status must be one of: todo, doing, done"}]}}
# Validators also run on update

$ curl -si -X PATCH http://localhost:8080/api/courses/6b202362c10b387fc02fcc52 -H 'Content-Type: application/json' -d '{"name": "W"}' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Validation failed","details":[{"field":"name","message":"Name must be at least 2 characters"}]}}
# Duplicate course code (stored in upper case, so web309 == WEB309)

$ curl -si -X POST http://localhost:8080/api/courses -H 'Content-Type: application/json' -d '{"name": "Web Programming again", "code": "web309"}' | sed -n '1p;$p'
HTTP/1.1 409 Conflict
{"error":{"status":409,"message":"Duplicate value","details":[{"field":"code","message":"code already exists"}]}}
# Deleting a course that still has tasks

$ curl -si -X DELETE http://localhost:8080/api/courses/6b202362c10b387fc02fcc52 | sed -n '1p;$p'
HTTP/1.1 409 Conflict
{"error":{"status":409,"message":"Cannot delete course WEB309: it still has 3 task(s). Delete them first."}}
# Creating a task for a course that does not exist

$ curl -si -X POST http://localhost:8080/api/tasks -H 'Content-Type: application/json' -d '{"title": "Orphan", "course": "000000000000000000000000"}' | sed -n '1p;$p'
HTTP/1.1 404 Not Found
{"error":{"status":404,"message":"Course not found: a task can only be created for an existing course"}}
# Unknown URL

$ curl -si http://localhost:8080/api/nothing-here | sed -n '1p;$p'
HTTP/1.1 404 Not Found
{"error":{"status":404,"message":"Cannot GET /api/nothing-here"}}
# Fields the client may not set are ignored (id, createdAt)

$ curl -si -X POST http://localhost:8080/api/courses -H 'Content-Type: application/json' -d '{"name": "Operating Systems", "code": "os301", "id": "123", "createdAt": "2000-01-01"}' | sed -n '1p;$p'
HTTP/1.1 201 Created
{"name":"Operating Systems","code":"OS301","createdAt":"2026-12-14T17:12:03.436Z","updatedAt":"2026-12-14T17:12:03.436Z","id":"6b2023631355b9ab112a7692"}
```

### 3. Task listing

Newest first, the `course` field is the course object (`id`, `name`, `code`), and invalid filter values are a `400`.

```text
# Status filter

$ curl -s 'http://localhost:8080/api/tasks?status=done' | jq -c '{page, limit, total, items: [.items[] | {title, status, course: .course.code}]}'
{"page":1,"limit":10,"total":2,"items":[{"title":"Review graph traversal notes","status":"done","course":"ALG210"},{"title":"Read the Express 5 routing guide","status":"done","course":"WEB309"}]}

# Course filter

$ curl -s 'http://localhost:8080/api/tasks?course=6b202362c10b387fc02fcc53' | jq -c '{page, limit, total, items: [.items[] | {title, course}]}'
{"page":1,"limit":10,"total":2,"items":[{"title":"Practice aggregation pipelines","course":{"code":"DB201","name":"Database Systems","id":"6b202362c10b387fc02fcc53"}},{"title":"Revise MongoDB indexes","course":{"code":"DB201","name":"Database Systems","id":"6b202362c10b387fc02fcc53"}}]}

# Page two with limit=2 (newest first)

$ curl -s 'http://localhost:8080/api/tasks?page=2&limit=2' | jq .
{
  "items": [
    {
      "course": {
        "code": "DB201",
        "name": "Database Systems",
        "id": "6b202362c10b387fc02fcc53"
      },
      "title": "Practice aggregation pipelines",
      "createdAt": "2026-12-14T17:12:02.279Z",
      "status": "todo",
      "updatedAt": "2026-12-14T17:12:03.012Z",
      "id": "6b202362c10b387fc02fcc59"
    },
    {
      "course": {
        "code": "DB201",
        "name": "Database Systems",
        "id": "6b202362c10b387fc02fcc53"
      },
      "title": "Revise MongoDB indexes",
      "createdAt": "2026-12-14T17:12:02.277Z",
      "status": "doing",
      "updatedAt": "2026-12-14T17:12:03.009Z",
      "id": "6b202362c10b387fc02fcc58"
    }
  ],
  "page": 2,
  "limit": 2,
  "total": 7
}

# Invalid filter values

$ curl -si 'http://localhost:8080/api/tasks?status=finished' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Invalid status","details":[{"field":"status","message":"status must be one of: todo, doing, done"}]}}

$ curl -si 'http://localhost:8080/api/tasks?course=abc' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Invalid id","details":[{"field":"course","message":"Malformed course id"}]}}

$ curl -si 'http://localhost:8080/api/tasks?limit=500' | sed -n '1p;$p'
HTTP/1.1 400 Bad Request
{"error":{"status":400,"message":"Invalid limit","details":[{"field":"limit","message":"limit must be a whole number between 1 and 50"}]}}
```

### 4. Persistence

The task created before `docker compose down` is still there after `docker compose up -d`, because MongoDB keeps its data in the named volume `mongo-data`, which `down` does not remove. **`docker compose down -v` would also have deleted that volume, so the database (and this task) would have been gone and MongoDB would start empty.**

```text
$ curl -si http://localhost:8080/api/tasks/6b2023631355b9ab112a7693 | sed -n '1p;$p'
HTTP/1.1 200 OK
{"title":"Persistence check","course":{"code":"DB201","name":"Database Systems","id":"6b202362c10b387fc02fcc53"},"status":"todo","dueDate":"2026-12-31T00:00:00.000Z","createdAt":"2026-12-14T17:12:03.545Z","updatedAt":"2026-12-14T17:12:03.545Z","id":"6b2023631355b9ab112a7693"}

$ docker compose down
 Container study-tracker-nginx-1 Stopping 
 Container study-tracker-nginx-1 Stopped 
 Container study-tracker-nginx-1 Removing 
 Container study-tracker-nginx-1 Removed 
 Container study-tracker-api-1 Stopping 
 Container study-tracker-api-1 Stopped 
 Container study-tracker-api-1 Removing 
 Container study-tracker-api-1 Removed 
 Container study-tracker-mongo-1 Stopping 
 Container study-tracker-mongo-1 Stopped 
 Container study-tracker-mongo-1 Removing 
 Container study-tracker-mongo-1 Removed 
 Network study-tracker_default Removing 
 Network study-tracker_default Removed 

$ docker compose up -d
 Network study-tracker_default Creating 
 Network study-tracker_default Created 
 Container study-tracker-mongo-1 Creating 
 Container study-tracker-mongo-1 Created 
 Container study-tracker-api-1 Creating 
 Container study-tracker-api-1 Created 
 Container study-tracker-nginx-1 Creating 
 Container study-tracker-nginx-1 Created 
 Container study-tracker-mongo-1 Starting 
 Container study-tracker-mongo-1 Started 
 Container study-tracker-mongo-1 Waiting 
 Container study-tracker-mongo-1 Healthy 
 Container study-tracker-api-1 Starting 
 Container study-tracker-api-1 Started 
 Container study-tracker-nginx-1 Starting 
 Container study-tracker-nginx-1 Started 

$ until curl -sf http://localhost:8080/api/health > /dev/null; do sleep 1; done; echo API is back
API is back

$ curl -si http://localhost:8080/api/tasks/6b2023631355b9ab112a7693 | sed -n '1p;$p'
HTTP/1.1 200 OK
{"title":"Persistence check","course":{"code":"DB201","name":"Database Systems","id":"6b202362c10b387fc02fcc53"},"status":"todo","dueDate":"2026-12-31T00:00:00.000Z","createdAt":"2026-12-14T17:12:03.545Z","updatedAt":"2026-12-14T17:12:03.545Z","id":"6b2023631355b9ab112a7693"}
```

### 5. Client refresh

Opening (or refreshing) `/courses/<id>` directly in the browser returns `200` with `index.html` (the `<div id="root">` and the bundle), thanks to `try_files $uri $uri/ /index.html` in `nginx.conf`. React Router then renders the course page. The same was checked in a real (headless Chromium) browser against the Compose stack: loading `/courses/<id>` directly and then reloading it both returned `200` and rendered the course with its tasks.

![Course page after a browser refresh in the Compose stack](docs/screenshots/04-course-page-after-refresh.png)

More screenshots: [tasks page](docs/screenshots/01-tasks.png), [status filter](docs/screenshots/02-filter-done.png), [duplicate code message](docs/screenshots/03-duplicate-code.png), [deleting a course that has tasks](docs/screenshots/05-delete-course-409.png).

```text
$ curl -si http://localhost:8080/courses/6b202362c10b387fc02fcc52 | grep -E '^HTTP|^Content-Type|<div id="root">|<script'
HTTP/1.1 200 OK
Content-Type: text/html
    <script type="module" crossorigin src="/assets/index-DsXyCydU.js"></script>
    <div id="root"></div>
```

### 6. A deliberate failure

With the API container stopped, nginx can no longer reach `api:3000` (the name does not even resolve any more), so nginx itself answers **`502 Bad Gateway`**: nginx is working, the upstream behind it is not. Our `error_page` rule makes nginx return that 502 as JSON in the same shape instead of its default HTML page. After `docker compose start api` the same request is `200` again.

```text
$ docker compose stop api
 Container study-tracker-api-1 Stopping 
 Container study-tracker-api-1 Stopped 

$ curl -si http://localhost:8080/api/tasks | sed -n '1p;$p'
HTTP/1.1 502 Bad Gateway
{"error":{"status":502,"message":"The API is not reachable right now. Please try again later."}}

$ docker compose start api
 Container study-tracker-mongo-1 Waiting 
 Container study-tracker-mongo-1 Healthy 
 Container study-tracker-api-1 Starting 
 Container study-tracker-api-1 Started 

$ until curl -sf http://localhost:8080/api/health > /dev/null; do sleep 1; done; curl -si 'http://localhost:8080/api/tasks?limit=1' | sed -n 1p
HTTP/1.1 200 OK
```

### 7. MongoDB authentication

Without credentials MongoDB refuses the command; with the root user from `.env` it works (4 courses). The password is only ever read from the environment, it is not typed on the command line.

```text
# Without credentials

$ docker compose exec mongo mongosh --quiet --eval 'db.getSiblingDB("study-tracker").courses.countDocuments()'
MongoServerError: Command aggregate requires authentication

# With the root user from .env

$ docker compose exec mongo mongosh --quiet -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --eval 'db.getSiblingDB("study-tracker").courses.countDocuments()'
4
```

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
