# Harvest — Netlify Deployment Guide

## What's in this folder

```
harvest-netlify/
├── netlify.toml              ← Tells Netlify where everything is
├── public/
│   └── index.html            ← Your full app (frontend)
└── netlify/
    └── functions/
        └── extract-recipe.js ← The AI recipe extractor (backend)
```

---

## Step 1 — Get an Anthropic API key

1. Go to https://console.anthropic.com
2. Sign up for a free account
3. Click **API Keys** in the left sidebar
4. Click **Create Key**, give it a name like "Harvest"
5. Copy the key — it starts with `sk-ant-...`
6. Keep this safe, you'll need it in Step 3

---

## Step 2 — Deploy to Netlify

1. Go to https://netlify.com and sign in (or sign up free)
2. From your dashboard click **Add new site → Deploy manually**
3. Drag the entire **harvest-netlify folder** into the upload box
4. Netlify will give you a URL like `https://sparkly-fox-123.netlify.app`

---

## Step 3 — Add your API key (important!)

The recipe extractor won't work until you add your key:

1. In Netlify, go to your site dashboard
2. Click **Site configuration → Environment variables**
3. Click **Add a variable**
4. Set:
   - **Key:** `ANTHROPIC_API_KEY`
   - **Value:** your key from Step 1 (the `sk-ant-...` one)
5. Click **Save**
6. Go to **Deploys** and click **Trigger deploy → Deploy site** to restart with the new key

---

## Step 4 — Test it

1. Open your Netlify URL
2. Click **Add Recipe → Paste URL**
3. Paste any recipe URL, e.g.: `https://www.jaroflemons.com/mediterranean-chicken-feta-bake/`
4. Pick a category and hit **Extract & Save Recipe**
5. It should read the real page, extract the actual recipe, and save it ✅

---

## Sharing with family

- Give family members your Netlify URL (e.g. `harvest-recipes.netlify.app`)
- You can rename it under **Site configuration → Site details → Change site name**

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "API key not configured" | Check Step 3 — make sure you redeployed after adding the key |
| "Could not fetch URL" | Some sites block bots. Try pasting the recipe text instead |
| Instagram URLs fail | Instagram blocks scrapers — use the Screenshot tab instead |
| Recipe data looks wrong | Try pasting the text directly in the Type Recipe tab |

---

## Cost

- **Netlify:** Free tier is plenty (100GB bandwidth, 300 build minutes/month)
- **Anthropic:** ~$0.001 per recipe extraction (effectively free for personal use)
