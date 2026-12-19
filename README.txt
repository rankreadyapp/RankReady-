RANKREADY SETUP

PUT IT ONLINE (GitHub Pages)
1. Unzip RankReady.zip.
2. In your GitHub repository, choose Add file > Upload files. Select every file
   in the folder (there are no subfolders) and commit.
3. Open Settings > Pages. Choose "Deploy from a branch", your main branch,
   "/ (root)", then Save. Your site address appears there shortly after.

INSTALL ON IPHONE
Open the address in Safari, tap Share, then Add to Home Screen. Open the app
from the new icon BEFORE you sign up: iPhone keeps Safari's saved data separate
from the Home Screen app's. Needs iOS 16.4 or later.

ADD FLASHCARDS
1. Name the file like  F_202-18__Desk_officer.xlsx
   Columns: Section | Procedure number | Question | Answer
2. Upload it next to the other files and add its name on a new line in decks.txt.
To try a deck on one device only, use Menu > Add Excel files on this device.

ADD QUESTIONS
Name the file like  Q_202-18__Desk_officer.xlsx
Columns: Section | Procedure number | Question | A | B | C | D | Correct | Explanation
Correct is the letter of the right choice. Explanation is optional.
The two included .xlsx files are samples. Replace them with your own.

REAL ACCOUNTS (optional)
Without this step, an account exists only on the device that created it.
1. Create a project at supabase.com.
2. Copy its Project URL and its anon / publishable key into config.js. Never use
   the service_role / secret key: config.js is public.
3. In Supabase's Authentication URL settings, set the Site URL to your website
   address and add the same address to the allowed redirect URLs.

IMPORTANT
Files on GitHub Pages are public. Signing in controls what the app shows, but
someone who knows a deck's web address can download it without signing in.
