import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { galleryPath, workSlug } from "../lib/publicPages";
import { useJournal } from "../lib/useJournal";
import SurrealReader from "../components/surreal/SurrealReader";
import GalleryReader from "../components/gallery/GalleryReader";
import { SongAudioProvider } from "../lib/SongAudioProvider";

// Each issue theme has its own reading engine: the Surreal edition is a
// page-flip book over dreamscapes; the Dream rooms and Gallery editions are
// rooms on a revolving stage.
export default function PublicationViewer() {
  const { pubId, slug } = useParams();
  const [query] = useSearchParams();
  const { publications } = useJournal();
  const publication = publications.find((p) => p.id === pubId);
  if (!publication || !publication.pieces.length)
    return <Navigate to="/" replace />;
  const work = slug ? publication.pieces.find(piece => workSlug(publication, piece) === slug) : undefined;
  if (slug && !work)
    return <Navigate to={`/publication/${publication.id}/`} replace />;
  if (work && query.get("view") === "catalog")
    return <Navigate to={galleryPath(publication, work)} replace />;
  // One audio player per visit to an issue; leaving the issue stops any song.
  return (
    <SongAudioProvider key={publication.id}>
      {publication.theme === "dream" || publication.theme === "museum" || query.get("view") === "gallery" ? (
        <GalleryReader publication={publication} />
      ) : (
        <SurrealReader publication={publication} />
      )}
    </SongAudioProvider>
  );
}
