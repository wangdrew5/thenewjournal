import "./gallerywall.css";

// Soft pools of light sit behind the work and stay fixed as visitors scroll.
export default function GalleryWall() {
  return <div className="gw-wall" aria-hidden="true"><div className="wall-light" /></div>;
}
