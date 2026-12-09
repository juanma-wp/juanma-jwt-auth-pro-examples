/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WP_BASE_URL?: string
  readonly VITE_DEBUG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
