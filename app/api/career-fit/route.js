import Anthropic from "@anthropic-ai/sdk";

// Career fit recommender - analyzes a user's full resume/CV content and
// returns recommended job titles, industries, and reasoning. This is the
// inverse of the tailoring flow: instead of "fit your resume to a job",
// it's "here are the jobs that fit your resume."

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJSON(text) {
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch {}
    }
    return null;
  }
}

export async function POST(request) {
  try {
    const { resumeText, source } = await request.json();

    if (!resumeText || resumeText.trim().length < 50) {
      return Response.json(
        { error: "Not enough resume content to analyze. Please add more details." },
        { status: 400 }
      );
    }

    const prompt = `You are an expert career counselor and talent analyst with deep knowledge of job markets across all industries. Analyze the following resume/CV content carefully — the person's experience, skills, qualifications, education, and achievements — then recommend the best-fit career roles and industries for them.

Produce a JSON object (ONLY a JSON object, no preamble, no markdown) with this exact shape:

{
  "topRoles": [
    {
      "title": "Job title exactly as it appears in job postings",
      "seniority": "Entry / Mid / Senior / Lead / Executive",
      "fitScore": 95,
      "whyFit": "2-3 sentences explaining specifically why this person's background makes them a strong fit for this role, referencing actual things from their resume",
      "keyStrengths": ["strength1", "strength2", "strength3"]
    }
  ],
  "topIndustries": [
    {
      "name": "Industry name",
      "whyFit": "2 sentences explaining why this industry suits their background",
      "exampleRoles": ["Role A", "Role B"]
    }
  ],
  "careerSummary": "3-4 sentences giving an honest, specific assessment of this person's career profile — what makes them distinctive, what level they're operating at, and what kind of work environment would suit them best. Be specific to their actual background, not generic.",
  "growthAreas": ["skill or area 1 they could develop to unlock more opportunities", "area 2", "area 3"]
}

Rules:
- Return exactly 5 topRoles, ordered by fit score descending
- Return exactly 3 topIndustries
- fitScore is 0-100, be realistic (a perfect 100 is rare)
- Be specific — reference actual things from their resume in the whyFit fields, not generic praise
- If the resume is thin or vague, say so honestly in careerSummary and give realistic fit scores (60s-70s), not inflated ones
- Seniority should reflect their actual experience level, not aspirational

Resume/CV content to analyze:
"""
${resumeText}
"""`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: "You are a career analyst. Output only valid JSON matching the exact schema requested. No commentary, no markdown fences.",
      messages: [{ role: "user", content: prompt }],
    });

    const text = message.content.map((b) => b.text || "").join("\n");
    const parsed = parseJSON(text);

    if (!parsed) {
      return Response.json({ error: "Could not parse career analysis." }, { status: 502 });
    }

    return Response.json(parsed);
  } catch (err) {
    console.error("Career fit error:", err);
    return Response.json({ error: "Something went wrong analyzing your resume." }, { status: 500 });
  }
}
