/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GATEWAY_API_BASE?: string;
  readonly VITE_GATEWAY_WS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
