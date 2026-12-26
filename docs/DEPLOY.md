# DEPLOY.md — putting Türkçe Yolu on your iPhone

Build order step 5 (CLAUDE.md §11). The app is static files with no build
step, so GitHub Pages serves the repository as it is — nothing to compile,
nothing to configure beyond switching Pages on.

Everything below has been verified locally first: the app was served from a
subdirectory (the way a Pages *project* site serves it, at
`ObadaAlmasri200.github.io/turkce-yolu/`), the service worker registered with the
right scope, the cached URLs came back correctly prefixed, and with the server
killed the app still opened and played Day 1's audio. So a subpath deploy is
known to work, not assumed to.

---

## Your email address — already handled

GitHub shows commit author emails on public repositories, and GitHub Pages is
free only for public ones. The six commits made before 2026-12-12 carried a
personal address, which publishing would have made permanent and crawlable.

So the history was rewritten to use the private forwarding address GitHub
provides for exactly this:

    305440490+ObadaAlmasri200@users.noreply.github.com

It still counts as you: commits link to your profile and the contribution graph
still fills in. `git config --local user.email` is set to it too, so new
commits here use it without you thinking about it.

Verified afterwards: every commit reachable from `main` carries only that
address, and the tree hash is byte-identical to before the rewrite, so not one
file changed.

`filter-branch` kept the original history locally at
`refs/original/refs/heads/main` as a safety net, and `git push` sends only
`refs/heads/*`, so it was never published. Once the push was verified it was
dropped, with the reflog expired and the objects pruned — so the old address is
no longer anywhere in this repository, local or remote. Checked afterwards:
`git log --all` reports one email and it is the noreply one, no commit contains
the old address, and `git fsck` finds nothing dangling.

Nothing to run here; this is recorded so the history rewrite is not a mystery
later.

Two settings worth turning on yourself, at **GitHub → Settings → Emails**
(changing account settings is yours to do, not mine):

- **Keep my email addresses private** — hides it on web-based operations too
- **Block command line pushes that expose my email** — makes the mistake
  impossible rather than remembered

## 1. Create the repository

GitHub Pages is free only for **public** repositories. Public means anyone with
the link can read the code and the lessons. For this app that is fine — every
line of content is original or properly licensed (see `docs/RESEARCH.md` and
the Credits screen) — but it is a decision, not a detail.

What is published: 838 files, 23 MB, of which 19 MB is the audio.
What is **not**: the Maarif Türkçe PDFs and the other source books. They are
all-rights-reserved and `.gitignore` keeps them out of git entirely, which is
why the first line of that file is a copyright warning. Nothing from them has
ever been committed — verified: `git ls-files` lists no PDF.

On github.com → **New repository**:

- Name: `turkce-yolu` (this becomes part of the URL)
- Visibility: **Public**
- Do **not** add a README, .gitignore or licence — this repository already has
  its history and an extra initial commit would need merging

Then, here:

```powershell
git remote add origin https://github.com/ObadaAlmasri200/turkce-yolu.git
```

```powershell
git push -u origin main
```

The first push moves 23 MB, so give it a minute. Windows will open a browser
window to sign you in to GitHub the first time.

## 2. Switch Pages on

Repository → **Settings** → **Pages**:

- **Source:** Deploy from a branch
- **Branch:** `main`, folder `/ (root)`
- Save

No workflow file is needed: there is no build step, so "deploy from a branch"
serves the files directly. `.nojekyll` is already in the repository, which
stops GitHub running Jekyll over it — without that, anything beginning with an
underscore would be silently dropped.

The first deploy takes a couple of minutes. The URL will be:

```
https://ObadaAlmasri200.github.io/turkce-yolu/
```

## 3. Install it on the iPhone

1. Open that URL **in Safari** (not Chrome — only Safari can install a web app
   on iOS).
2. Wait for the app to finish loading. The service worker caches the shell and
   Day 1 in the background; it is quick, but let it settle before step 3.
3. **Share → Add to Home Screen → Add.**
4. Open it **from the Home Screen icon**, not from the Safari tab.

Step 4 matters more than it looks. An iOS Home Screen web app has its **own
storage**, separate from the Safari tab it was installed from — so progress
made in the Safari tab does not appear in the Home Screen app, and vice versa.
The app shows a banner about this when it detects it is running in Safari
rather than standalone. Do Day 1 in the Home Screen app, and the Safari tab can
be closed and forgotten.

## 4. Check it works offline

The point of all this. On the phone:

1. Open the app from the Home Screen and let it load.
2. Turn on **Airplane Mode**.
3. Open it again.

It should start normally, and Day 1 should play its audio. If it shows
"Çevrimdışı ve önbellek boş." then the service worker had not finished
installing — turn Airplane Mode off, open it once more, wait a few seconds, and
try again.

To have every lesson available with no signal at all (a flight, the metro, or
Turkey before you buy a SIM): **Settings → Çevrimdışı → "Tüm dersleri indir"**.
That is the full 17.6 MB, and it shows the size before it starts. Do it on
wifi.

---

## Shipping a change later

**One command does the whole build.** From the project root:

```powershell
.venv/Scripts/python tools/release.py
```

That runs the four steps that must all happen, in the order they must happen in:

| Step | Tool | Why it cannot be skipped |
|---|---|---|
| 1. Index | `make_index.py` | The app finds lessons through `content/index.json`. A day missing from it is invisible, however good its JSON is. |
| 2. Audio | `make_audio.py` | Any line without a recording falls back to the device voice — or stays silent, which §4 prefers to a wrong accent. |
| 3. Manifest | `make_cache_manifest.py` | This is what tells the phone there is a new version at all. |
| 4. Tests | `npm test` | Catches a stale index or manifest, broken content, and bad answer keys. |

When it finishes it prints **=== ready ===**. If it stops instead, it says which
step failed and nothing has been published.

Then publish:

```powershell
git add -A; if ($?) { git commit -m "what changed" }
```

```powershell
git push
```

GitHub Pages serves the repository directly, so **the push is the release.**

To see whether anything is out of date without changing a file:

```powershell
.venv/Scripts/python tools/release.py --check
```

## Adding a unit — what actually has to be written

Adding Unit 4 and beyond is **content, not code**. Nothing in `/js` has to
change to teach new material.

1. Write `content/a1/unit-04/day-22.json` … `day-28.json`, following the shape
   of an existing day and the plan in `docs/CURRICULUM.md`.
2. Run `tools/release.py`.
3. Commit and push.

The unit's title and day range are read from the `### Unit N — Title · Days A–B`
heading in `docs/CURRICULUM.md`, so the index needs no hand-editing. If you
forget to re-run the tool, `npm test` fails and names the day it cannot see.

Two things that have gone wrong before, now handled for you:

- **`make_audio.py` exits 0 even when recordings failed.** The speech service
  drops connections at random under load, and the exit code does not show it.
  `release.py` reads the printed summary instead and retries the gaps, up to
  three times, rather than leaving silent lines in a lesson.
- **A filename collision.** Vocabulary audio is named after the word with the
  Turkish letters folded away, so `şu` and `su` want the same file. `şu` is
  written to `shu.mp3`. If a new word collides with one already recorded, give
  it its own `audio` path in the content.

## What the update costs your phone

Within a minute or two of the push, the app shows **"Update ready. Tap to
reload."** the next time it is opened. Tapping it hands over to the new version
and reloads.

An update does **not** re-download the audio. The lessons live in their own
cache that each new build migrates, refetching only files whose content
actually changed; measured against a local server's request log, a code-only
change costs **330 KB**, not the whole library. Adding a unit costs only that
unit's new recordings.

If the banner never appears, it is almost always a stale manifest — run
`tools/release.py` and push again.
