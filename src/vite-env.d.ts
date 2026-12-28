/// <reference types="vite/client" />

interface Window {
  /** Pictures index.html asked for before the app arrived, by address. */
  earlyArt?: Record<string, Promise<Blob> | undefined>;
}
