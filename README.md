# The New Journal

A React publication reader for writing, artwork, films, and songs by incarcerated youth and adults. Issues are built and published with the dev-only editor; each published issue lives in `src/data/published/<id>.json`, with its images and audio under `public/published/<id>/`. Shared types are in `src/data/publications.ts`.

[Shareable preview](https://the-new-journal-preview-oct02.defenestranator.chatgpt.site)

## Issue designs

The home page is a reading table. Select a book to open its reader, the photo for the gallery, or the cassette for a song. The two default covers are SVG illustrations in `src/assets/table/`. A custom cover still takes precedence.

The bookmark on the table resumes the last work and scroll position on this device. Opening a direct link or selecting a piece from Contents starts at the beginning. The rule at the bottom of a page tracks reading progress. Select an artwork to enlarge it. Click or tap a detail to zoom toward it, drag to pan, and use Fit to see the whole piece. Close or Escape returns to the same page.

- **Surreal edition** (`theme: "surreal"`) — a two-page magazine over animated, hand-built SVG dreamscapes (`src/components/surreal/`). Pages turn with a 3D page flip around the spine; the backdrop crossfades to a new scene as you read and leans with the mouse. Phones get a single page that peels away.
- **Dream rooms edition** (`theme: "dream"`) — calm, surreal places on a revolving stage built in Three.js (`src/components/gallery/`). Each kind of work has its own scene (`dreamScenes.ts`): writing in a library on a sea of clouds, artwork and stills in a gallery standing in still water, film in an open-air theatre under the moon, songs on a moonlit lake, and the issue's entrance at a door standing in the tide. Each step turns the camera toward the next scene in 0.84 seconds; neighbouring scenes meet at a pale column. Floating things (books, frames, lanterns, fireflies) drift slowly. Visitors can drag, swipe, or use the navigation controls. Still mode switches scenes immediately, holds everything at rest, and remembers the preference locally; the stage also honors the device's reduced-motion setting. Issue 02 uses this edition.
- **Gallery edition** (`theme: "museum"`) — the same revolving stage, kept for older drafts.

On desktop, hover or focus a dot below a short issue to preview a title and select it to jump there. For longer issues, use Contents. Choose Still in the Aa menu to pause the scenery and skip animated turns. Both books, the reading table and the gallery remember that choice in this browser. Device reduced motion takes precedence.

Both readers share URL-based page state (`src/lib/useIssueNav.ts`), so direct links, the contents dialog, arrow keys (plus Home/End), and bookmarks behave the same. The scenes and gallery sculpture are decorative brand artwork, never attributed to contributors.

The home page displays the issue covers together on the reading table. Open a cover to read the issue. The **Gallery** page (`/gallery/`) shows every published work as a card on a dark wall; a card opens the work, and its address (`/gallery/?issue=…&work=…`) can be shared. The editor’s desk appears in development.

## Songs

A song (`type: "song"`) has a title, an artist or performer credit, a direct audio-file link (`audioSrc`), and an optional transcript (`transcript`, one string per line; empty strings are the blank lines between verses).

- **Surreal edition:** the left page carries the title, credit, and player over the illustration; the right page holds the transcript in the book's paper and type. Long transcripts scroll on one page. On phones the player sits above the transcript.
- **Dream rooms edition:** the listening lake pairs the title and performer credit with a player and scrollable transcript.

Playback uses one audio element per visit to an issue (`src/lib/SongAudioProvider.tsx`). The book draws temporary copies of a page while it turns; those copies show the same playback state but are inert, so a turn never duplicates or restarts a song, and only one song can play. Songs never autoplay. Leaving a song's page pauses it and keeps its place for the rest of the visit; leaving the reader stops it. Player controls and transcript scrolling never turn the page.

Links must be direct HTTPS audio files (MP3, M4A, OGG, WAV, …); query strings are kept, so signed links work. Spotify, Apple Music, SoundCloud, YouTube, Bandcamp and other streaming-service pages are rejected with an explanation. A valid link does not guarantee playable audio, so a failure to play shows a message instead. Seeking needs the host to support byte-range requests, as most file hosts and CDNs do.

## Editor (development only)

The editor is a developer tool. It exists only under `npm run dev`: open it from the editor's desk on the home page or at `/preview`. Production builds leave out the desk, the editor code, local drafts, and the publish endpoints, and `/preview` redirects home.

## Publishing

The issues visitors see are the ones published from the editor. With nothing published, the home page says so.

1. Build the issue in the editor. Give it a title, an optional **Issue number** (shown on covers and in the readers), and a **Web address**: the issue appears at `/publication/<address>`. Keep an issue's address to update it; use a new address to publish another issue.
2. Press **Publish**. The editor first lists any pieces that would be left out (writing with no text, artwork without an image, a film or song without a usable link or file) and asks you to confirm. The dev server (`scripts/publish-plugin.ts`) then writes `src/data/published/<address>.json` and the issue's images and audio under `public/published/<address>/`, deletes media there that the issue no longer uses, and the editor lists every file written or removed. Embedded images become files, so the issue file stays small; file names carry a content hash, so a changed image or song is never served from a stale cache.
3. Press **Commit and push** and confirm. It runs `git add -A` and `git commit -m "Publish issue"` limited to `src/data/published` and `public/published`, so no other uncommitted work is included, then `git push`. Git's output appears in the editor. Pushing to `main` runs the GitHub Pages deploy.

**Published issues** in the editor lists every published issue, to open one for editing or remove it from the site (the removal goes online with the next commit and push). When the editor opens with no draft in the browser, it loads the newest published issue, so work can continue on another computer. The status beside the save message reads *Published*, *Unpublished changes*, or *Not published yet*.

Songs can use a direct HTTPS audio link or an audio file chosen from disk (MP3, M4A, or WAV, up to 20 MB). A chosen file is uploaded to the dev server and kept in the git-ignored `.tnj-staging/` folder (not in the browser) until you publish, when it moves to `public/published/<address>/audio/`.

The publish endpoints exist only under `npm run dev` and only answer requests from this computer that carry the editor's header. Media paths are stored relative to the site root and gain the base path when shown, so the site also works from a sub-path; it is served from the root of thenewjournal.org.

In a poem's text (or a song transcript), a line wrapped in asterisks, like `*This poem was previously published in …*`, shows in italics.

**Add a piece** lets you add writing, artwork, films, or songs to a growing issue (up to 200 pieces). Select any piece in the contents list to edit it, move it up/down, or remove it with an undo option. Open finished pieces in the reader. Existing two-poem drafts migrate automatically without changing their piece IDs.

Drafts save in this browser until you publish. **Download issue** saves a portable JSON copy including embedded images (an uploaded song is referenced by its path, not copied into the file); **Restore issue** validates and opens downloaded files up to 8 MB, with confirmation before replacing existing work. A cover is optional. JPG, PNG, and WebP images under 1 MB are supported. Films use a YouTube link (shown as a still until the visitor presses play, then played through youtube-nocookie.com) or a direct HTTPS MP4/WebM link; other video-platform pages such as Vimeo are not supported. Songs use a direct HTTPS audio link or an uploaded audio file. Issue files saved before songs or publishing existed still restore. **Start over** clears the draft after confirmation.

The reader supports arrow keys, a contents panel, direct links to pieces, and bookmarks saved on the current device. Motion follows the visitor's reduced-motion preference. The editor animates piece arrivals, removals, reordering, selection, preview changes, save confirmation, image arrivals, and control feedback. Writing appears immediately while typing.

## Local development

```sh
npm install
npm run dev
```

```sh
npm run build
npm run lint
npm run check:preview
```

## Shared preview deployment

The separate `../journal-share-preview` checkout contains the published static export and Sites identity in `.openai/hosting.json`. The export uses SPA fallback so reader and editor links survive reloads. Source work stays in this repository; rebuild and refresh that export before publishing changes through the Sites workflow.

On October 2, 2026, desktop and 390px phone views were inspected in the browser. Cover entry, page navigation, contents jumps, keyboard text scrolling, and the continue-reading link were exercised. Build, lint, draft migration, portable files, reordering, undo, validation, one-page writing of any length, reading-position restoration, and both reader render checks passed. Real contributor artwork and film remain forthcoming.
