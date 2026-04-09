/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_COLYSEUS_URL: string;
  readonly VITE_COLYSEUS_HTTP: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
