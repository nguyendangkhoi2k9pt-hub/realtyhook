exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { price, bedsBaths, location, features, tone } = JSON.parse(event.body || "{}");
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Missing GEMINI_API_KEY in Netlify Environment Variables." }),
      };
    }

    const prompt = `You are a top US real estate social media strategist.
Create 5 viral 30-second TikTok/Reels listing scripts for this property:
- Price: ${price}
- Beds/Baths: ${bedsBaths}
- Location: ${location}
- Special Features: ${features}
- Tone: ${tone}

Return ONLY a valid JSON array of 5 objects. Each object must have these exact keys:
- "title" (short punchy angle name)
- "hook" (0-3s scroll-stopping opening line)
- "body" (3-25s value/visual walkthrough script)
- "cta" (25-30s call to action to drive DMs/comments)

Do NOT include markdown backticks or any extra text outside the JSON array.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return {
        statusCode: res.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: data?.error?.message || "Gemini API request failed." }),
      };
    }

    const rawText = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "")
      .replace(/```json|```/g, "")
      .trim();

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: rawText,
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
// redeploy
// trigger deploy
