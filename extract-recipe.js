// netlify/functions/extract-recipe.js
// Called by the frontend with a URL or text.
// Fetches the page, passes it to Claude, returns structured recipe JSON.

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_KEY) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "API key not configured" }) };
  }

  let body;
  try { body = JSON.parse(event.body); }
  catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) }; }

  const { type, url, text } = body;

  // ── STEP 1: Get the raw content ──
  let rawContent = "";
  let pageTitle = "";
  let ogImage = null;

  if (type === "url") {
    try {
      const resp = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; RecipeBot/1.0)" },
        signal: AbortSignal.timeout(8000),
      });
      const html = await resp.text();

      // Extract og:image
      const imgMatch = html.match(
        /property=["']og:image["'][^>]*content=["']([^"']+)["']|content=["']([^"']+)["'][^>]*property=["']og:image["']/i
      );
      if (imgMatch) ogImage = imgMatch[1] || imgMatch[2];

      // Extract og:title as fallback
      const titleMatch = html.match(
        /property=["']og:title["'][^>]*content=["']([^"']+)["']|content=["']([^"']+)["'][^>]*property=["']og:title["']/i
      );
      if (titleMatch) pageTitle = titleMatch[1] || titleMatch[2];

      // Strip HTML tags, collapse whitespace, limit size for Claude
      rawContent = html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 12000);

    } catch (e) {
      return { statusCode: 422, headers, body: JSON.stringify({ error: "Could not fetch URL: " + e.message }) };
    }
  } else {
    // text / screenshot OCR text
    rawContent = (text || "").slice(0, 12000);
  }

  if (!rawContent) {
    return { statusCode: 422, headers, body: JSON.stringify({ error: "No content to extract" }) };
  }

  // ── STEP 2: Ask Claude to extract the recipe ──
  const prompt = `You are a recipe extraction assistant. Extract the recipe from the content below and return ONLY a valid JSON object — no markdown fences, no explanation, just raw JSON.

If nutrition info is present in the content, use it. If not, estimate it based on the ingredients.

Return this exact structure:
{
  "title": "Recipe name",
  "category": "one of: Breakfast / Brunch | Lunch | Dinner | Desserts | Snacks & Appetizers | Drinks & Smoothies | Slow Cooker / Instant Pot | Quick Meals | Meal Prep | High Protein | Breads | Salads",
  "time": "e.g. 30 min or 1 hr 15 min",
  "servings": 4,
  "emoji": "single relevant emoji",
  "aiNutrition": true or false (true if you estimated it, false if it was in the source),
  "cal": 400,
  "pro": 32,
  "carb": 28,
  "fat": 18,
  "ing": [
    { "n": "ingredient name", "a": "amount as string", "u": "unit" }
  ],
  "steps": ["Step 1 text", "Step 2 text"],
  "notes": ""
}

For "a" (amount), always use a string like "1", "1/2", "2.5". For "u" (unit) use short forms: cup, tbsp, tsp, g, kg, oz, lb, or empty string for countable items.

Content to extract from:
${pageTitle ? `Page title: ${pageTitle}\n` : ""}
${rawContent}`;

  try {
    const aiResp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!aiResp.ok) {
      const err = await aiResp.text();
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Claude API error: " + err }) };
    }

    const aiData = await aiResp.json();
    const raw = aiData.content[0].text.trim();

    // Parse the JSON Claude returned
    let recipe;
    try {
      // Strip any accidental markdown fences
      const clean = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      recipe = JSON.parse(clean);
    } catch {
      return { statusCode: 502, headers, body: JSON.stringify({ error: "Could not parse recipe from AI response", raw }) };
    }

    // Attach the OG image if we found one
    if (ogImage) recipe.img = ogImage;

    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, recipe }) };

  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Server error: " + e.message }) };
  }
};
