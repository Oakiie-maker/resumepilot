"use client";

// DiscoverTab.jsx
// Drop this into /components/ and import it into ResumePilotApp.jsx
// This is the "Discover" step — career fit recommender that analyzes
// the user's resume and recommends best-fit job titles and industries.

import { useState } from "react";
import {
  Sparkles, Loader2, Upload, FileText, BarChart2,
  Briefcase, Building2, TrendingUp, ChevronDown, ChevronUp, AlertCircle
} from "lucide-react";

// Converts the structured resume state from ResumePilotApp into a flat
// text block suitable for the AI to analyze. Deliberately excludes
// personal contact info (name/email/phone/linkedin) since the career
// fit analysis only needs professional content.
export function buildResumeText({ summary, experience, education, skills, certifications, projects }) {
  const lines = [];

  if (summary) {
    lines.push("PROFESSIONAL SUMMARY");
    lines.push(summary);
    lines.push("");
  }

  const realExp = (experience || []).filter((e) => e.title);
  if (realExp.length) {
    lines.push("WORK EXPERIENCE");
    realExp.forEach((exp) => {
      lines.push(`${exp.title}${exp.company ? ` at ${exp.company}` : ""}${exp.start ? ` (${exp.start} - ${exp.end || "Present"})` : ""}`);
      (exp.bullets || []).filter(Boolean).forEach((b) => lines.push(`• ${b}`));
      lines.push("");
    });
  }

  const realEdu = (education || []).filter((e) => e.school);
  if (realEdu.length) {
    lines.push("EDUCATION");
    realEdu.forEach((edu) => {
      const degree = [edu.degree, edu.field].filter(Boolean).join(" in ");
      lines.push(`${edu.school}${degree ? ` — ${degree}` : ""}${edu.end ? ` (${edu.end})` : ""}`);
    });
    lines.push("");
  }

  if (skills) {
    lines.push("SKILLS");
    lines.push(skills);
    lines.push("");
  }

  const realCerts = (certifications || []).filter((c) => c.name);
  if (realCerts.length) {
    lines.push("CERTIFICATIONS");
    realCerts.forEach((c) => {
      lines.push(`${c.name}${c.issuer ? ` — ${c.issuer}` : ""}${c.year ? ` (${c.year})` : ""}`);
    });
    lines.push("");
  }

  const realProjects = (projects || []).filter((p) => p.name);
  if (realProjects.length) {
    lines.push("PROJECTS");
    realProjects.forEach((p) => {
      lines.push(p.name);
      if (p.description) lines.push(p.description);
    });
  }

  return lines.join("\n").trim();
}

function FitScoreBar({ score }) {
  const color = score >= 85 ? "#7A8B6F" : score >= 70 ? "#1E3A5F" : "#8A8680";
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1.5 bg-stone-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-xs font-medium" style={{ color }}>{score}% fit</span>
    </div>
  );
}

function RoleCard({ role, index }) {
  const [expanded, setExpanded] = useState(index === 0);
  return (
    <div className="border border-stone-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 bg-white hover:bg-stone-50 transition-colors text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-stone-900 text-sm">{role.title}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 font-medium">{role.seniority}</span>
          </div>
          <FitScoreBar score={role.fitScore} />
        </div>
        {expanded ? <ChevronUp size={15} className="text-stone-400 shrink-0 ml-2" /> : <ChevronDown size={15} className="text-stone-400 shrink-0 ml-2" />}
      </button>
      {expanded && (
        <div className="px-4 pb-4 pt-1 bg-white border-t border-stone-100">
          <p className="text-sm text-stone-600 leading-relaxed mb-3">{role.whyFit}</p>
          {role.keyStrengths?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {role.keyStrengths.map((s, i) => (
                <span key={i} className="text-xs px-2 py-1 rounded-full bg-[#1E3A5F]/10 text-[#1E3A5F] font-medium">{s}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DiscoverTab({ resumeState, session }) {
  const [source, setSource] = useState("built"); // "built" | "upload"
  const [uploadedText, setUploadedText] = useState("");
  const [uploadFileName, setUploadFileName] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const builtResumeText = buildResumeText(resumeState || {});
  const hasBuiltResume = builtResumeText.length > 50;

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);

    // For PDF/DOCX we'd need server-side parsing in production; here we
    // handle plain text files directly and flag other formats clearly.
    if (file.type === "text/plain") {
      const text = await file.text();
      setUploadedText(text);
    } else if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
      setError("PDF upload requires server-side parsing — for now, please copy and paste your CV text below instead, or use your built resume.");
      setUploadFileName("");
    } else if (file.name.endsWith(".docx")) {
      setError("DOCX upload requires server-side parsing — for now, please copy and paste your CV text below instead, or use your built resume.");
      setUploadFileName("");
    } else {
      const text = await file.text();
      setUploadedText(text);
    }
  }

  async function runAnalysis() {
    const resumeText = source === "built" ? builtResumeText : uploadedText;
    if (!resumeText || resumeText.trim().length < 50) {
      setError("Not enough content to analyze. Add more details to your resume or paste your CV text.");
      return;
    }
    setIsAnalyzing(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/career-fit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, source }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Source selector */}
      <section className="bg-white rounded-lg border border-stone-200 p-5">
        <div className="flex items-center gap-2 mb-1">
          <BarChart2 size={15} className="text-[#1E3A5F]" />
          <h3 className="font-serif text-base text-stone-900">Career fit analysis</h3>
        </div>
        <p className="text-sm text-stone-500 mb-4">
          The AI studies your experience, qualifications, and skills, then recommends the roles and industries where you'd be the strongest candidate — no job description needed.
        </p>

        {/* Source toggle */}
        <div className="flex rounded-md border border-stone-200 overflow-hidden mb-4">
          <button
            onClick={() => setSource("built")}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${source === "built" ? "bg-[#1E3A5F] text-white" : "bg-white text-stone-600 hover:bg-stone-50"}`}
          >
            Use my built resume
          </button>
          <button
            onClick={() => setSource("upload")}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${source === "upload" ? "bg-[#1E3A5F] text-white" : "bg-white text-stone-600 hover:bg-stone-50"}`}
          >
            Upload / paste CV
          </button>
        </div>

        {source === "built" && (
          <div className={`rounded-md p-3 text-sm mb-4 ${hasBuiltResume ? "bg-[#7A8B6F]/10 text-[#4d5c43]" : "bg-amber-50 text-amber-700"}`}>
            {hasBuiltResume
              ? `✓ Your built resume has content ready to analyze (${builtResumeText.split(" ").length} words).`
              : "⚠ Your built resume looks empty. Go back to the Build step and fill in your experience, skills, and education first."}
          </div>
        )}

        {source === "upload" && (
          <div className="space-y-3 mb-4">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-stone-300 rounded-lg p-5 cursor-pointer hover:border-[#1E3A5F] transition-colors">
              <Upload size={20} className="text-stone-400 mb-2" />
              <span className="text-sm font-medium text-stone-600">{uploadFileName || "Tap to upload a CV file"}</span>
              <span className="text-xs text-stone-400 mt-1">Plain text files work best — PDF/DOCX support coming soon</span>
              <input type="file" className="hidden" accept=".txt,.pdf,.docx" onChange={handleFileUpload} />
            </label>
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1">Or paste your CV text directly</span>
              <textarea
                value={uploadedText}
                onChange={(e) => setUploadedText(e.target.value)}
                placeholder="Paste the full text of your CV here..."
                rows={8}
                className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] resize-none"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 text-sm text-red-600 mb-3">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={runAnalysis}
          disabled={isAnalyzing || (source === "built" && !hasBuiltResume)}
          className="w-full flex items-center justify-center gap-2 bg-[#1E3A5F] text-white px-5 py-2.5 rounded-md font-medium text-sm disabled:opacity-40 hover:bg-[#142940] transition-colors"
        >
          {isAnalyzing
            ? <><Loader2 size={15} className="animate-spin" /> Analyzing your profile...</>
            : <><Sparkles size={15} /> Find my best-fit roles</>}
        </button>
      </section>

      {/* Results */}
      {result && (
        <>
          {/* Career summary */}
          <section className="bg-white rounded-lg border border-stone-200 p-5">
            <h3 className="font-serif text-base text-stone-900 mb-2">Your career profile</h3>
            <p className="text-sm text-stone-600 leading-relaxed">{result.careerSummary}</p>
            {result.growthAreas?.length > 0 && (
              <div className="mt-3">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1.5">Areas to develop</span>
                <div className="flex flex-wrap gap-1.5">
                  {result.growthAreas.map((a, i) => (
                    <span key={i} className="text-xs px-2 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">{a}</span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Top roles */}
          <section className="bg-white rounded-lg border border-stone-200 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Briefcase size={15} className="text-[#1E3A5F]" />
              <h3 className="font-serif text-base text-stone-900">Best-fit roles</h3>
            </div>
            <div className="space-y-2">
              {(result.topRoles || []).map((role, i) => (
                <RoleCard key={i} role={role} index={i} />
              ))}
            </div>
          </section>

          {/* Top industries */}
          <section className="bg-white rounded-lg border border-stone-200 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Building2 size={15} className="text-[#1E3A5F]" />
              <h3 className="font-serif text-base text-stone-900">Best-fit industries</h3>
            </div>
            <div className="space-y-3">
              {(result.topIndustries || []).map((ind, i) => (
                <div key={i} className="border border-stone-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp size={13} className="text-[#7A8B6F]" />
                    <span className="font-medium text-stone-900 text-sm">{ind.name}</span>
                  </div>
                  <p className="text-sm text-stone-600 leading-relaxed mb-2">{ind.whyFit}</p>
                  {ind.exampleRoles?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ind.exampleRoles.map((r, j) => (
                        <span key={j} className="text-xs px-2 py-1 rounded-full bg-stone-100 text-stone-600">{r}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Nudge to tailor */}
          <div className="bg-[#1E3A5F]/5 rounded-lg border border-[#1E3A5F]/20 p-4 text-sm text-[#1E3A5F]">
            <span className="font-medium">Next step:</span> Now that you know your best-fit roles, go back to the <span className="font-medium">Tailor</span> step and paste a job description for one of these roles — the AI will optimize your resume specifically for it.
          </div>
        </>
      )}
    </div>
  );
}
