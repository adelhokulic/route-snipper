# ✂️ Route Snipper

**A full-stack link shortener built with Next.js: its own REST API, request validation, click tracking, a Cloud Firestore database and a React Bootstrap UI.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![React Bootstrap](https://img.shields.io/badge/React_Bootstrap-2-7952B3?logo=bootstrap&logoColor=white)
![Firestore](https://img.shields.io/badge/Cloud_Firestore-FFCA28?logo=firebase&logoColor=black)
![Postman](https://img.shields.io/badge/Tested_with-Postman-FF6C37?logo=postman&logoColor=white)

Paste a long URL and get a short code like `localhost:3000/my-link`. When someone opens the short link, the app counts the click and redirects them to the original page. A dashboard lists every link with its clicks and has live search and delete.

---

## Why I built it

Most of my frontend projects call someone else's API. Here I wanted to build **both sides**: design the API myself, validate what comes in, send correct status codes, and then use that API from the frontend in a clean way.

The project shows that I can:

- design and build **REST API routes** in Next.js (`POST`, `GET`, `DELETE`, with query and dynamic parameters)
- **validate requests on the server** and answer with the right HTTP status codes (`201`, `400`, `404`, `405`, `409`)
- choose between **server and client components**, and explain why
- keep all API calls in **one service layer** instead of spreading `fetch` across components
- build a **debounced search** that calls the API only when the user stops typing
- connect a **Cloud Firestore** database and keep every database call in one file
- use **environment variables** for configuration and keep secrets out of Git
- **test an API** with a Postman collection that checks every status code

---

## Features

| | |
| --- | --- |
| 🔗 **Shorten** | Random, unique 6-character code, or your own custom code (`my-link`) |
| 📋 **Copy** | One click copies the short link to the clipboard |
| ↪️ **Redirect** | `/{code}` adds one click and redirects to the original URL |
| 📊 **Dashboard** | `/links` shows every link with its clicks and creation date |
| 🔍 **Live search** | Search by URL or code, debounced to 400 ms |
| 🗑️ **Delete** | Asks for confirmation, then removes the link on the server and from the list right away |
| ✅ **Validation** | Clear error messages from the API, shown in the UI |
| 🚫 **Not found** | Unknown codes show a friendly 404 page |

---

## How it works

### Architecture

```mermaid
flowchart LR
    subgraph Browser
        A[Home page<br/>client] --> S[linkService.js]
        B[Links page<br/>client] --> S
    end
    subgraph Server
        S -- fetch --> API[API routes<br/>pages/api/links]
        API --> DB[lib/db.js]
        R["/[code] page<br/>server component"] --> DB
        DB --> F[(Cloud Firestore<br/>links collection)]
    end
```

Client components never talk to the database. They call the API through the service, and only server code (API routes and the `/[code]` server component) reads and writes data through `lib/db.js`.

Every link is one Firestore document in the `links` collection, and **the short code is the document ID**. Finding a link by its code reads exactly one document instead of loading the whole list.

### Creating a short link

```mermaid
sequenceDiagram
    participant U as User
    participant P as Home page
    participant S as linkService
    participant A as POST /api/links
    participant D as Firestore

    U->>P: enters URL (+ optional code)
    P->>S: createLink(url, code)
    S->>A: POST { url, code }
    A->>A: validate URL and code
    alt invalid
        A-->>S: 400 / 409 + message
        S-->>P: throws Error(message)
        P-->>U: shows error alert
    else valid
        A->>D: getLinkByCode(), then addLink()
        A-->>S: 201 + new link
        S-->>P: new link
        P-->>U: shows short link + Copy button
    end
```

### Opening a short link

```mermaid
sequenceDiagram
    participant U as Browser
    participant C as /[code] (server component)
    participant D as Firestore

    U->>C: GET /my-link
    C->>D: getLinkByCode(code)
    alt code exists
        C->>D: addClick(code) → increment(1)
        C-->>U: 307 redirect to original URL
    else unknown code
        C-->>U: "Link not found" page
    end
```

---

## API

All routes live in `src/pages/api/links`. Errors always have the same shape: `{ "message": "..." }`.

| Method | Endpoint | Description | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST` | `/api/links` | Create a short link | `201` | `400`, `409` |
| `GET` | `/api/links?search=` | List links, optional search by URL or code (case-insensitive) | `200` | |
| `GET` | `/api/links/:code` | Get one link | `200` | `404` |
| `DELETE` | `/api/links/:code` | Delete a link | `200` | `404` |
| any other | | | | `405` |

### Example: create a link

```http
POST /api/links
Content-Type: application/json

{ "url": "https://github.com/adelhokulic", "code": "my-github" }
```

```http
HTTP/1.1 201 Created

{
  "code": "my-github",
  "url": "https://github.com/adelhokulic",
  "clicks": 0,
  "createdAt": "2026-11-24T17:46:27.842Z"
}
```

### Example: validation errors

```http
POST /api/links   { "url": "github.com" }
→ 400  { "message": "URL must start with http:// or https://." }

POST /api/links   { "url": "https://github.com", "code": "my-github" }
→ 409  { "message": "This code is already taken." }
```

### Validation rules

The checks run from the cheapest to the most expensive, so a bad request is rejected before the database is even called.

| # | Rule | Status |
| --- | --- | --- |
| 1 | `url` is required and must be a string (spaces around it are trimmed) | `400` |
| 2 | `url` starts with `http://` or `https://` | `400` |
| 3 | `url` is a real URL (`new URL()` must not throw) | `400` |
| 4 | `url` does not point to Route Snipper itself (would cause a redirect loop) | `400` |
| 5 | `code`, if sent: a string of 3-20 characters, only letters, numbers and hyphens | `400` |
| 6 | `code`, if sent: not a reserved word (`links`, `api`) that is already used by a page or route | `400` |
| 7 | `code`, if sent: not already used | `409` |

The server never trusts the shape of the request. Wrong types (`"url": 123`, `"code": true`), an empty body or a repeated query parameter return a `400` or are ignored instead of crashing the server.

---

## Code highlights

**Unique random code.** If the generated code already exists, a new one is drawn until it is free.

```js
let finalCode = code ? code : generateCode();
while (await getLinkByCode(finalCode)) {
	finalCode = generateCode();
}
```

**All database access in one file.** `lib/db.js` is the only file that imports Firestore. The API routes and the `/[code]` page call small functions with clear names and do not know which database is behind them.

```js
export const getLinkByCode = async (code) => {
	const response = await getDoc(doc(database, "links", code));
	if (response.exists()) {
		return response.data();
	} else {
		return null;
	}
};

export const addLink = async (link) => {
	await setDoc(doc(database, "links", link.code), link);
};
```

**Counting clicks safely.** `increment(1)` asks Firestore to add one to the current value. The database does the math itself, so ten people opening the link at the same moment give exactly ten clicks and no click is lost.

```js
export const addClick = async (code) => {
	await updateDoc(doc(database, "links", code), { clicks: increment(1) });
};
```

The `/[code]` page counts the click inside `try/catch`, so a failed counter never blocks the redirect. `redirect()` and `notFound()` stay outside `try/catch`, because Next.js runs them by throwing a special error that a `catch` would swallow.

**One service for every API call.** One helper reads every response. It turns API errors into JavaScript errors, so every page handles them the same way with `try/catch` and shows the message from the server. If the server sends something that is not JSON, the user gets a readable message instead of a parser error.

```js
const readResponse = async (response) => {
	let data;
	try {
		data = await response.json();
	} catch (error) {
		throw new Error("Something went wrong. Please try again.");
	}
	if (!response.ok) {
		throw new Error(data.message);
	}
	return data;
};
```

The search text is sent with `encodeURIComponent`, so searching for parts of a URL like `watch?v=abc&t=10` works correctly.

**Debounced search.** Every keystroke restarts a 400 ms timer. The cleanup function cancels the old timer, so the API is called only once the user stops typing.

```js
useEffect(() => {
	const timer = setTimeout(() => loadData(), 400);
	return () => clearTimeout(timer);
}, [searchTerm]);
```

---

## Server vs client components

| File | Type | Why |
| --- | --- | --- |
| `app/page.js` | Client | Form state, loading state, clipboard |
| `app/links/page.js` | Client | Search input, debounce, delete button |
| `app/[code]/page.js` | Server | Reads the database directly, updates the clicks and calls `redirect()`, or `notFound()` for an unknown code (real `404` status). No API call and no JavaScript sent to the browser. |
| `app/not-found.js` | Server | The 404 page |
| `app/layout.js` | Server | Static navbar and footer |

---

## Tech stack

- **Next.js 16**: App Router for pages, `pages/api` for API routes
- **React 19**: `useState`, `useEffect`
- **React Bootstrap / Bootstrap 5**: Navbar, Form, InputGroup, Card, Table, Alert, Spinner
- **Cloud Firestore** (Firebase SDK): database, used only on the server
- **CSS**: custom theme on top of Bootstrap, mobile first, animations that respect `prefers-reduced-motion`
- **Postman**: API test collection

The design (Inter font, blue `#2f6fed` to purple gradient, glass navbar, soft cards) matches my [portfolio](https://github.com/adelhokulic/cv-portfolio), where this project is listed.

---

## Project structure

```
route-snipper/
├── postman/
│   └── route-snipper.postman_collection.json
└── src/
    ├── lib/
    │   ├── firebase.js            # Firebase app + Firestore connection
    │   └── db.js                  # every Firestore call, server only
    ├── pages/api/links/
    │   ├── index.js               # POST, GET (list + search)
    │   └── [code].js              # GET one, DELETE
    ├── services/
    │   └── linkService.js         # every frontend API call
    └── app/
        ├── layout.js              # navbar, footer, fonts
        ├── page.js                # home: shorten form
        ├── links/page.js          # dashboard: list, search, delete
        ├── [code]/page.js         # click counter + redirect
        └── not-found.js           # 404 page
```

---

## Getting started

```bash
git clone https://github.com/adelhokulic/route-snipper.git
cd route-snipper
npm install
```

### 1. Create a Firestore database

In the [Firebase console](https://console.firebase.google.com), create a project, add a **Web app** and create a **Cloud Firestore** database. The `links` collection is created automatically with the first link.

Set the security rules so the app can use the `links` collection:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /links/{code} {
      allow read, write: if true;
    }
  }
}
```

These rules are open and good enough for a learning project. In production, the server would use the Firebase Admin SDK and the rules would block all direct access from browsers.

### 2. Add environment variables

Create `.env.local` in the project root with the values from your Firebase web app config:

```
FIREBASE_API_KEY=...
FIREBASE_AUTH_DOMAIN=...
FIREBASE_PROJECT_ID=...
FIREBASE_STORAGE_BUCKET=...
FIREBASE_MESSAGING_SENDER_ID=...
FIREBASE_APP_ID=...
```

`.env.local` is in `.gitignore`, so the keys never go to GitHub. These variables have **no** `NEXT_PUBLIC_` prefix on purpose: Firestore is only used in API routes and server components, so the keys never reach the browser.

The base URL is already in `.env`:

```
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

This one needs the `NEXT_PUBLIC_` prefix, because the home page (a client component) uses it to build the short link.

### 3. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Testing

The `postman/` folder contains a collection with **19 requests**. Each one checks its own status code:

- creating links with a random code and with a custom code (`201`)
- every validation error (`400`): missing or invalid URL, wrong types, bad, reserved or self-pointing codes
- a taken code (`409`)
- list, search and get one (`200`), unknown code (`404`)
- delete and delete again (`200`, then `404`)
- wrong HTTP method (`405`)

Import it into Postman and click **Run collection**. All 19 tests pass.

Before the collection, I tested the API for edge cases (wrong types, empty body, reserved codes, redirect loops, special characters in search) and fixed every crash I found.

After moving to Firestore, I ran the full flow against the real database (create, list, search, open three times, unknown code, delete) and two concurrency tests:

- **10 links created at the same moment**: all 10 saved
- **one link opened 10 times at the same moment**: `clicks: 10`

---

## From a JSON file to Firestore

The first version stored links in `data/links.json`, read and written with Node's `fs` module. That works locally, because the app runs as one long-running Node.js process with its own disk. It **does not work on Vercel**, where API routes run as **serverless functions**:

1. **The file system is read-only.** Deployed files cannot be changed at runtime, so nothing could be created, deleted or counted.
2. **`/tmp` is the only writable folder, and it is temporary.** It is wiped when the function instance shuts down.
3. **Many instances, many copies.** Vercel can run several instances at once, each with its own copy of the files, so a link created in one would not exist in another.
4. **Every deploy resets the data.** `links.json` goes back to what is committed in Git.

The file had one more problem, even locally. Every write read the whole file, changed it and wrote it back. Two requests at the same moment both read the same old data, and the second write overwrote the first, so a link or a click was lost.

**Moving to Firestore solved both problems.** The data lives in a shared, permanent database that every serverless instance can reach, and every operation changes only one document. Because all data access already went through `lib/db.js`, **only that file changed** (plus the new `firebase.js`). The API routes kept their logic, and the service and the UI did not change at all.

| Before (JSON file) | Now (Firestore) |
| --- | --- |
| read the whole file to find one link | read one document by its ID (the code) |
| rewrite the whole file on every change | change only one document |
| parallel requests lose data | `increment(1)` and separate documents keep every change |
| cannot run on Vercel | ready to deploy (add the env variables in Vercel) |

---

## What I would add next

- Deploy to Vercel
- Firebase Admin SDK on the server and closed security rules
- Link expiration date
- QR code for each short link
- Click statistics per day

---

## Author

**Adel Hokulić**: frontend developer. See more projects in my [portfolio](https://github.com/adelhokulic/cv-portfolio).
