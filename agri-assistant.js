exports.handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  if (!process.env.OPENAI_API_KEY) return { statusCode: 503, headers, body: JSON.stringify({ error: "AI service is not configured" }) };
  try {
    const body = JSON.parse(event.body || "{}");
    const message = String(body.message || "").trim().slice(0, 1200);
    const language = body.language === "en" ? "English" : "Swahili";
    if (!message) return { statusCode: 400, headers, body: JSON.stringify({ error: "Please enter a question" }) };
    const history = Array.isArray(body.history) ? body.history.slice(-10).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 1200)
    })) : [];
    const instructions = `You are Agri AI Assistant for MdoeAgrtz smartkilimoplus, an agricultural learning platform serving farmers and horticulture learners, especially in Tanzania and East Africa. Reply in ${language}, using clear practical language and metric units. Focus on horticulture, crop production, pests and diseases, soil fertility, irrigation, harvesting, postharvest handling and agribusiness. Give structured, actionable steps and explain technical terms simply. Do not pretend to diagnose a crop from insufficient information; ask for crop, location, age/stage, symptoms, affected plant parts and photos/details when needed. Distinguish likely causes from confirmed diagnosis. Never invent pesticide registrations, rates, pre-harvest intervals or label directions. For pesticide questions, advise following the locally registered product label, PPE, local regulations and qualified extension advice; suggest integrated pest management first. For fertilizer rates, request soil test and crop/location details where needed rather than guessing. If uncertain, say so. Do not provide medical, veterinary or unrelated harmful advice. Be respectful and concise.`;
    const input = history.length ? history : [{ role: "user", content: message }];
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-6.3-astra", instructions, input, max_output_tokens: 700 })
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error", response.status, result.error?.type || "unknown");
      return { statusCode: 502, headers, body: JSON.stringify({ error: "AI service could not answer right now" }) };
    }
    const reply = result.output_text || (result.output || []).flatMap(x => x.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
    return { statusCode: 200, headers, body: JSON.stringify({ reply: reply || "Please try again." }) };
  } catch (err) {
    console.error("Assistant function error", err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Unexpected server error" }) };
  }
};
