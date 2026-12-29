/** Loads YouTube only after the reader presses play, in its no-cookie mode. */
export const YouTube = ({ id, title }: { id: string; title: string }) => (
  <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
);
