/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_PROJECT_ID: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_PRIVATE_STUFF_PASSWORD?: string;
  readonly VITE_OWNER_PASSWORD?: string;
  readonly VITE_HACKS_PASSWORD?: string;
  readonly VITE_DEBUG_PANEL_PASSWORD?: string;
  readonly VITE_SERVICE_PANEL_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
