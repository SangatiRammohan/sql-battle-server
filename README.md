# SQL battle

A game that teaches SQL from zero, with 500 levels and live 1v1 battles.

- `web`: the app (React, JavaScript)
- `src`: the server (Node.js, Express, Socket.IO, PostgreSQL)
- Player queries run in a separate container with no internet and no access to the database.

## Run on your computer (PowerShell)

Docker Desktop must be running.

```powershell
npm run setup
docker compose up --build -d
curl.exe http://localhost:4150/health
```

Play at http://localhost:4150. To open the admin page, sign up first, then:

```powershell
docker compose exec api npm run make-admin -- your_username
```

The admin page is at http://localhost:4150/admin.

| Need | Command |
|---|---|
| See logs | `docker compose logs -f api` |
| Stop | `docker compose down` |
| Stop and delete all saved data | `docker compose down -v` |
| Change the design with live reload | `cd web`, `npm install`, `npm run dev`, then open http://localhost:5173 |
| Run tests | run `npm install`, start a local PostgreSQL, set `TEST_DATABASE_URL`, then `npm test` |

## How the game works

- 50 worlds of 10 levels. Each world teaches 5 skills. Levels 1 to 5 add one skill each, 6 to 9 mix them, and 10 is the boss.
- Every level opens with a lesson, which players can skip, and then asks 15 questions.
- Questions are made new for every play, so no bank is stored. Each is run on two sets of data and dropped if a common mistake would pass. Used questions are deleted after 7 days.
- Rank badges for beating the boss at level 50, 100, 150 and so on: Bronze, Silver, Gold, Platinum, Emerald, Ruby, Sapphire, Diamond, Master, Legend. After level 500 the mixes never end.
- XP: 10 for a correct answer, 5 with a hint, 2 for replays and practice, 0 if the answer was shown, 100 for each battle round won.
- Stars: 3 for up to 2 mistakes and hints, 2 for up to 6, otherwise 1. A query with an error never counts as a mistake.
- Battles: easy is worlds 1 to 15 (2 minutes, first to 3), medium is 16 to 30 (3 minutes, first to 2), hard is 31 to 50 (5 minutes, first to 2). A wrong result costs 15 seconds. A lost connection has 30 seconds to come back.
- Random player: finds someone waiting on the same difficulty, closest level first. For the first 10 seconds both must use the same way to answer and not have just played each other. After that any player on the same difficulty is taken. Strangers see only the username. "Don't match me again" works both ways and can be undone in Profile. Nobody waiting is ever replaced by the computer without asking.
- Players see only people they have battled in the weekly list, plus their own place with no names. The server never gives out the full list, except to admins.
- Solo match: the same difficulties and clocks against a computer rival. A round won gives 5, 10 or 15 XP for easy, medium or hard. Solo wins do not count as battle wins. The rival's speed is set by `bot` in `src/api/battle.js`.
- Practice can follow the player's level, or use easy, medium or hard.
- New players see a short guide to Tap and Type first. It can be opened again from Profile or during a question.
- If 3 players report the same kind of question, it stops appearing until an admin turns it on again.

## Admin dashboard

Open `/admin` and log in with an admin account. It shows an overview with 30 days of numbers, players by city, players, battles, learning problems, questions and player reports.

- An admin can block a player, give a temporary password for 48 hours, and download the player list. Every admin action is written to a small list on the overview. Admin accounts cannot be changed from the dashboard.
- Queries are kept for 31 days. Other player actions are not stored one by one, so the database stays small. "Online now" means seen in the last 2 minutes.
- Location: players are asked once and can say no. Only the name of the nearest city is saved, never the position, and only admins see it. Players can remove it in Profile. The city is found on this server with `src/api/cities.json`, made from GeoNames data (geonames.org, CC BY 4.0).
- If an admin is locked out, run this on the server: `docker compose exec api npm run reset-password -- username`.

## 3D graphics

The scenes are in `web/src/three`. Nothing is loaded from image files: noise makes the clouds, hills, normal maps and roughness maps, and the generated HDR sky lights the characters. High adds glow and motion blur. Medium leaves those two out. Low uses pictures. Auto starts from what the device reports and steps down when it is slow. Players can change it in Profile.

## Android app

The app uses the same code as the website and lives in `web/android` (Capacitor 8). GitHub builds and signs it, so no Android tools are needed on your computer.

1. Once: make a signing key and add two repository secrets, `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. The key must have the alias `sqlbattle`. Keep the key file and its password safe and private. Without them you can never update an installed app.
2. For each new version: push your code, then open Actions, Android app, Run workflow. The APK is published in Releases, and the download buttons in the game turn on by themselves within 10 minutes.

The app talks to the address given in the workflow. If the game moves to another domain, build a new version with the new address while the old one still works. The server must have `https://localhost` in `ALLOWED_ORIGINS`, because that is the address the app uses inside the phone.

## iPhone

iPhones cannot install an APK. Players open the site in Safari and use Share, Add to Home Screen. The game then has its own icon and runs full screen, and it updates together with the website. The icons are in `web/public/icons` and the name is in `web/public/manifest.webmanifest`. The home page shows "Download app" and "Add to iPhone" together, and hides both when the game already runs as an app.

## Backups on the server

Run once: `sudo bash deploy/install-backup.sh`. It saves the database every day at 3:15 in the morning to `/var/backups/sql-battle` and keeps 14 days. To save one now: `sudo bash deploy/backup.sh`. The files are on the same server, so copy one to another place from time to time.

To go back to a backup, replacing everything saved since then:

```bash
sudo docker compose stop api
sudo gunzip -c /var/backups/sql-battle/FILE.sql.gz | sudo docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -1 -U sqlbattle sqlbattle
sudo docker compose start api
```

These scripts use the database container in `docker-compose.yml`. With RDS, use its own automatic backups.

The course is in `src/questions/templates.js` and the topics and names are in `src/questions/topics.js`.

## Put it on AWS

Needs an EC2 server (Ubuntu) and an RDS PostgreSQL database in the same VPC, port 5432 open only to the server, ports 80 and 443 open to everyone, SSH only from your IP, and a DNS record for your domain. Give the server an IAM role that can read `/sqlbattle/*` in Parameter Store and decrypt it. In Parameter Store, add these as SecureString: `/sqlbattle/DATABASE_URL`, `/sqlbattle/JWT_SECRET`, `/sqlbattle/RUNNER_TOKEN` and `/sqlbattle/ALLOWED_ORIGINS` (use `https://localhost`, which the Android app will need). Use new secrets, not the ones from your computer. If the database password has special characters, URL-encode it.

First time, on the server:

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx unzip
curl -fsSL https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip -o /tmp/aws.zip && unzip -q /tmp/aws.zip -d /tmp && sudo /tmp/aws/install
sudo usermod -aG docker $USER && exec sudo su - $USER
cd ~/sql-battle-server
curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o deploy/rds.pem
./deploy/load-env.sh
docker compose -f docker-compose.prod.yml up --build -d
sudo cp deploy/nginx.conf /etc/nginx/conf.d/sql-battle.conf
sudo sed -i 's/YOUR_DOMAIN/example.com/' /etc/nginx/conf.d/sql-battle.conf   # your real domain
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com
```

Later updates: copy the files again, then run `./deploy/load-env.sh && docker compose -f docker-compose.prod.yml up --build -d`. A restart ends any battle that is being played.
