import { NextResponse } from "next/server";

const MODEL_ID = "gpt-4o-realtime-preview-2025-06-03";

export async function GET() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("OPENAI_API_KEY environment variable is not set");
    return NextResponse.json(
      { error: "Missing OPENAI_API_KEY environment variable" },
      { status: 500 },
    );
  }

  try {
    const response = await fetch("https://api.openai.com/v1/realtime/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_ID,
      }),
      cache: "no-store",
    });
    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI realtime session creation failed", data);
      return NextResponse.json(
        { error: data?.error?.message ?? "Failed to create realtime session" },
        { status: response.status },
      );
    }

    if (!data?.client_secret?.value) {
      console.error("Realtime session response missing client_secret", data);
      return NextResponse.json(
        { error: "Realtime session response missing client secret" },
        { status: 502 },
      );
    }

    return NextResponse.json({ client_secret: data.client_secret });
  } catch (error) {
    console.error("Error in /session:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
