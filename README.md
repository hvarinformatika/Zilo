# Zulse (self-hosted)

A Zite/Pulse-style news reader with an Apple News style reader mode.
It loads your feeds from feeds.opml, fetches them live, and opens each story in reader mode.

Files: index.html, server.js, package.json, feeds.opml, icon.png (all at the top level, no folders).

## Put it online (free)
1. Upload all the files (not the README) to a new public GitHub repository named zulse.
2. On render.com sign up with GitHub, then New > Web Service and pick the repository.
3. Runtime: Node. Build command: npm install. Start command: npm start. Plan: Free.
4. Add an environment variable ACCESS_KEY with a password you choose.
5. Create Web Service and wait a few minutes for the build.
6. Open the .onrender.com link in Safari, enter your key, then Share > Add to Home Screen.

## Run on your own computer instead
Install Node 18+, run: node server.js, open http://localhost:3000

## Change your sources
Replace feeds.opml with a new Inoreader export and upload it to GitHub. Render redeploys itself.
