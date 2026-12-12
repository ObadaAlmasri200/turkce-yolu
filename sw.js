/**
 * Service worker — offline, as CLAUDE.md §2.1 and §4 require.
 *
 * What gets cached, and why it is not simply "everything":
 *
 *   §4 asks for all content and audio to be cached, and in the same breath for
 *   total size to stay reasonable and each level to load lazily. Those pull
 *   against each other: the audio alone is ~17 MB, and precaching it on first
 *   load would mean Obada stares at a blank screen for a while, possibly on
 *   Cairo cellular data, before anything works. So:
 *
 *     install   the app shell plus Day 1 — ~1.3 MB. The app opens and works
 *               offline straight away.
 *     use       every lesson file is cached as it is fetched, so the days he
 *               actually studies are offline from then on.
 *     ahead     after activation, the current day and the next are fetched
 *               quietly in the background, unless the phone says to save data.
 *     all       Settings has an explicit "download everything" with the size
 *               shown, for the evening before a trip.
 *
 * Caching strategy is cache-first for everything same-origin. Within one
 * build, every asset is immutable: a changed lesson or a regenerated MP3
 * produces a new build id (a hash of the bytes — see
 * tools/make_cache_manifest.py), a new cache, and the old one is deleted. So
 * there is no staleness to revalidate away, and no reason to make him wait on
 * the network for a file we already hold.
 */

importScripts('./sw-manifest.js');

const MANIFEST = self.CACHE_MANIFEST;

/**
 * Two caches, deliberately.
 *
 * The shell is versioned and replaced wholesale on every build: it is 0.2 MB,
 * so there is nothing to gain by being clever. The lessons are not. If the
 * media cache were versioned too, shipping a one-line code fix would throw
 * away a 17 MB download and silently leave him without his offline lessons —
 * on Cairo mobile data that is a real cost. So media lives in one unversioned
 * cache and a new build migrates it, refetching only the files whose content
 * hash actually changed.
 */
const SHELL_CACHE = `turkce-yolu-shell-${MANIFEST.build}`;
const MEDIA_CACHE = 'turkce-yolu-media';

/** Where the media cache records the hashes of what it holds. */
const HASH_KEY = 'turkce-yolu-media-hashes.json';

/** The lesson day whose assets ship with the install. */
const EAGER_DAY = 1;

const isShell = (url) => MANIFEST.shell.includes(url);

/** The cache a given manifest path belongs in. */
function cacheNameFor(url) {
  return isShell(url) ? SHELL_CACHE : MEDIA_CACHE;
}

/* ----------------------------------------------------------------- install */

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    // The shell must succeed: a half-cached shell is an app that opens to a
    // blank screen offline, which is worse than one that admits it needs the
    // network. Day 1 is a nice-to-have, so its failure is not fatal.
    await addAll(shell, MANIFEST.shell, { required: true });

    const media = await caches.open(MEDIA_CACHE);
    await dropChangedMedia(media);
    const day = MANIFEST.days.find((d) => d.day === EAGER_DAY);
    if (day) await addAll(media, day.files, { required: false, skipExisting: true });
    await rememberHashes(media);
  })());
});

/**
 * Delete the media entries whose content changed in this build, and the ones
 * this build no longer knows about. Everything else is kept, which is the
 * whole point of a separate media cache.
 */
async function dropChangedMedia(media) {
  const held = await readHashes(media);
  const wanted = MANIFEST.hashes || {};
  for (const request of await media.keys()) {
    const url = pathOf(request.url);
    if (url === HASH_KEY) continue;
    const expected = wanted[url];
    if (!expected) {
      await media.delete(request);          // no longer part of the app
    } else if (held[url] && held[url] !== expected) {
      await media.delete(request);          // same name, different bytes
    }
  }
}

/** Record what the media cache now holds, for the next build to compare against. */
async function rememberHashes(media) {
  const body = JSON.stringify(MANIFEST.hashes || {});
  await media.put(HASH_KEY, new Response(body, {
    headers: { 'Content-Type': 'application/json' },
  }));
}

async function readHashes(media) {
  try {
    const hit = await media.match(HASH_KEY);
    return hit ? await hit.json() : {};
  } catch {
    return {};
  }
}

/** A manifest-relative path for a cached request URL. */
function pathOf(absolute) {
  const scope = new URL('./', self.location.href).href;
  return absolute.startsWith(scope) ? absolute.slice(scope.length) : absolute;
}

/**
 * Add URLs to a cache one at a time.
 *
 * Not cache.addAll: that rejects the whole batch if any single request fails,
 * which for 50 audio files on a flaky connection means caching nothing at all.
 */
async function addAll(cache, urls, { required = false, onProgress = null, skipExisting = false } = {}) {
  let done = 0;
  let failed = 0;
  for (const url of urls) {
    try {
      // On a new build the media cache has already been migrated, so anything
      // still in it is current. Refetching it would undo the saving the split
      // caches exist for: without this, every update re-downloads Day 1.
      if (skipExisting && await cache.match(url, { ignoreSearch: true })) {
        done += 1;
        if (onProgress) onProgress(done, urls.length, failed);
        continue;
      }
      // reload: skip the HTTP cache, so an install never stores a stale copy
      // that the browser happened to be holding from the previous build.
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await cache.put(url, response);
    } catch (err) {
      failed += 1;
      if (required) throw new Error(`cannot cache ${url}: ${err.message}`);
    }
    done += 1;
    if (onProgress) onProgress(done, urls.length, failed);
  }
  return { done, failed };
}

/* ---------------------------------------------------------------- activate */

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Drop every cache from an older build. Keeping them would quietly eat the
    // phone's storage, and iOS evicts the whole origin when it runs short.
    // Drop old *shell* caches only. The media cache is unversioned and was
    // migrated during install, so deleting it here would undo that.
    const names = await caches.keys();
    await Promise.all(
      names.filter((n) => n.startsWith('turkce-yolu-shell-') && n !== SHELL_CACHE)
        .map((n) => caches.delete(n)),
    );
    await self.clients.claim();
  })());
});

/* ------------------------------------------------------------------- fetch */

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;   // nothing external to cache

  // A navigation offline must land on the app, whatever path was typed or
  // restored by iOS. index.html is the only entry point there is.
  if (request.mode === 'navigate') {
    event.respondWith(serveShell(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function serveShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) return fresh;
    throw new Error(`HTTP ${fresh.status}`);
  } catch {
    return (await cache.match('index.html'))
      || (await cache.match('./'))
      || new Response('Çevrimdışı ve önbellek boş.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
  }
}

async function cacheFirst(request) {
  const url = pathOf(request.url);
  const cache = await caches.open(cacheNameFor(url));
  const hit = await cache.match(request, { ignoreSearch: true })
    || await caches.match(request, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const fresh = await fetch(request);
    // Opaque and error responses are not worth storing; a cached 404 would
    // persist for the whole build.
    if (fresh.ok && fresh.type !== 'opaque') {
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    // An audio file we do not hold: let the player fall back rather than
    // throwing an unhandled rejection into the page.
    return new Response('', { status: 504, statusText: 'offline' });
  }
}

/* ---------------------------------------------------------------- messages */

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'skip-waiting') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'cache-days') {
    event.waitUntil(cacheDays(data.days, event.source));
    return;
  }
  if (data.type === 'cache-status') {
    event.waitUntil(reportStatus(event.source));
  }
});

/** Cache the given lesson days, reporting progress to the page as it goes. */
async function cacheDays(days, client) {
  const cache = await caches.open(MEDIA_CACHE);
  const wanted = MANIFEST.days.filter((d) => !days || days.includes(d.day));
  const files = wanted.flatMap((d) => d.files);
  const missing = [];
  for (const url of files) {
    if (!(await cache.match(url, { ignoreSearch: true }))) missing.push(url);
  }
  if (!missing.length) {
    post(client, { type: 'cache-progress', done: 0, total: 0, finished: true, failed: 0 });
    return;
  }
  let last = 0;
  const { failed } = await addAll(cache, missing, {
    onProgress: (done, total) => {
      // Throttle: one message per 1% is plenty, and postMessage is not free.
      const step = Math.max(1, Math.floor(total / 100));
      if (done - last >= step || done === total) {
        last = done;
        post(client, { type: 'cache-progress', done, total, finished: done === total });
      }
    },
  });
  await rememberHashes(cache);
  post(client, { type: 'cache-progress', done: missing.length, total: missing.length, finished: true, failed });
}

/** How much of the library is already on the phone. */
async function reportStatus(client) {
  const cache = await caches.open(MEDIA_CACHE);
  const perDay = [];
  for (const d of MANIFEST.days) {
    let held = 0;
    for (const url of d.files) {
      if (await cache.match(url, { ignoreSearch: true })) held += 1;
    }
    perDay.push({ day: d.day, held, total: d.files.length });
  }
  post(client, {
    type: 'cache-status',
    build: MANIFEST.build,
    version: MANIFEST.version,
    bytes: MANIFEST.bytes,
    days: perDay,
  });
}

function post(client, message) {
  if (client && typeof client.postMessage === 'function') client.postMessage(message);
}
