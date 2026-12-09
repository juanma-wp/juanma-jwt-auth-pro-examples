/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WP_BASE_URL?: string
  readonly VITE_DEBUG?: string
  readonly VITE_PAGES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
