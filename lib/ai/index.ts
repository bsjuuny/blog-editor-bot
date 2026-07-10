import OpenAI from "openai";

// OpenAI 또는 Gemini (OpenAI 호환 엔드포인트) 중 설정된 키를 사용
function buildClient(): OpenAI | null {
  if (process.env.OPENAI_API_KEY) {
    return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  if (process.env.GEMINI_API_KEY) {
    return new OpenAI({
      apiKey: process.env.GEMINI_API_KEY,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    });
  }
  return null;
}

function defaultModel(): string {
  if (process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
    return "gemini-2.5-flash";
  }
  return "gpt-4o-mini";
}

let _client: OpenAI | null = null;

export function getAIClient(): OpenAI | null {
  if (!_client) _client = buildClient();
  return _client;
}

export async function callAI(
  systemPrompt: string,
  userPrompt: string,
  model = defaultModel()
): Promise<string> {
  const client = getAIClient();
  if (!client) throw new Error("OPENAI_API_KEY 또는 GEMINI_API_KEY가 설정되지 않았습니다.");

  const res = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.7,
    response_format: { type: "json_object" },
  });
  return res.choices[0]?.message?.content ?? "{}";
}

export async function callAIText(
  systemPrompt: string,
  userPrompt: string,
  model = defaultModel()
): Promise<string> {
  const client = getAIClient();
  if (!client) throw new Error("OPENAI_API_KEY 또는 GEMINI_API_KEY가 설정되지 않았습니다.");

  const res = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.8,
  });
  return res.choices[0]?.message?.content ?? "";
}
