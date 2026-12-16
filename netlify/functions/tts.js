const FALLBACK_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing ELEVENLABS_API_KEY" })
    };
  }

  let payload = {};
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Invalid JSON body" })
    };
  }

  const text = String(payload.text || "").trim().slice(0, 2500);
  if (!text) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing story text/script" })
    };
  }

  const primaryVoiceId = String(process.env.ELEVENLABS_VOICE_ID || "").trim() || FALLBACK_VOICE_ID;
  const modelId = String(process.env.ELEVENLABS_MODEL_ID || "").trim() || "eleven_multilingual_v2";

  async function requestAudio(voiceId) {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
    return fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg"
      },
      body: JSON.stringify({
        text,
        model_id: modelId
      })
    });
  }

  try {
    let res = await requestAudio(primaryVoiceId);
    if (!res.ok && primaryVoiceId !== FALLBACK_VOICE_ID) {
      res = await requestAudio(FALLBACK_VOICE_ID);
    }

    if (!res.ok) {
      const errText = await res.text();
      return {
        statusCode: res.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: `ElevenLabs HTTP ${res.status}: ${errText}` })
      };
    }

    const arrayBuffer = await res.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=3600"
      },
      body: base64Audio,
      isBase64Encoded: true
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: err.message || "TTS request failed" })
    };
  }
};
