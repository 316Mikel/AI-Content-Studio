exports.handler = async (event) => {
  // Refresh deployment after configuring the Gemini secret in Netlify.
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "مفتاح Gemini غير مضبوط في إعدادات Netlify بعد." }) };
  }

  let input;
  try {
    input = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "الطلب غير صالح." }) };
  }

  const idea = String(input.idea || "").trim().slice(0, 1000);
  const genre = input.genre === "mystery" ? "غموض وتشويق" : "رعب نفسي";
  const language = input.language === "en" ? "English" : "Arabic";
  if (!idea) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "اكتب فكرة القصة أولاً." }) };
  }

  const prompt = `اكتب قصة قصيرة أصلية ومشوقة من 500 إلى 700 كلمة تقريباً. النوع: ${genre}. فكرة القصة: ${idea}. اللغة المطلوبة: ${language}. اجعل لها عنواناً واضحاً، بداية جذابة، تصاعداً في الأحداث، ونهاية قوية ومفاجئة. لا تكتب تعليمات أو شرحاً خارج القصة.`;

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.9, maxOutputTokens: 1800 }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const detail = data?.error?.message || "تعذر الاتصال بخدمة Gemini.";
      return { statusCode: 502, headers, body: JSON.stringify({ error: detail }) };
    }

    const story = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!story) {
      return { statusCode: 502, headers, body: JSON.stringify({ error: "لم تصل قصة من Gemini. حاول مرة أخرى." }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ story }) };
  } catch (error) {
    return { statusCode: 502, headers, body: JSON.stringify({ error: "حدث خطأ أثناء الاتصال. تحقق من الإنترنت وحاول مجدداً." }) };
  }
};