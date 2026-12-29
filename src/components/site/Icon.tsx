const PATHS = {
  back: "M15 5l-7 7 7 7", forward: "M9 5l7 7-7 7", moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",
  sound: "M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11", mute: "M4 9.5v5h4l5 4v-13l-5 4zM17 9.5l5 5M22 9.5l-5 5",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", news: "M5 6h14M5 11h14M5 16h9", paper: "M4 5h13v15H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2M8 9h5M8 13h5",
  theme: "M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.6-2.2-.5-1.4.4-2.8 2-2.8H18a2 2 0 0 0 2-2c0-5-3.6-9-8-9zM8 11h.01M11 8h.01M15 8.5h.01",
  team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M17.5 14.3c2.2.7 3.5 2.9 3.5 5.7",
  search: "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5", video: "M4 6h16v12H4zM10 9.5l5 2.5-5 2.5z", play: "M8 5l12 7-12 7z",
  close: "M6 6l12 12M18 6L6 18", minus: "M5 12h14", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", pencil: "M4 20l1-5L16 4l4 4L9 19z", crop: "M7 3v14h14M3 7h14v14",
  plus: "M12 5v14M5 12h14", front: "M4 4h16v7H4zM4 15h7v5H4zM15 15h5v5h-5z", store: "M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3", info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.6v.01", up: "M5 15l7-7 7 7", down: "M5 9l7 7 7-7",
  key: "M14 10a4 4 0 1 0-3.5 4L9 15.5V18H6.5v2.5H4V17l6-6", out: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9", check: "M5 12.5l4.5 4.5L19 7.5",
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
