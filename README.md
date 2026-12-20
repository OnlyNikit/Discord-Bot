# 🤖 CodeMate Bot

A Discord bot for learning communities. Stack: Node.js, discord.js, MongoDB (Mongoose), Gemini AI (optional).

**Features:** Welcome message • Daily check-in • Streak • Profile • Stats • XP, levels and badges • Leaderboard (8 categories with comparison) • Goals • Challenges • Quiz (topic and domain based, with AI generator) • **LeetCode (link account, XP, daily question from your topics, own leaderboard)** • Admin tools (announce, poll, warn, mute, slowmode, reports, dashboard)

**Contents:** A) Setup → B) Run locally → C) Hosting (FadeHost / Render) → D) How to use each feature → E) Configuration → F) Troubleshooting → G) File guide

> **Language note:** everything is in simple English: this README, the `.env.example` file, the comments inside every code file, the bot's replies in Discord, and the log messages.

---

## Part A: Setup (do this before hosting)

### Step 1: Create the Discord bot
1. Open https://discord.com/developers/applications → **New Application** → name it `CodeMate`.
2. Go to the **Bot** tab → **Reset Token** → copy the token. This is `DISCORD_TOKEN`.
   ⚠️ The token is a password. Never share it or push it to GitHub. If it leaks, click Reset Token again.
3. On the same **Bot** page, turn **Server Members Intent** **ON** and save. Without it the welcome message and bot startup will fail.
4. Go to **General Information** → copy the **Application ID**. This is `CLIENT_ID`.
5. **Add the bot to your server.** Replace `APPLICATION_ID` with your Application ID in this link and open it:
   ```
   https://discord.com/oauth2/authorize?client_id=APPLICATION_ID&scope=bot%20applications.commands&permissions=1099511647248
   ```
   It grants: View Channels, Send Messages, Embed Links, Manage Channels (slowmode) and Timeout Members (mute). The bot also prints this link in its logs on startup.
   - **Bot already added earlier?** Server Settings → Roles → the bot's role → turn on "Manage Channels" and "Timeout Members".
   - **For `/mute` to work,** the bot's role must be **above** the member's role (Server Settings → Roles → drag it up).

### Step 2: Collect your Discord IDs
In Discord: Settings → Advanced → turn **Developer Mode** ON. Then right-click and choose **Copy ID**:
- Your **server** name → `GUILD_ID` (the server ID, not a channel ID)
- Welcome **channel** → `WELCOME_CHANNEL_ID`
- Rules **channel** → `RULES_CHANNEL_ID`
- (Optional) a private mods-only **channel** → `MOD_LOG_CHANNEL_ID` (warn, mute and report logs are posted there)

### Step 3: Create a free MongoDB Atlas database
1. Sign up at https://www.mongodb.com/atlas and create an **M0 (Free)** cluster.
2. **Database Access** → Add New Database User → choose a username and password (use only letters and numbers in the password) → role: Read and write to any database.
3. **Network Access** → Add IP Address → **Allow Access From Anywhere** (`0.0.0.0/0`).
4. **Database** → **Connect** → **Drivers** → copy the connection string:
   ```
   mongodb+srv://myuser:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```
5. Replace `<password>` with your real password and add the database name `codemate` between `.net/` and `?`:
   ```
   mongodb+srv://myuser:MyPass123@cluster0.abcde.mongodb.net/codemate?retryWrites=true&w=majority
   ```
   This full line is your `MONGODB_URI`.

### Step 4 (optional): Get a Gemini API key
Needed only for the AI quiz generator (`/quizadmin generate`).
1. Go to https://aistudio.google.com/apikey → **Create API key** → copy it. This is `GEMINI_API_KEY`.
2. The default model is `gemini-3.5-flash-lite`. Google changes model names over time. If you get a "model not found" error, check https://ai.google.dev/gemini-api/docs/models and put a current model name in `GEMINI_MODEL`.
3. Without a key the rest of the bot works normally. You can still add questions by hand with `/quizadmin add`.

### Step 5: Fill in the environment file
All keys are listed, with comments, in **`.env.example`**.
- **Locally:** copy it to `.env` and type each value after the `=`.
- **On a host:** do not upload the file. Add each key and its value in the host's **Environment** section (paste only `KEY` and `VALUE`, not the `#` comment lines).

| Key | Required? | What it is | Where to find it |
|---|---|---|---|
| `DISCORD_TOKEN` | ✅ | Bot token | Developer Portal → Bot → Reset Token |
| `CLIENT_ID` | ✅ | Application ID | Developer Portal → General Information |
| `GUILD_ID` | ✅ | Your **server** ID | Right-click server → Copy Server ID |
| `MONGODB_URI` | ✅ | Database connection string | MongoDB Atlas → Connect → Drivers |
| `WELCOME_CHANNEL_ID` | Optional | Where welcome messages go | Right-click channel → Copy Channel ID |
| `RULES_CHANNEL_ID` | Optional | Rules channel linked in the welcome message | Right-click channel → Copy Channel ID |
| `MOD_LOG_CHANNEL_ID` | Optional | Private channel for warn/mute/report logs | Right-click channel → Copy Channel ID |
| `GEMINI_API_KEY` | Optional | Quiz AI generator | https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Optional | Gemini model name (empty = default) | Google's model list |
| `LEETCODE_API_URL` | Optional | Only if you use your own LeetCode proxy (empty = leetcode.com) | Most people leave it empty |
| `AUTO_REGISTER_COMMANDS` | Optional | `false` = do not register commands on startup | Default is true |
| `PORT` | Do not set | The host sets it automatically | n/a |

---

## Part B: Run it on your own computer first

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```
Fill in `.env`, then:
```bash
npm start
```
You should see these lines in the console:
`✅ MongoDB connected` → `🏠 The bot is in 1 server(s): ...` → `✅ 25 slash commands registered` → `🤖 ... is online!`
Then try `/help` in Discord. For development use `npm run dev` (restarts when files change).

---

## Part C: Host it online (24/7)

### Push the code to GitHub
```bash
git init
git add .
git commit -m "CodeMate bot"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/codemate-bot.git
git push -u origin main
```
Keep the repository **Private**. Check that `.env` is **not** visible on GitHub (`.gitignore` blocks it). If it is, reset your Discord token immediately.

### Option 1: FadeHost
1. Upload the code or connect your GitHub repository.
2. Open the bot's **Environment** section and add every key from Step 5.
3. Start command: `npm start` (or `node index.js`).
4. **After changing code, press Redeploy.** Restart alone does not pull new code. If you only changed an environment variable, Restart is enough.
5. In the logs look for `✅ ... slash commands registered`, then try `/help` in Discord.

### Option 2: Render (free)
1. https://render.com → **New +** → **Web Service** → choose your repository.
2. Runtime: Node • Build command: `npm install` • Start command: `npm start` • Instance type: **Free** • Region: Singapore.
3. Under **Environment Variables** add the keys from Step 5, plus `NODE_VERSION=20`.
4. Click **Create Web Service** and watch the **Logs**.
5. A free Render service **sleeps after 15 minutes without HTTP traffic**, which takes the bot offline. Create a free monitor at https://uptimerobot.com: type HTTP(s), URL = your Render URL, interval **5 minutes**.
6. Free plan limits: about 750 instance hours per month (roughly one always-on service) and no uptime guarantee. For a larger community, use a paid plan.

Code updates: `git add . && git commit -m "update" && git push`. Render redeploys automatically.

---

## Part D: How to use each feature

### 1. XP, levels and badges
**Hours never give XP.** They are typed in by members and cannot be verified, so they appear only as "Reported Hours" on the profile.

| Activity | XP |
|---|---|
| Daily check-in | 10 |
| Check-in with a proof link | +5 |
| Every 7th streak day (7, 14, 21...) | +30 |
| Goal completed | 50 |
| Challenge completed | 100 |
| Quiz | see the Quiz section |
| LeetCode problem (first solve only) | Easy 5 • Medium 10 • Hard 20 (max 100 per day) |
| Solving the LeetCode daily question | +10 bonus |
| Awarded by an admin (`/xp give`) | Any amount up to 500 per grant |

**Levels** come from total XP: L2 = 100, L3 = 250, L4 = 500, L5 = 900, L6 = 1400, L7 = 2000, L8 = 2800, L9 = 3800, L10 = 5000, then a new level every 1500 XP.
**Commands:** `/rank` (XP, level, progress bar, this week's XP by source) and `/badges`.

**Badges:** 🌱 Beginner (first check-in) • 🔥 Consistent (7-day streak) • ⚡ Dedicated (30-day streak) • 🏆 Champion (5 challenges) • 💻 Builder (first project goal) • 🧠 Quiz Starter (first quiz) • 🎯 Sharp Mind (10+ quizzes with 80%+ accuracy) • 🏅 Domain Master (100 quiz points in one domain) • 🧩 LeetCoder (first LeetCode solve) • 💪 Problem Solver (50 solved) • 🔴 Hard Hitter (first Hard) • 📆 LeetCode Streak (7 days in a row)

### 2. Leaderboard: `/leaderboard category:<choice>` (9 categories)
| Category | Ranked by | Tie-break |
|---|---|---|
| Overall XP | Total XP | Active days |
| Weekly (active days), default | Active days this week | Weekly XP |
| Weekly XP | XP this week | Active days |
| Monthly (active days) | Active days this month | Monthly XP |
| Daily (today) | XP earned today | Total XP |
| Consistency | Total active days | Total XP |
| Current Streak | Current streak | Total XP |
| Quiz Points | Quiz points | Total XP |
| LeetCode Solved | Problems solved through the bot | Total XP |

Every row shows all comparison stats: `Lv` (level) • ⭐ total XP • ⚡ XP for that period • 🔥 streak • 📅 active days • 🧠 quiz points • 💻 LeetCode solved. The stat used for ranking is shown in **bold**.
At the bottom, **"Gap to the person above you"** shows how far behind you are in XP, streak, days, quiz points and LeetCode solved. If you are #1, it shows your lead over second place.
**Ties:** when both the main stat and the tie-break are equal, members share the same rank. Hours are never used for ranking.

**Example:** if everyone checks in for 10 days (same streak), whoever added proof, finished goals or challenges, or played quizzes has more XP and ranks higher on the XP leaderboard.

### 3. Goals: `/goal create | update | view`
- `/goal create title days target [type]`, for example "Complete React Basics", 14 days, 10 topics. Choose type `project` to earn the Builder badge when it is completed.
- `/goal update goal [amount]` adds progress (one update per day per goal, up to 3).
- Rules: max 3 active goals, at least 7 days, target of at least 5. Completing a goal gives **+50 XP** once. A goal past its deadline becomes "expired".

### 4. Challenges
- **Admin:** `/challengeadmin create name target_days window_days [track] [description]`, for example "7-Day Python Challenge": 7 check-in days within 10 days, track Python. Use `/challengeadmin end` to close one.
- **Members:** `/challenge list` → `/challenge join` → then keep using `/checkin` (matching track). Progress updates automatically. Check it with `/challenge progress`. Completing a challenge gives **+100 XP**.

### 5. Quiz
**Students:** `/quiz start domain [topic] [questions]`. Questions appear one by one with A/B/C/D buttons and a 30-second timer, followed by right/wrong, an explanation and a final score. Only you can see your quiz. Use `/quiz stats` for domain-wise accuracy and `/leaderboard category:Quiz Points` for rankings.

**Quiz XP rules** (editable in `src/config.js`):
- Correct answer, on questions you have not already answered correctly: easy +1, medium +2, hard +3.
- Completion bonus +5 (needs at least one new correct answer). Perfect score bonus +10 (3 or more questions).
- Maximum **30 quiz XP per day**. Questions you answered correctly before give no XP again.
- If you quit midway, you are scored on the questions you answered, with no completion bonus.

**Admin: building the question bank**
1. **Manually:** `/quizadmin add` (domain, topic, difficulty, question, 4 options, correct answer, explanation). It is approved immediately.
2. **With AI:** `/quizadmin generate domain topic difficulty [count]`. Gemini creates **draft** questions.
3. `/quizadmin review` shows drafts one at a time with **Approve / Reject / Skip** buttons. Only approved questions reach students. **AI can be wrong, so always review.**
4. `/quizadmin bank` shows the question counts per domain.
Aim for at least 10 to 15 approved questions per domain before launching.

### 6. LeetCode: `/leetcode ...`
Everything is inside ONE command, so it cannot clash with any other command.

**Connect your account (2 steps, about 1 minute)**
1. `/leetcode link username:<your LeetCode username>`. The bot gives you a short code like `CodeMate-A1B2C3`.
2. On LeetCode: **Profile → Edit Profile → Summary**, paste the code and save. Then run `/leetcode verify`. (This proves the account is yours. You can delete the code afterwards.)

**Earn XP**
- Solve problems on LeetCode, then run `/leetcode sync`. Each problem gives XP **once**: 🟢 Easy 5 • 🟡 Medium 10 • 🔴 Hard 20. Max 100 problem XP per day (more problems still count as solved).
- **Problems you solved before linking also count.** When you run `/leetcode verify`, the bot reads your Easy / Medium / Hard totals from LeetCode and gives the same XP once (for example 40 Easy + 30 Medium + 10 Hard = 700 XP). They add to total XP, level and the solved counts, but are dated in the past, so they do not fill the weekly or daily leaderboards. Linking again never gives them twice. To switch this off, set `importHistory: false` in `src/config.js`.
- New problems count from the moment you verified. The bot reads your latest 20 accepted submissions, so sync at least once a day.
- LeetCode XP goes into total XP, level, `/rank`, `/profile`, the weekly/daily XP leaderboards and badges like any other XP.

**Daily question from your own topics**
- `/leetcode topics add|remove|view|clear`: pick up to 5 topics (Array, Dynamic Programming, Graph...). Start typing and suggestions appear.
- `/leetcode difficulty`: Auto, Easy, Medium, Hard or Mix. **Auto** starts with Easy and grows with you (Easy until 20 Easy solved, then Medium, then Medium + Hard).
- `/leetcode daily`: one question per day, rotating through your topics. It stays the same all day and a **new one comes tomorrow**. Questions never repeat, and paid-only problems are skipped. Buttons: **Open on LeetCode**, **I solved it** (syncs and gives +10 bonus) and **Another** (3 times a day, for example if you already solved it).

**Rankings and profile**
- `/leetcode profile [user]`: LeetCode totals, bot-counted Easy/Medium/Hard, LeetCode XP, rank, streak, today's question, topics.
- `/leetcode leaderboard category:<choice>`: LeetCode XP • Problems solved • This week • This month • Streak • Easy • Medium • Hard. Every row also shows level, total XP, solved split, LeetCode XP and streak, with the "Gap to the person above you" section.
- The normal `/leaderboard`, `/rank` and `/profile` also show 💻 LeetCode, so everything is counted together. `/leetcode unlink` removes the link (XP and solved problems stay).

LeetCode has no official public API, so the bot uses the same public endpoint as the website. If it ever stops working, only `src/services/leetcodeService.js` needs a fix.

### 7. Admin tools (only for people with the "Manage Server" permission)
| Command | What it does |
|---|---|
| `/announce message [title] [channel] [ping]` | Sends an announcement embed (optional @everyone / @here ping) |
| `/poll question option1 option2 ... [hours] [multiple]` | Creates a native Discord poll (2 to 5 options) |
| `/warn user reason` | Saves a warning, DMs the member, logs to the mod-log channel |
| `/warnings user` | Lists a member's warnings |
| `/mute user minutes [reason]` and `/unmute user` | Applies or removes a timeout (max 28 days) |
| `/slowmode seconds [channel]` | Sets slowmode (0 turns it off) |
| `/xp give user amount reason` | Gives a member XP at your own discretion (1 to 500 per grant) |
| `/xp remove user amount reason` | Takes XP back (never goes below 0) |
| `/xp history user` | Shows a member's last 10 manual XP changes |
| `/report reason [user]` | **Any member** can report a problem or person to the mods |
| `/admin dashboard` | Total, active and new members, daily check-ins, weekly engagement, reported accounts, warnings, quiz, challenge and LeetCode stats |
| `/admin reports` and `/admin resolve report_no` | View open reports and resolve them |
| `/challengeadmin`, `/quizadmin` | See sections 4 and 5 |

**Manual XP (`/xp`) in detail**
- Use it to reward things the bot cannot see: helping another member, winning an event, a great project.
- `reason` is required and is shown publicly, so the community can see why XP was given. The member is pinged.
- Each change is recorded (who, how much, why) and also posted to the mod-log channel if you set one. `/xp history` shows the record.
- Limits: 1 to 500 XP per grant (change `xp.manualMax` in `src/config.js`), you cannot give XP to yourself or to bots, and removing XP never takes a member below 0.
- Manual XP counts in total XP, level and the XP leaderboards like any other XP.

---

## Part E: Configuration
Everything lives in `src/config.js`. You do not need to touch other code.
- `xp`: XP for check-in, proof, streak bonus, goal and challenge, plus `manualMax` (largest single `/xp give`)
- `levels` and `levelStep`: level thresholds
- `quiz`: timer, question limits, quiz XP, daily cap
- `leetcode`: XP per difficulty, daily bonus, daily XP cap, topic list, max topics, auto-difficulty thresholds
- `goals`: max goals, min and max days, target limits
- `tracks`: the domains used by both check-in and quiz
- `rules`: the text shown by `/rules`

Redeploy or restart after changing it. To add a badge, edit `src/data/badges.js` and the conditions in `src/services/badgeService.js`.

**Older data:** check-ins made before the XP system existed do not earn XP retroactively. Those members start from 0 XP.

---

## Part F: Troubleshooting
| Problem | Solution |
|---|---|
| `These environment variables are missing` | A required key is empty or misspelled. Check the 4 required keys. |
| `Used disallowed intents` | Developer Portal → Bot → turn **Server Members Intent** ON. |
| `An invalid token was provided` | The token is wrong. Reset Token and paste the new one (no spaces). |
| `MongooseServerSelectionError` or `bad auth` | In Atlas allow `0.0.0.0/0` under Network Access, and check the password and connection string. |
| Logs say the bot is not in the `GUILD_ID` server | `GUILD_ID` is wrong. Use the server ID shown in the `🏠 The bot is in ...` log line. |
| `Missing Access` when registering commands | The bot is not in that server. Use the invite link printed in the logs. |
| New commands do not appear in Discord | Did you Redeploy? Do the logs show `25 slash commands registered`? Refresh Discord with Ctrl+R. |
| Admin commands are hidden | You need the "Manage Server" permission. |
| `/mute` says it cannot mute | Move the bot's role above the member's role and give it "Timeout Members". |
| `/poll` fails | The bot needs Send Messages and Send Polls permission in that channel. |
| `/quiz start` says no approved questions | Add some with `/quizadmin add`, or use `generate` then `review`. |
| `/quizadmin generate` errors | The bot now replies with the exact reason and a fix. Common ones: key not set or not restarted after adding it; wrong or expired key (make a new one at https://aistudio.google.com/apikey); quota used up (try later); server region not supported by Gemini; old model name (the bot tries to find a current "flash" model by itself, or leave `GEMINI_MODEL` empty). Details also appear in the host logs as `Gemini API ...`. |
| `/leetcode link` says LeetCode did not answer or returned an error | LeetCode is slow or blocks your host for a moment. Wait a minute and try again. If it keeps failing, your host may be blocked by LeetCode: set `LEETCODE_API_URL` to your own proxy. |
| `/leetcode verify` cannot find the code | Paste the code in LeetCode → Edit Profile → **Summary**, save, wait a few seconds, then verify again. The code expires after 30 minutes. |
| `/leetcode sync` finds nothing | Only accepted submissions made on or after the day you verified count, and only the latest 20 are read. Already counted problems never give XP twice. |
| No welcome message | Is Server Members Intent on? Is `WELCOME_CHANNEL_ID` a channel ID? Can the bot send messages there? |
| Bot goes offline after a few hours (Render) | Add the 5-minute UptimeRobot monitor. |

---

## Part G: File guide
| File | Purpose |
|---|---|
| `index.js` | Entry point: env check, loads commands and events, health server, database, login, registers commands |
| `deploy-commands.js` | Registers commands manually (`npm run deploy`) |
| `Procfile`, `render.yaml`, `.env.example` | Hosting config and environment template |
| `src/config.js` | All settings (XP, levels, quiz, goals, tracks, rules) |
| `src/server.js` | Small health-check web server for hosts |
| `src/database/connect.js` | MongoDB connection |
| `src/models/User.js` | Member: streak, XP, quiz points, badges |
| `src/models/CheckIn.js` | Daily check-ins (one per day) |
| `src/models/XPLog.js` | XP ledger (who, how much, why) |
| `src/models/Goal.js` | Personal goals |
| `src/models/Challenge.js`, `ChallengeEntry.js` | Challenges and each member's progress |
| `src/models/Question.js`, `QuizAttempt.js` | Quiz question bank and attempts |
| `src/models/Warning.js`, `Report.js` | Moderation records |
| `src/data/badges.js` | Badge list |
| `src/services/xpService.js` | The single way XP is awarded |
| `src/services/badgeService.js` | Badge conditions |
| `src/services/challengeService.js` | Updates challenge progress on check-in |
| `src/services/quizService.js` | Picks and shuffles questions, calculates quiz rewards |
| `src/services/geminiService.js` | Creates draft questions with Gemini |
| `src/services/leetcodeService.js` | LeetCode API, link + verify, sync to XP, daily question picker |
| `src/models/LeetCodeSolve.js`, `LeetCodeDaily.js` | Solved LeetCode problems and the daily question of each member |
| `src/utils/lcStats.js` | LeetCode streak and solved-count helpers |
| `src/utils/dates.js`, `streak.js`, `levels.js` | Date, streak and level helpers |
| `src/utils/permissions.js`, `modLog.js` | Admin check and mod-log posting |
| `src/utils/validateEnv.js`, `registerCommands.js`, `userHelper.js` | Env check, command registration, user lookup |
| `src/events/*.js` | Ready, welcome (guildMemberAdd), command and autocomplete handler |
| `src/commands/*.js` | One file per command (25 commands) |

**Adding a command:** create a new file in `src/commands/` that exports `data` and `execute`, then redeploy. The loader picks it up automatically.

## Limitations
- Hours are self-reported and unverified, so they are not used for XP or ranking.
- LeetCode only shares totals for old solves, so the exact old problems are unknown: the daily question can include a problem you solved long ago (use the Another button). Sync reads only the latest 20 accepted submissions. Contest results are not counted.
- AI-generated quiz questions can be wrong, so review them before approving.
- Reminders and the weekly report (Phase 6) are not built yet.
