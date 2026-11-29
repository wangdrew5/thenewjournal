import type { Publication } from "../data/publications";
import { magazinePages } from "./magazine";

import { galleryPath, readerPath } from "./publicPages";

export const READING_KEY = "tnj:reading:v1";

export function rememberReadingPosition(publicationId: string, pieceId: string, gallery: boolean | "catalog" = false) {
  try {
    localStorage.setItem(READING_KEY, JSON.stringify({ version: 1, publicationId, pieceId, gallery }));
  } catch { /* Reading stays available when browser storage is disabled. */ }
}

// A delayed scroll or an old tab must never replace a newer piece or gallery visit.
function matchingBookmark(publicationId: string, pieceId: string) {
  const value = JSON.parse(localStorage.getItem(READING_KEY) ?? "null");
  return value?.version === 1 && !value.gallery && value.publicationId === publicationId && value.pieceId === pieceId ? value : null;
}

export function savedReadingDepth(publicationId: string, pieceId: string): number {
  try {
    const depth = matchingBookmark(publicationId, pieceId)?.depth;
    return typeof depth === "number" && depth >= 0 && depth <= 1 ? depth : 0;
  } catch { return 0; }
}

export function saveReadingDepth(publicationId: string, pieceId: string, depth: number) {
  try {
    const bookmark = matchingBookmark(publicationId, pieceId);
    if (bookmark && (bookmark.depth ?? 0) !== depth)
      localStorage.setItem(READING_KEY, JSON.stringify({ ...bookmark, depth }));
  } catch { /* The work remains readable without storage. */ }
}

export function readingPosition(raw: string | null, publications: Publication[]) {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || value.version !== 1) return null;
    const publication = publications.find((p) => p.id === value.publicationId);
    if (!publication) return null;
    const pages = magazinePages(publication);
    const index = pages.findIndex((p) => p.piece?.id === value.pieceId);
    if (index < 1) return null;
    const page = pages[index];
    const catalog = value.gallery === "catalog";
    const to = catalog
      ? galleryPath(publication, page.piece!)
      : readerPath(publication, page.piece) + (value.gallery === true ? "?view=gallery" : "");
    return { publication, page, index, total: pages.length - 1, catalog, to };
  } catch { return null; }
}
