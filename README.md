# 🤖 CodeMate Bot (Phase 1–3)

Discord learning-community bot: **Welcome, Check-in, Streak, Profile, Leaderboard, Stats**.
Stack: Node.js, discord.js, MongoDB (Mongoose).

Is README mein dono cheezein hain: **local chalana** aur **online host karna (deploy)**.

---

## Part A — Bot aur Database ki tayyari (ye dono kaam hosting se pehle karne hain)

### Step 1: Discord Bot banao
1. https://discord.com/developers/applications kholo → **New Application** → naam `CodeMate`.
2. Left side **Bot** → **Reset Token** → token copy karke kahin safe rakho. Ye hai `DISCORD_TOKEN`.
   ⚠️ Token password jaisa hai. Kisi ko mat dikhao, GitHub pe mat daalo. Leak ho jaye toh turant Reset Token karo.
3. Isi **Bot** page pe neeche **Privileged Gateway Intents** mein **SERVER MEMBERS INTENT** ko **ON** karo → Save. (Iske bina welcome message aur bot start dono fail honge: "Used disallowed intents".)
4. **General Information** → **Application ID** copy karo. Ye hai `CLIENT_ID`.
5. **OAuth2 → URL Generator**:
   - Scopes: `bot` aur `applications.commands`
   - Bot Permissions: `View Channels`, `Send Messages`, `Embed Links`
   - Neeche jo link bane use browser mein kholo aur bot ko apne server mein add karo.

### Step 2: Discord IDs nikalo
1. Discord → Settings → Advanced → **Developer Mode** ON.
2. Server ke naam pe right-click → **Copy Server ID**. Ye hai `GUILD_ID`.
3. Welcome channel pe right-click → **Copy Channel ID**. Ye hai `WELCOME_CHANNEL_ID`.
4. Rules channel pe right-click → **Copy Channel ID**. Ye hai `RULES_CHANNEL_ID`.

### Step 3: MongoDB Atlas (free database) banao
Hosting pe tumhare laptop ka MongoDB kaam nahi karega, isliye cloud database chahiye.
1. https://www.mongodb.com/atlas pe sign up karo → **Create** cluster → **M0 (Free)** chuno → region Mumbai (ya paas wala) → Create.
2. **Database Access** → **Add New Database User** → username aur password do (password mein sirf letters/numbers rakho, special characters se connection string mein dikkat aati hai) → Read and write to any database.
3. **Network Access** → **Add IP Address** → **Allow Access From Anywhere** (`0.0.0.0/0`) → Confirm.
   (Hosting platform ka IP badalta rehta hai, isliye ye zaroori hai.)
4. **Database** → apne cluster pe **Connect** → **Drivers** → connection string copy karo. Kuch aisa dikhega:
   ```
   mongodb+srv://myuser:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```
5. `<password>` ki jagah apna asli password daalo, aur `.net/` ke baad `?` se pehle database ka naam likho:
   ```
   mongodb+srv://myuser:MyPass123@cluster0.abcde.mongodb.net/codemate?retryWrites=true&w=majority
   ```
   Ye poori line hai `MONGODB_URI`.

---

## Part B — Pehle apne laptop pe chala ke dekho (recommended)

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
```
`.env` file kholo aur Part A ki values bharo (`=` ke baad, bina quotes ke, comment `#` wali line hata do):
```
DISCORD_TOKEN=abc...
CLIENT_ID=123...
GUILD_ID=456...
MONGODB_URI=mongodb+srv://...
WELCOME_CHANNEL_ID=789...
RULES_CHANNEL_ID=101...
```
Phir:
```bash
npm start
```
Console mein `✅ MongoDB connected`, `✅ 8 slash commands register ho gayi` aur `🤖 CodeMate#1234 online hai!` dikhna chahiye. Discord mein `/help` try karo.
(Development ke liye `npm run dev` use karo, file badalte hi restart ho jaata hai.)

---

## Part C — Online host karo (24x7 chalane ke liye)

Bot ko hamesha chalna chahiye, isliye usse ek server/hosting chahiye. Neeche **Render (free)** ka poora tareeka hai.

### Step 1: Code GitHub pe daalo
1. https://github.com pe account banao → **New repository** → naam `codemate-bot` → **Private** rakho → Create.
2. Project folder mein terminal kholo:
   ```bash
   git init
   git add .
   git commit -m "CodeMate bot"
   git branch -M main
   git remote add origin https://github.com/TUMHARA_USERNAME/codemate-bot.git
   git push -u origin main
   ```
3. Check karo: GitHub pe `.env` file **nahi** dikhni chahiye (`.gitignore` use rok deta hai). Agar dikhe toh turant Discord token Reset karo.

### Step 2: Render pe deploy karo
1. https://render.com pe GitHub se sign up karo.
2. **New +** → **Web Service** → apna `codemate-bot` repo chuno → Connect.
3. Settings bharo:
   | Field | Value |
   |---|---|
   | Name | `codemate-bot` |
   | Region | Singapore (India ke sabse paas) |
   | Branch | `main` |
   | Runtime / Language | Node |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |
4. Neeche **Environment Variables** → **Add Environment Variable** se ye add karo (values Part A wali):
   | Key | Value |
   |---|---|
   | `DISCORD_TOKEN` | bot token |
   | `CLIENT_ID` | application ID |
   | `GUILD_ID` | server ID |
   | `MONGODB_URI` | Atlas connection string (password aur `/codemate` ke saath) |
   | `WELCOME_CHANNEL_ID` | welcome channel ID |
   | `RULES_CHANNEL_ID` | rules channel ID |
   | `NODE_VERSION` | `20` |

   `PORT` mat daalo, Render khud deta hai. Slash commands bot start hote hi khud register ho jaati hain, alag se `npm run deploy` ki zaroorat nahi.
5. **Create Web Service** dabao. **Logs** tab mein dekho. Ye lines aani chahiye:
   ```
   🌐 Health server port 10000 pe chal raha hai
   ✅ MongoDB connected
   ✅ 8 slash commands register ho gayi
   🤖 CodeMate#1234 online hai!
   ```
6. Discord mein `/help` chalao. Reply aaya toh deploy ho gaya. 🎉

*(Shortcut: repo mein `render.yaml` bhi hai. **New + → Blueprint** se repo chuno, Render settings khud bhar dega, bas env values daalni hongi.)*

### Step 3: Bot ko sone se bachao (UptimeRobot, free)
Render ki free Web Service **15 minute tak koi HTTP request na aaye toh so jaati hai**, aur uske saath bot bhi offline ho jaata hai. Isliye har 5 minute mein use ping karna hoga:
1. Render dashboard mein apni service ka URL copy karo (jaise `https://codemate-bot.onrender.com`). Browser mein khologe toh `{"status":"ok","bot":"online"}` dikhega.
2. https://uptimerobot.com pe free account banao → **Add New Monitor**.
3. Monitor Type: **HTTP(s)**, URL: tumhara Render URL, Monitoring Interval: **5 minutes** → Create.

Ab bot online rahega.

### Free hosting ki limits (jaanna zaroori)
- Render free mein har mahine 750 instance hours milte hain. Ek service 24x7 chale toh lagbhag poore ho jaate hain, isliye **sirf ek hi free service rakho**.
- Free hosting ki uptime guarantee nahi hoti. Kabhi restart ya thoda downtime ho sakta hai. Data safe rehta hai kyunki wo MongoDB Atlas mein hai.
- Serious/bade community ke liye Render ka paid plan lo (paid service sleep nahi hoti, UptimeRobot ki zaroorat nahi). Railway ya apna VPS bhi options hain, unke current plans/pricing unki website pe check kar lena. Is repo mein `Procfile` bhi hai jo Railway jaise platforms ke kaam aata hai (wahan bhi wahi env variables daalne hain).

### Code update kaise push karein
Code badlo → `git add . && git commit -m "update" && git push`. Render khud naya deploy kar deta hai.

---

## Environment variables ek jagah

| Variable | Zaroori? | Kya hai | Kahan se milega |
|---|---|---|---|
| `DISCORD_TOKEN` | ✅ | Bot ka password | Dev Portal → Bot → Reset Token |
| `CLIENT_ID` | ✅ | Bot app ki ID | Dev Portal → General Information |
| `GUILD_ID` | ✅ | Tumhare server ki ID | Server pe right-click → Copy Server ID |
| `MONGODB_URI` | ✅ | Database connection string | MongoDB Atlas → Connect → Drivers |
| `WELCOME_CHANNEL_ID` | Optional | Welcome message kahan jaye | Channel pe right-click → Copy Channel ID |
| `RULES_CHANNEL_ID` | Optional | Welcome mein rules ka link | Channel pe right-click → Copy Channel ID |
| `PORT` | Auto | Hosting khud set karti hai | (kuch mat karo) |
| `AUTO_REGISTER_COMMANDS` | Optional | `false` = start pe commands register nahi | default true |

Local pe ye `.env` file mein, hosting pe dashboard ke Environment section mein.

---

## Problems aaye toh (Troubleshooting)

| Error / Problem | Wajah aur solution |
|---|---|
| `Ye environment variables missing hain` | Env variable ka naam galat ya khaali hai. Spelling check karo. |
| `Used disallowed intents` | Dev Portal → Bot → **Server Members Intent** ON karo. |
| `An invalid token was provided` | Token galat/purana hai. Reset Token karke naya daalo (spaces mat aane do). |
| `MongooseServerSelectionError` | Atlas → Network Access mein `0.0.0.0/0` add karo, aur connection string check karo. |
| `bad auth` ya `Authentication failed` | Atlas user ka password galat hai, ya `<password>` replace nahi kiya. |
| Slash commands Discord mein nahi dikh rahe | `GUILD_ID` galat hai, ya bot invite mein `applications.commands` scope nahi tha. Dobara invite link banao. Discord app restart (Ctrl+R) karo. |
| `DiscordAPIError[50001]: Missing Access` | Bot `GUILD_ID` wale server mein nahi hai. Logs mein `🏠 Bot in ... server(s) mein hai:` line dekho: usme jo server ID dikhe wahi `GUILD_ID` mein daalo. Server list khaali ho toh logs mein diye gaye invite link se bot ko add karo (link mein `bot` + `applications.commands` scope hai). Token aur `CLIENT_ID` ek hi application ke hone chahiye. Isse bot ab crash nahi hota, bas commands register nahi hoti. |
| Hosting panel mein bot "crashed / stopped" | Pehle Logs kholo, `❌` wali line padho. Env value mein extra space ya quotes ho sakte hain (bot ab unhe khud hata deta hai). |
| Welcome message nahi aa raha | Server Members Intent ON hai? `WELCOME_CHANNEL_ID` sahi hai? Bot ko us channel mein Send Messages permission hai? |
| Render pe "No open ports detected" | `npm start` hi Start Command hai? Isme health server hai jo port kholta hai. |
| Bot kuch ghante baad offline | UptimeRobot monitor set nahi hai, ya 5 min interval nahi hai. Step 3 dekho. |

---

## Folder structure – kaunsi file kya karti hai
| File | Kaam |
|---|---|
| `index.js` | Bot start karta hai: env check, commands/events load, health server, DB connect, login |
| `deploy-commands.js` | Manually commands register karne ke liye (`npm run deploy`) |
| `Procfile`, `render.yaml` | Hosting config (Railway/Render) |
| `.env` / `.env.example` | Secrets (token, DB link). `.env` kabhi GitHub pe nahi jaani chahiye |
| `src/config.js` | Tracks, rules, timezone, env values |
| `src/server.js` | Chhota health-check web server (free hosting ke liye) |
| `src/database/connect.js` | MongoDB connection |
| `src/models/User.js` | Member ka profile + streak + totals ka structure |
| `src/models/CheckIn.js` | Har daily check-in ka structure (ek din = ek check-in) |
| `src/utils/validateEnv.js` | Missing env variables pakadta hai |
| `src/utils/registerCommands.js` | Slash commands Discord pe register karta hai |
| `src/utils/dates.js` | Date helpers: aaj, hafta (Mon–Sun), mahina |
| `src/utils/streak.js` | Streak calculate karne ka logic |
| `src/utils/userHelper.js` | User ka record dhundo/bana do |
| `src/events/ready.js` | Bot online hone par log |
| `src/events/interactionCreate.js` | Slash command pakad ke sahi file chalata hai + errors handle |
| `src/events/guildMemberAdd.js` | Welcome message + join date save |
| `src/commands/*.js` | Har command ki apni file |

## Kaise kaam karta hai (short)
- **/checkin** → validate → aaj ka check-in pehle se hai? → `CheckIn` save → `User` ki streak/hours update.
- **Streak rule**: kal check-in tha → +1; aaj pehle ho chuka → same; gap → 1 se restart.
- **Leaderboard**: ranking active days se; hours sirf tie-break ya "Learning Hours" category mein.
- Din ki ginti **IST** mein hoti hai (`src/config.js` mein `timezone`).

## Nayi command kaise add karein
1. `src/commands/` mein nayi file banao. `data` (SlashCommandBuilder) aur `execute(interaction)` export karo. Kisi bhi existing file ko template maano.
2. Push karo. Bot restart pe command khud register ho jaayegi.

## Aage kya (doc ke phases)
- Phase 4: Goals & Challenges · Phase 5: XP, Levels, Badges
- Phase 6: Notifications (`npm i node-cron`), Admin tools
- Phase 7: Gemini AI assistant (`npm i @google/generative-ai`, naya env `GEMINI_API_KEY`)
