# Embedding Smart Reach-Out in Google Sites

Because Google Sites does not provide a native backend database or REST API, **Smart Reach-Out** runs as a full-stack web application and ships with a dedicated **iframe-friendly embed mode** (`?embed=true`). The Express server disables restrictive `X-Frame-Options` headers so Google Sites can embed it cleanly without being blocked.

## Option 1: Embed the Full Portal on One Page

1. Deploy this project to any Node.js host (for example **Render**, **Railway**, or **Fly.io**):
   - **Build command:** `npm install && npm --prefix client install --include=dev && npm run build`
   - **Start command:** `npm start`
   - **Port:** uses `process.env.PORT` (defaults to `3000`)
2. Open your site in [Google Sites](https://sites.google.com/).
3. In the right-hand panel, click **Insert → Embed**.
4. Choose **By URL** and paste:
   ```text
   https://YOUR-DEPLOYED-URL/?embed=true
   ```
   *(Or choose **Embed code** and paste the contents of `google-sites-embed.html`.)*
5. Select **Whole page** preview, drag the frame handles to full width, and click **Publish**.

## Option 2: Dedicated Google Sites Sub-Pages per Feature

You can mirror each section as its own Google Sites page by appending `&tab=<name>`:

| Google Sites Page | Embed URL |
| :--- | :--- |
| Home | `https://YOUR-DEPLOYED-URL/?embed=true&tab=home` |
| Resources | `https://YOUR-DEPLOYED-URL/?embed=true&tab=resources` |
| Weather, Crops & Market | `https://YOUR-DEPLOYED-URL/?embed=true&tab=advisory` |
| Community & Equipment | `https://YOUR-DEPLOYED-URL/?embed=true&tab=community` |
| Ask an Expert | `https://YOUR-DEPLOYED-URL/?embed=true&tab=expert` |
| Alerts & Events | `https://YOUR-DEPLOYED-URL/?embed=true&tab=alerts` |

## Testing Embed Mode Locally

1. Run `npm start` (after `npm run build`).
2. Open `http://localhost:3000/?embed=true` in your browser, or click **Embed** in the top navigation bar and choose **Preview Embed Mode Here**.
