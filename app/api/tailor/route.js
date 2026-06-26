import Anthropic from "@anthropic-ai/sdk";

// This route runs on the server only. The browser calls POST /api/tailor;
// the Anthropic API key never reaches the client. This is the piece that
// genuinely cannot live in a browser-only artifact - see product doc Section 9.
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJSON(text) {
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request) {
  try {
    const { resumeSnapshot, jobDescription } = await request.json();

    if (!jobDescription || !resumeSnapshot) {
      return Response.json({ error: "Missing resumeSnapshot or jobDescription." }, { status: 400 });
    }

    const prompt = `You are an expert resume writer and ATS optimization specialist. Given the candidate's current resume content and a target job description, produce a JSON object (and ONLY a JSON object, no preamble, no markdown fences) with this exact shape:

{
  "summary": "a rewritten 2-3 sentence professional summary tailored to the job",
  "matchedSkills": ["skill1", "skill2", ...up to 8 skills from the candidate's existing skills/experience that match the job],
  "missingKeywords": ["keyword1", ...up to 8 important keywords/skills from the job description that the candidate's resume does NOT currently cover],
  "bullets": {
    "<experienceId>": ["rewritten bullet 1", "rewritten bullet 2", ...]
  }
}

Rules for bullets: rewrite each existing bullet to be more impactful and aligned with the job description, using strong action verbs and quantifiable impact where plausible from the original content. Do not invent specific numbers/metrics that weren't implied. Keep the same number of bullets as the original for each experience entry, in the same order. Only include experience IDs that have non-empty bullets.

Candidate resume content:
${JSON.stringify(resumeSnapshot, null, 2)}

Job description:
"""
${jobDescription}
"""`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: "You output only valid JSON. No commentary, no markdown code fences.",
      messages: [{ role: "user", content: prompt }],
    });

    const text = message.content.map((b) => b.text || "").join("\n");
    const parsed = parseJSON(text);

    if (!parsed) {
      return Response.json({ error: "Could not parse AI response." }, { status: 502 });
    }

    return Response.json(parsed);
  } catch (err) {
    console.error("Tailoring error:", err);
    return Response.json({ error: "Something went wrong analyzing the job description." }, { status: 500 });
  }
}
