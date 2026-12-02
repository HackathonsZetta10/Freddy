/// <reference types="vite/client" />

// Variables de entorno de Supabase (demo en vivo). Si falta alguna, la app funciona en modo local.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
