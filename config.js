// ---- RankReady settings: the only code file you should need to edit ----
window.RANKREADY = {
  // Real accounts (optional). Create a free project at supabase.com and paste
  // its Project URL and its anon / publishable key here.
  // NEVER paste the "service_role" or "secret" key: this file is public.
  // Left blank, accounts are saved only on the device that created them.
  supabaseUrl: '',
  supabaseKey: '',

  // Names shown for each Patrol Guide section.
  sections: {
    '202': 'Duties and Responsibilities',
    '304': 'General Regulations',
    '305': 'Uniforms and Equipment'
  },

  // Procedure names, shown under the number on each card.
  // Add one line per procedure: 'number': 'NAME',
  procedures: {
    '202-18': 'DESK OFFICER',
    '305-14': 'MOURNING BANDS'
  },

  // Words on the home screen's start button.
  startButton: 'Ready to start Angelica 💪💪',

  // Home screen quotes. Put **stars** around bold words.
  // With more than one, the app shows a different one each day.
  quotes: [
    'This **exam** doesn’t decide your future—your preparation does.'
  ]
};
