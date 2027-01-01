/* ==========================================================================
   Steav Street — Cambodia Crossy Road
   src/supabase_config.js: Supabase Global Leaderboard connection config.

   How to enable the global leaderboard:
     1. Create a free Supabase project at https://supabase.com
     2. Run supabase/schema.sql in Project -> SQL Editor
     3. Paste your Project URL and anon (public) key below
        (Project -> Settings -> API)
     4. Commit & redeploy to Vercel (stays 100% static — no build step!)

   Note: The anon key is designed to be public in browser apps ONLY when
   paired with the Row Level Security (RLS) policies in supabase/schema.sql.
   Never put your service_role key here!
   ========================================================================== */
(function (root) {
  'use strict';

  var SS = (root.SS = root.SS || {});

  SS.SUPABASE_CONFIG = {
    url: 'https://jrehsjqkpfjmecdeijbm.supabase.co',
    anonKey: 'sb_publishable_5b1KQs0g_q7zaIj9oIFJ4g_XmOKMhTw',
    table: 'leaderboard_scores',
    limit: 15
  };
})(typeof window !== 'undefined' ? window : globalThis);
