import { createClient } from '@supabase/supabase-js';

// Подключение к Supabase. Адрес проекта и publishable key берутся из .env.local
// (шаблон — .env.example). Publishable key рассчитан на браузер: данные защищают
// права и политики RLS в базе (sql/schema.sql), а не секретность ключа.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);

// Сессия входа хранится в localStorage браузера (ключ sb-<проект>-auth-token)
// и обновляется библиотекой сама.
export const supabase = supabaseConfigured ? createClient(url, key) : null;
