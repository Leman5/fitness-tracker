# Fitness Tracker

Log meals by photo or text, get calories from Gemma 4 31B on OpenRouter (paid, about $0.0006 per meal), and watch charts update against a 1,290 kcal/day target.

- **Today** page: calorie ring, macros, meals, running-total chart, 7-day chart, "what to eat next" coach.
- **History** page: filters (7/14/30/90 days, this week/month, all time, custom dates), KPIs, 6 charts, day-by-day table, CSV export.
- Mobile first: bottom tab bar, full-screen add-meal sheet, swipe left/right on Today to change day. Add it to your home screen (Share > Add to Home Screen on iPhone, menu > Install app on Android) and it opens like an app, even offline.
- Data is stored in your browser (localStorage). Use Settings > Export backup regularly.
- `netlify/functions/analyze.js` calls OpenRouter so your key stays secret.

## Deploy on Netlify
1. Push this repo to GitHub, then Netlify > Add new site > Import from Git (publish dir `public`, functions `netlify/functions` are read from netlify.toml).
2. Site settings > Environment variables:
   - `OPENROUTER_API_KEY` (from openrouter.ai/keys, required)
   - `OPENROUTER_MODEL` (optional, default `google/gemma-4-31b-it`, the paid version; must accept images)
   - `OPENROUTER_FALLBACK_MODELS` (optional, comma-separated; default `google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free`, used only if the main model fails; set it empty to turn fallback off)
   - Free models have daily limits (OpenRouter allows more free requests per day once an account has bought at least $10 of credits). If the limit is hit, the app says so and you can enter the meal manually.
   - `APP_PIN` (optional but recommended: stops strangers using your credits; enter the same PIN in app Settings)
3. Deploy. Open the site, Settings > "Add my past meals" to load your 26 Oct–21 Nov log.

## Local
`npx netlify dev` (put keys in a `.env` file), or `node test/run.js` for the browser smoke test.
