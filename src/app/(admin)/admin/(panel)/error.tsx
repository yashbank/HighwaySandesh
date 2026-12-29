"use client";

export default function PanelError({ retry }: { error: Error; retry: () => void }) {
  return <div className="card stack" role="alert"><h2>यह पेज अभी नहीं खुला</h2><p>थोड़ी देर बाद फिर कोशिश करें। This page did not open; please try again.</p><p><button className="bt" onClick={retry}>फिर कोशिश करें</button></p></div>;
}
