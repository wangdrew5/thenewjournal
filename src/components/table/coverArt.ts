import type { Publication } from "../../data/publications";
import tideDoor from "../../assets/table/tide-door.webp";
import nightWhale from "../../assets/table/night-whale.webp";

export function coverArt(publication: Publication) {
  return publication.coverSrc || (publication.issueNumber === "01" ? nightWhale : tideDoor);
}
