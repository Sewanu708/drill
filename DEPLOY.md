# Deploy GMAT Drill

This app is static. Deploy the generated `dist/` folder, not the whole repo, because the repo contains large PDFs and source notes.

## Build

```bash
npm run build
```

## Quick Phone Test On Same Wi-Fi

```bash
npm start
```

Open `http://YOUR_LAPTOP_IP:5173/drill.html` on your phone.

## Netlify

1. Push this repo to GitHub.
2. Create a new Netlify site from the repo.
3. Netlify will use `netlify.toml`, run `npm run build`, and publish `dist`.

## Vercel

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Vercel will use `vercel.json`, run `npm run build`, and publish `dist`.

After deployment, open the URL on your phone and use Add to Home Screen for an app-like launcher.
