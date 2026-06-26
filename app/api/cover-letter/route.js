import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(request) {
  try {
    const { resumeSnapshot, jobDescription, companyName } = await request.json();

    if (!jobDescription || !resumeSnapshot) {
      return Response.json({ error: "Missing resumeSnapshot or jobDescription." }, { status: 400 });
    }

    const prompt = `Write a concise, professional cover letter (3-4 short paragraphs, no placeholders left unfilled except [Hiring Manager Name] if unknown) for this candidate applying to ${companyName || "the company"}. Base it on their resume content and tailor it to the job description below. Do not use generic filler phrases like "I am writing to express my interest." Make it specific to the role and company. Output ONLY the letter body text, no subject line, no markdown.

Candidate:
${JSON.stringify(resumeSnapshot, null, 2)}

Job description:
"""
${jobDescription}
"""`;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: "You write natural, specific, non-generic cover letters. Output plain text only.",
      messages: [{ role: "user", content: prompt }],
    });

    const text = message.content.map((b) => b.text || "").join("\n").trim();
    return Response.json({ coverLetter: text });
  } catch (err) {
    console.error("Cover letter error:", err);
    return Response.json({ error: "Something went wrong generating the cover letter." }, { status: 500 });
  }
}
