/**
 * The page's half of the service worker: registration, the update banner, and
 * downloading lessons for offline use.
 *
 * Everything here degrades to nothing when service workers are unavailable —
 * a plain http:// page, a private window, the Node tests — because the app has
 * to keep working without them. They are how it goes offline, not how it runs.
 */

import { recordProblem } from './errors.js';

let registration = null;
let reloading = false;

/**
 * Register the worker and watch for a new build.
 *
 * `onUpdateReady(apply)` is called when a new worker is installed *and* an old
 * one is already running the page — that is, there is genuinely a newer
 * version waiting. It is not called on the very first install, where there is
 * nothing to update from and a banner would only confuse.
 */
export async function startOffline({ onUpdateReady } = {}) {
  if (!('serviceWorker' in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch (err) {
    // A file:// page or a sandboxed context. Not fatal: no offline, that's all.
    console.warn('service worker did not register:', err.message);
    recordProblem('sw', 'offline support did not switch on', err && err.message);
    return null;
  }

  const announce = (worker) => {
    if (!worker) return;
    const check = () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        onUpdateReady?.(applyUpdate);
      }
    };
    worker.addEventListener('statechange', check);
    check();
  };

  // Already waiting when the page opened.
  announce(registration.waiting);
  registration.addEventListener('updatefound', () => announce(registration.installing));

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The new worker has taken over. Reload once so the page and its assets
    // come from the same build; guard the flag because iOS can fire this twice.
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  return registration;
}

/** Tell the waiting worker to take over. The reload follows from that. */
export function applyUpdate() {
  const waiting = registration?.waiting || registration?.installing;
  waiting?.postMessage({ type: 'skip-waiting' });
}

/** Ask the running worker to check the server for a new build. */
export async function checkForUpdate() {
  if (!registration) return false;
  try {
    await registration.update();
    return Boolean(registration.waiting);
  } catch {
    return false;
  }
}

/**
 * One request/reply with the worker.
 *
 * The worker answers the client it was messaged from, so a plain message
 * listener is enough; MessageChannel would be tidier but Safari has been
 * unreliable with transferred ports in service workers.
 */
function ask(message, wantType, { timeout = 20000, onProgress = null } = {}) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.reject(new Error('no service worker is in control yet'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      navigator.serviceWorker.removeEventListener('message', listen);
      reject(new Error('the service worker did not answer'));
    }, timeout);
    function listen(event) {
      const data = event.data || {};
      if (data.type !== wantType) return;
      if (onProgress) onProgress(data);
      if (data.finished === false) return;        // a progress tick, not the end
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('message', listen);
      resolve(data);
    }
    navigator.serviceWorker.addEventListener('message', listen);
    worker.postMessage(message);
  });
}

/** What is already on the phone: per day, plus the sizes from the manifest. */
export function cacheStatus() {
  return ask({ type: 'cache-status' }, 'cache-status');
}

/**
 * Download lessons for offline use. `days` omitted means all of them.
 * `onProgress({done, total})` fires as it goes.
 */
export function downloadDays(days, onProgress) {
  return ask({ type: 'cache-days', days }, 'cache-progress', {
    timeout: 15 * 60 * 1000,      // 17 MB on a slow connection
    onProgress,
  });
}

/** True when the phone has asked us not to use much data. */
export function saveData() {
  return Boolean(navigator.connection?.saveData);
}

/** A rough "is this connection worth a 17 MB download" check. */
export function onSlowConnection() {
  const type = navigator.connection?.effectiveType;
  return type === 'slow-2g' || type === '2g' || type === '3g';
}

/**
 * Quietly cache the day he is on and the one after it, so tomorrow works even
 * if he opens the app on the metro. Skipped when the phone is in data-saver
 * mode: pulling two megabytes unasked is not ours to decide.
 */
export async function warmAhead(currentDay) {
  if (!navigator.serviceWorker?.controller || saveData()) return;
  const days = [currentDay, currentDay + 1].filter((d) => d >= 1);
  try {
    await downloadDays(days, null);
  } catch {
    // Offline, or the worker is busy. It will happen next launch.
  }
}

export function megabytes(bytes) {
  if (!bytes) return '0 MB';
  return bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}
