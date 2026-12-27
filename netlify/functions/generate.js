exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const { price, bedsBaths, location, features, tone } = JSON.parse(event.body || "{}");
    const apiKey = (process.env.GEMINI_API_KEY || process.env.GEMINT_APT_KEY || "").trim();

    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: "Missing GEMINI_API_KEY" }),
      };
    }

    const prompt = `You are a top US real estate social media strategist.
Create 5 viral 30-second TikTok/Reels listing scripts for this property:
- Price: ${price}
- Beds/Baths: ${bedsBaths}
- Location: ${location}
- Special Features: ${features}
- Tone: ${tone}

Return ONLY a valid JSON array of 5 objects with keys: "title", "hook", "body", "cta". No markdown.`;

    const candidateModels = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3-flash-lite"];

    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    const listData = await listRes.json().catch(() => ({}));
    const availableModels = (listData?.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""));

    const modelsToTry = [
      ...candidateModels,
      ...availableModels.filter((m) => !candidateModels.includes(m)),
    ];

    const errors = [];

    for (const model of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const rawText = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "")
          .replace(/```json|```/g, "")
          .trim();

        return {
          statusCode: 200,
          headers,
          body: rawText,
        };
      }

      errors.push(`${model} (${res.status}): ${data?.error?.message || "unknown"}`);
    }

    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({
        error: errors.join(" | "),
        availableModels,
      }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
