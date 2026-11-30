import type { IssueTheme, Piece, Publication } from "../data/publications";
export interface MagazinePage {
  id: string;
  piece?: Piece;
}
export const themeNames: Record<IssueTheme, string> = {
  surreal: "Surreal",
  museum: "Gallery",
  dream: "Dream rooms",
};
/** The cover style an issue wears on the table and as it opens: only the Gallery edition differs. */
export const coverLook = (theme: IssueTheme = "surreal") => (theme === "museum" ? "museum" : "surreal");
// One page per piece, however long: a long poem scrolls inside its page rather than being
// split across several.
export function magazinePages(publication: Publication): MagazinePage[] {
  return [
    { id: "cover" },
    ...publication.pieces.map((piece): MagazinePage => ({ id: piece.id, piece })),
  ];
}
export function pageFromQuery(pages: MagazinePage[], pieceId: string | null): number {
  if (!pieceId) return 0;
  return Math.max(0, pages.findIndex((page) => page.piece?.id === pieceId));
}
