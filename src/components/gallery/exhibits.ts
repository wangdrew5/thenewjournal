import type { Piece, Publication } from "../../data/publications";

export type Room = Piece["type"] | "entrance";
export type Exhibit = {
  publication: Publication;
  piece?: Piece;
  catalogSize?: number;
  variant: number;
};
export function exhibitsFor(publication: Publication): Exhibit[] {
  const counts = { poem: 0, art: 0, film: 0, song: 0 };
  return publication.pieces.map((piece) => ({
    publication,
    piece,
    variant: counts[piece.type]++ % 2,
  }));
}
