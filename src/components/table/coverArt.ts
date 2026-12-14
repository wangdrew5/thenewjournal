import type { Publication } from "../../data/publications";
import tideDoor from "../../assets/table/tide-door.svg";
import nightWhale from "../../assets/table/night-whale.svg";

export function coverArt(publication: Publication) {
  return publication.coverSrc || (publication.issueNumber === "01" ? nightWhale : tideDoor);
}
