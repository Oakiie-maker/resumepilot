"use client";

import { useState, useRef, useEffect } from "react";
import { Plus, Trash2, Sparkles, Download, Loader2, FileText, Briefcase, GraduationCap, Award, Folder, User, ChevronRight, Check, Shield, Info, X } from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import { TEMPLATES, TEMPLATE_ORDER } from "./templates";
import DiscoverTab, { buildResumeText } from "./DiscoverTab";

// ---------- helpers ----------
const uid = () => Math.random().toString(36).slice(2, 9);

const emptyExperience = () => ({
  id: uid(), title: "", company: "", location: "", start: "", end: "",
  bullets: [""], originalBullets: null,
});
const emptyEducation = () => ({ id: uid(), school: "", degree: "", field: "", start: "", end: "" });
const emptyCert = () => ({ id: uid(), name: "", issuer: "", year: "" });
const emptyProject = () => ({ id: uid(), name: "", description: "", link: "" });

async function callTailorAPI(resumeSnapshot, jobDescription) {
  const res = await fetch("/api/tailor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resumeSnapshot, jobDescription }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Tailoring request failed.");
  return data;
}

async function callCoverLetterAPI(resumeSnapshot, jobDescription, companyName) {
  const res = await fetch("/api/cover-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resumeSnapshot, jobDescription, companyName }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Cover letter request failed.");
  return data.coverLetter;
}

// ---------- field components ----------
function Field({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] focus:border-[#1E3A5F]"
      />
    </label>
  );
}

function TextAreaField({ label, value, onChange, placeholder, rows = 3 }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] focus:border-[#1E3A5F] resize-none"
      />
    </label>
  );
}

function SectionHeader({ icon: Icon, title, onAdd, addLabel }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <Icon size={15} className="text-[#1E3A5F]" />
        <h3 className="font-serif text-base text-stone-900">{title}</h3>
      </div>
      {onAdd && (
        <button onClick={onAdd} className="flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:text-[#142940] transition-colors">
          <Plus size={13} /> {addLabel}
        </button>
      )}
    </div>
  );
}

// ---------- auth ----------
function LoginScreen({ supabase }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!email.trim()) return;
    setSending(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined },
    });
    setSending(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className="max-w-sm w-full bg-white rounded-lg border border-stone-200 p-7 text-center">
        <div className="w-9 h-9 rounded bg-[#1E3A5F] flex items-center justify-center mx-auto mb-4">
          <FileText size={16} className="text-[#FAF9F6]" />
        </div>
        <h1 className="font-serif text-xl mb-1">ResumePilot</h1>
        {!sent ? (
          <>
            <p className="text-sm text-stone-500 mb-4">Sign in with your email to save your resume and come back to it later.</p>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
            />
            <button
              onClick={handleSend}
              disabled={sending || !email.trim()}
              className="w-full bg-[#1E3A5F] text-white px-5 py-2.5 rounded-md font-medium text-sm disabled:opacity-40 hover:bg-[#142940] transition-colors"
            >
              {sending ? "Sending link..." : "Send me a sign-in link"}
            </button>
            {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
          </>
        ) : (
          <p className="text-sm text-stone-600">Check <span className="font-medium">{email}</span> for a sign-in link.</p>
        )}
      </div>
    </div>
  );
}

// ---------- main app ----------
export default function ResumePilot() {
  const [step, setStep] = useState(1); // 1: build, 2: tailor, 3: export, 4: discover
  const [consentChoice, setConsentChoice] = useState(null);
  const [showInsightsPanel, setShowInsightsPanel] = useState(false);
  const [showStoragePanel, setShowStoragePanel] = useState(false);
  const [aggregationLog, setAggregationLog] = useState([]);

  const [personal, setPersonal] = useState({ name: "", email: "", phone: "", location: "", linkedin: "" });
  const [summary, setSummary] = useState("");
  const [education, setEducation] = useState([emptyEducation()]);
  const [experience, setExperience] = useState([emptyExperience()]);
  const [skills, setSkills] = useState("");
  const [certifications, setCertifications] = useState([]);
  const [projects, setProjects] = useState([]);

  const [jobDescription, setJobDescription] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [tailorResult, setTailorResult] = useState(null);
  const [tailorError, setTailorError] = useState("");
  const [useTailored, setUseTailored] = useState(true);

  const [coverLetter, setCoverLetter] = useState("");
  const [isGeneratingCover, setIsGeneratingCover] = useState(false);

  const [selectedTemplate, setSelectedTemplate] = useState("professional");
  const [activeResumeId, setActiveResumeId] = useState(null);
  const [resumeLabel, setResumeLabel] = useState("My Resume");
  const [savedResumes, setSavedResumes] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  const previewRef = useRef(null);
  const supabase = useRef(createClient()).current;
  const [session, setSession] = useState(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  function buildResumeRecord() {
    return {
      user_id: session?.user?.id,
      label: resumeLabel || "My Resume",
      summary, education, experience, skills, certifications, projects,
    };
  }

  function applyResumeRecord(row) {
    setActiveResumeId(row.id);
    setResumeLabel(row.label || "My Resume");
    setSummary(row.summary || "");
    setEducation(row.education?.length ? row.education : [emptyEducation()]);
    setExperience(row.experience?.length ? row.experience : [emptyExperience()]);
    setSkills(row.skills || "");
    setCertifications(row.certifications || []);
    setProjects(row.projects || []);
    setTailorResult(null);
    setCoverLetter("");
  }

  async function fetchSavedResumes() {
    if (!session) return;
    const { data, error } = await supabase
      .from("resumes")
      .select("id, label, updated_at")
      .eq("user_id", session.user.id)
      .order("updated_at", { ascending: false });
    if (!error && data) setSavedResumes(data);
  }

  useEffect(() => {
    if (session) fetchSavedResumes();
  }, [session]);

  async function saveResume() {
    if (!session) return;
    setIsSaving(true);
    setSaveError("");
    try {
      const record = { ...buildResumeRecord(), updated_at: new Date().toISOString() };
      let result;
      if (activeResumeId) {
        result = await supabase.from("resumes").update(record).eq("id", activeResumeId).select().single();
      } else {
        result = await supabase.from("resumes").insert(record).select().single();
      }
      if (result.error) throw result.error;
      setActiveResumeId(result.data.id);
      setLastSavedAt(new Date());
      fetchSavedResumes();
      if (tailorResult && jobDescription.trim()) {
        await supabase.from("tailored_variants").insert({
          resume_id: result.data.id,
          user_id: session.user.id,
          company_name: companyName || null,
          job_description: jobDescription,
          tailored_summary: tailorResult.summary || null,
          tailored_bullets: tailorResult.bullets || {},
          matched_skills: tailorResult.matchedSkills || [],
          missing_keywords: tailorResult.missingKeywords || [],
          cover_letter: coverLetter || null,
        });
      }
    } catch (err) {
      setSaveError("Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function loadResume(id) {
    const { data, error } = await supabase.from("resumes").select("*").eq("id", id).single();
    if (!error && data) { applyResumeRecord(data); setShowStoragePanel(false); }
  }

  async function deleteResume(id) {
    await supabase.from("resumes").delete().eq("id", id);
    if (activeResumeId === id) { setActiveResumeId(null); setResumeLabel("My Resume"); }
    fetchSavedResumes();
  }

  function startNewResume() {
    setActiveResumeId(null);
    setResumeLabel("My Resume");
    setPersonal({ name: "", email: "", phone: "", location: "", linkedin: "" });
    setSummary("");
    setEducation([emptyEducation()]);
    setExperience([emptyExperience()]);
    setSkills("");
    setCertifications([]);
    setProjects([]);
    setTailorResult(null);
    setCoverLetter("");
    setShowStoragePanel(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionChecked(true);
      if (data.session) {
        supabase
          .from("profiles")
          .select("data_consent")
          .eq("id", data.session.user.id)
          .single()
          .then(({ data: profile }) => {
            if (profile) setConsentChoice(profile.data_consent);
          });
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function updateConsent(choice) {
    setConsentChoice(choice);
    if (!session) return;
    await supabase
      .from("profiles")
      .upsert({ id: session.user.id, data_consent: choice, consent_updated_at: new Date().toISOString() });
  }

  // ---- experience helpers ----
  const updateExp = (id, patch) => setExperience((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const updateExpBullet = (id, idx, val) =>
    setExperience((arr) => arr.map((e) => (e.id === id ? { ...e, bullets: e.bullets.map((b, i) => (i === idx ? val : b)) } : e)));
  const addExpBullet = (id) =>
    setExperience((arr) => arr.map((e) => (e.id === id ? { ...e, bullets: [...e.bullets, ""] } : e)));
  const removeExpBullet = (id, idx) =>
    setExperience((arr) => arr.map((e) => (e.id === id ? { ...e, bullets: e.bullets.filter((_, i) => i !== idx) } : e)));
  const updateEdu = (id, patch) => setEducation((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const updateCert = (id, patch) => setCertifications((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const updateProj = (id, patch) => setProjects((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const canTailor = personal.name.trim().length > 0 && experience.some((e) => e.title.trim());

  async function runTailoring() {
    if (!jobDescription.trim()) return;
    setIsAnalyzing(true);
    setTailorError("");
    setTailorResult(null);
    try {
      const resumeSnapshot = {
        summary, skills,
        experience: experience.map((e) => ({ id: e.id, title: e.title, company: e.company, bullets: e.bullets.filter(Boolean) })),
      };
      const parsed = await callTailorAPI(resumeSnapshot, jobDescription);
      setTailorResult(parsed);
      setUseTailored(true);
      setStep(3);
      if (consentChoice === true && session) {
        fetch("/api/extract-signals", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ experience, skills, jobDescription, tailorResult: parsed }),
        })
          .then((r) => r.json())
          .then((result) => {
            if (!result.skipped && result.extracted) {
              setAggregationLog((log) => [{ ...result.extracted, extractedAt: new Date().toISOString() }, ...log].slice(0, 5));
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      setTailorError("Something went wrong analyzing the job description. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function generateCoverLetter() {
    setIsGeneratingCover(true);
    try {
      const resumeSnapshot = {
        name: personal.name,
        summary: useTailored && tailorResult ? tailorResult.summary : summary,
        skills,
        experience: experience.map((e) => ({
          title: e.title, company: e.company,
          bullets: (useTailored && tailorResult?.bullets?.[e.id]) || e.bullets.filter(Boolean),
        })),
      };
      const letter = await callCoverLetterAPI(resumeSnapshot, jobDescription, companyName);
      setCoverLetter(letter);
    } catch (err) {
      setCoverLetter("Something went wrong generating the cover letter. Please try again.");
    } finally {
      setIsGeneratingCover(false);
    }
  }

  async function handleExportDocx() {
    setIsExportingDocx(true);
    try {
      const payload = {
        personal, summary: displaySummary,
        experience: experience.map((e) => ({ ...e, bullets: getBullets(e) })),
        education, skills, certifications, projects,
        template: selectedTemplate,
      };
      const res = await fetch("/api/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(personal.name || "resume").replace(/\s+/g, "_")}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setSaveError("Could not generate the DOCX file. Please try again.");
    } finally {
      setIsExportingDocx(false);
    }
  }

  function handlePrint() {
    const printContent = previewRef.current;
    if (!printContent) return;
    const tpl = TEMPLATES[selectedTemplate];
    const bodyFontStack = tpl.bodyFont === "font-serif" ? "'Source Serif 4', Georgia, serif" : "Inter, system-ui, sans-serif";
    const win = window.open("", "_blank");
    win.document.write(`
      <html>
        <head>
          <title>${personal.name || "Resume"}</title>
          <style>
            body { font-family: ${bodyFontStack}; color: #1C1C1A; padding: 40px; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 26px; margin: 0 0 2px 0; }
            h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid ${tpl.accentColor}; padding-bottom: 4px; margin-top: 22px; color: ${tpl.accentColor}; }
            .contact { font-size: 12px; color: #555; margin-bottom: 14px; }
            .entry { margin-bottom: 14px; }
            .entry-title { font-weight: 600; font-size: 14px; }
            .entry-sub { font-size: 12px; color: #555; font-style: italic; margin-bottom: 4px; }
            ul { margin: 4px 0 0 18px; padding: 0; font-size: 13px; line-height: 1.5; }
            p { font-size: 13px; line-height: 1.5; }
            .skills { font-size: 13px; }
          </style>
        </head>
        <body>${printContent.innerHTML}</body>
      </html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); }, 300);
  }

  const displaySummary = useTailored && tailorResult ? tailorResult.summary : summary;
  const getBullets = (exp) => (useTailored && tailorResult?.bullets?.[exp.id]) || exp.bullets.filter(Boolean);

  // Auth + consent gates
  if (!sessionChecked) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 size={20} className="animate-spin text-stone-400" />
      </div>
    );
  }

  if (!session) return <LoginScreen supabase={supabase} />;

  if (consentChoice === null) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex items-center justify-center p-6" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Inter:wght@400;500;600;700&display=swap'); .font-serif { font-family: 'Source Serif 4', Georgia, serif; }`}</style>
        <div className="max-w-lg w-full bg-white rounded-lg border border-stone-200 p-7">
          <div className="w-10 h-10 rounded-full bg-[#1E3A5F]/10 flex items-center justify-center mb-4">
            <Shield size={18} className="text-[#1E3A5F]" />
          </div>
          <h1 className="font-serif text-xl mb-2">Before you start</h1>
          <p className="text-sm text-stone-600 leading-relaxed mb-4">
            ResumePilot is free, with no subscription. To support that, we use anonymized, aggregated patterns from resumes and job descriptions to build insights products we sell to recruiters and HR research firms.
          </p>
          <div className="bg-stone-50 rounded-md border border-stone-200 p-4 mb-4 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">What this means for you</p>
            <ul className="text-sm text-stone-700 space-y-1.5">
              <li className="flex gap-2"><Check size={14} className="text-[#7A8B6F] mt-0.5 shrink-0" /> Your name, email, phone, and links are never included in anything we sell</li>
              <li className="flex gap-2"><Check size={14} className="text-[#7A8B6F] mt-0.5 shrink-0" /> Only pooled statistics across many people are ever shared — never your individual resume</li>
              <li className="flex gap-2"><Check size={14} className="text-[#7A8B6F] mt-0.5 shrink-0" /> You can turn this off anytime in settings</li>
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <button onClick={() => updateConsent(true)} className="w-full bg-[#1E3A5F] text-white px-5 py-2.5 rounded-md font-medium text-sm hover:bg-[#142940] transition-colors">
              Agree and use anonymized data to keep this free
            </button>
            <button onClick={() => updateConsent(false)} className="w-full text-stone-500 hover:text-stone-800 px-5 py-2.5 rounded-md font-medium text-sm border border-stone-200">
              Continue without contributing data
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Inter:wght@400;500;600;700&display=swap'); .font-serif { font-family: 'Source Serif 4', Georgia, serif; }`}</style>

      {/* Header */}
      <header className="border-b border-stone-200 bg-[#FAF9F6] sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-[#1E3A5F] flex items-center justify-center">
              <FileText size={15} className="text-[#FAF9F6]" />
            </div>
            <span className="font-serif text-lg tracking-tight">ResumePilot</span>
          </div>
          <nav className="flex items-center gap-1 text-sm">
            {[
              { n: 1, label: "Build" },
              { n: 2, label: "Tailor" },
              { n: 3, label: "Export" },
              { n: 4, label: "Discover" },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center">
                <button
                  onClick={() => setStep(s.n)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${step === s.n ? "bg-[#1E3A5F] text-white" : "text-stone-500 hover:text-stone-800"}`}
                >
                  {s.label}
                </button>
                {i < 3 && <ChevronRight size={14} className="text-stone-300 mx-0.5" />}
              </div>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowStoragePanel(true)} className="flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-800 border border-stone-200 rounded-md px-2.5 py-1.5">
              <Folder size={13} /> My resumes
            </button>
            <button onClick={saveResume} disabled={isSaving} className="flex items-center gap-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#142940] rounded-md px-2.5 py-1.5 disabled:opacity-50">
              {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              {isSaving ? "Saving..." : "Save"}
            </button>
            <button onClick={() => setShowInsightsPanel(true)} className="flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-800 border border-stone-200 rounded-md px-2.5 py-1.5">
              <Shield size={13} /> Data settings
            </button>
            <button onClick={() => supabase.auth.signOut()} className="text-xs font-medium text-stone-400 hover:text-stone-700 px-2">
              Sign out
            </button>
          </div>
        </div>
        {lastSavedAt && <div className="max-w-6xl mx-auto px-6 pb-1.5 -mt-1 text-[11px] text-stone-400">Saved {lastSavedAt.toLocaleTimeString()}</div>}
        {saveError && <div className="max-w-6xl mx-auto px-6 pb-1.5 -mt-1 text-[11px] text-red-500">{saveError}</div>}
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-8">
        {/* LEFT: workspace */}
        <div className="space-y-8">

          {/* STEP 1: BUILD */}
          {step === 1 && (
            <div className="space-y-8">
              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={User} title="Personal details" />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Full name" value={personal.name} onChange={(v) => setPersonal({ ...personal, name: v })} placeholder="Jordan Reyes" />
                  <Field label="Email" value={personal.email} onChange={(v) => setPersonal({ ...personal, email: v })} placeholder="jordan@email.com" />
                  <Field label="Phone" value={personal.phone} onChange={(v) => setPersonal({ ...personal, phone: v })} placeholder="(555) 123-4567" />
                  <Field label="Location" value={personal.location} onChange={(v) => setPersonal({ ...personal, location: v })} placeholder="Austin, TX" />
                  <Field label="LinkedIn / site" value={personal.linkedin} onChange={(v) => setPersonal({ ...personal, linkedin: v })} placeholder="linkedin.com/in/jordanreyes" />
                </div>
                <div className="mt-3">
                  <TextAreaField label="Professional summary" value={summary} onChange={setSummary} placeholder="2-3 sentences summarizing your experience and strengths..." rows={3} />
                </div>
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Briefcase} title="Work experience" onAdd={() => setExperience([...experience, emptyExperience()])} addLabel="Add role" />
                <div className="space-y-5">
                  {experience.map((exp) => (
                    <div key={exp.id} className="border border-stone-200 rounded-md p-4 relative">
                      {experience.length > 1 && (
                        <button onClick={() => setExperience(experience.filter((e) => e.id !== exp.id))} className="absolute top-3 right-3 text-stone-400 hover:text-red-500"><Trash2 size={14} /></button>
                      )}
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <Field label="Job title" value={exp.title} onChange={(v) => updateExp(exp.id, { title: v })} placeholder="Senior Product Manager" />
                        <Field label="Company" value={exp.company} onChange={(v) => updateExp(exp.id, { company: v })} placeholder="Acme Corp" />
                        <Field label="Start date" value={exp.start} onChange={(v) => updateExp(exp.id, { start: v })} placeholder="Jan 2022" />
                        <Field label="End date" value={exp.end} onChange={(v) => updateExp(exp.id, { end: v })} placeholder="Present" />
                      </div>
                      <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1">Bullet points</span>
                      <div className="space-y-2">
                        {exp.bullets.map((b, i) => (
                          <div key={i} className="flex gap-2">
                            <input value={b} onChange={(e) => updateExpBullet(exp.id, i, e.target.value)} placeholder="Led cross-functional team to launch..." className="flex-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" />
                            {exp.bullets.length > 1 && <button onClick={() => removeExpBullet(exp.id, i)} className="text-stone-400 hover:text-red-500"><Trash2 size={14} /></button>}
                          </div>
                        ))}
                        <button onClick={() => addExpBullet(exp.id)} className="text-xs font-medium text-[#1E3A5F] flex items-center gap-1"><Plus size={12} /> Add bullet</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={GraduationCap} title="Education" onAdd={() => setEducation([...education, emptyEducation()])} addLabel="Add school" />
                <div className="space-y-4">
                  {education.map((edu) => (
                    <div key={edu.id} className="border border-stone-200 rounded-md p-4 relative grid grid-cols-2 gap-3">
                      {education.length > 1 && <button onClick={() => setEducation(education.filter((e) => e.id !== edu.id))} className="absolute top-3 right-3 text-stone-400 hover:text-red-500"><Trash2 size={14} /></button>}
                      <Field label="School" value={edu.school} onChange={(v) => updateEdu(edu.id, { school: v })} placeholder="University of Texas" />
                      <Field label="Degree" value={edu.degree} onChange={(v) => updateEdu(edu.id, { degree: v })} placeholder="B.S." />
                      <Field label="Field of study" value={edu.field} onChange={(v) => updateEdu(edu.id, { field: v })} placeholder="Computer Science" />
                      <Field label="Graduation year" value={edu.end} onChange={(v) => updateEdu(edu.id, { end: v })} placeholder="2021" />
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Sparkles} title="Skills" />
                <TextAreaField label="Comma-separated skills" value={skills} onChange={setSkills} placeholder="Product strategy, SQL, A/B testing, Figma, Roadmapping" rows={2} />
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Award} title="Certifications" onAdd={() => setCertifications([...certifications, emptyCert()])} addLabel="Add certification" />
                {certifications.length === 0 && <p className="text-sm text-stone-400">None added yet.</p>}
                <div className="space-y-3">
                  {certifications.map((c) => (
                    <div key={c.id} className="border border-stone-200 rounded-md p-3 relative grid grid-cols-3 gap-2">
                      <button onClick={() => setCertifications(certifications.filter((x) => x.id !== c.id))} className="absolute top-2 right-2 text-stone-400 hover:text-red-500"><Trash2 size={13} /></button>
                      <Field label="Name" value={c.name} onChange={(v) => updateCert(c.id, { name: v })} placeholder="PMP" />
                      <Field label="Issuer" value={c.issuer} onChange={(v) => updateCert(c.id, { issuer: v })} placeholder="PMI" />
                      <Field label="Year" value={c.year} onChange={(v) => updateCert(c.id, { year: v })} placeholder="2023" />
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Folder} title="Projects" onAdd={() => setProjects([...projects, emptyProject()])} addLabel="Add project" />
                {projects.length === 0 && <p className="text-sm text-stone-400">None added yet.</p>}
                <div className="space-y-3">
                  {projects.map((p) => (
                    <div key={p.id} className="border border-stone-200 rounded-md p-3 relative space-y-2">
                      <button onClick={() => setProjects(projects.filter((x) => x.id !== p.id))} className="absolute top-2 right-2 text-stone-400 hover:text-red-500"><Trash2 size={13} /></button>
                      <div className="grid grid-cols-2 gap-2">
                        <Field label="Project name" value={p.name} onChange={(v) => updateProj(p.id, { name: v })} placeholder="Internal analytics dashboard" />
                        <Field label="Link (optional)" value={p.link} onChange={(v) => updateProj(p.id, { link: v })} placeholder="github.com/..." />
                      </div>
                      <TextAreaField label="Description" value={p.description} onChange={(v) => updateProj(p.id, { description: v })} placeholder="What did you build and what was the impact?" rows={2} />
                    </div>
                  ))}
                </div>
              </section>

              <div className="flex justify-end">
                <button onClick={() => setStep(2)} disabled={!canTailor} className="flex items-center gap-2 bg-[#1E3A5F] text-white px-5 py-2.5 rounded-md font-medium text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#142940] transition-colors">
                  Continue to tailoring <ChevronRight size={15} />
                </button>
              </div>
              {!canTailor && <p className="text-xs text-stone-400 text-right">Add your name and at least one role to continue.</p>}
            </div>
          )}

          {/* STEP 2: TAILOR */}
          {step === 2 && (
            <div className="space-y-5">
              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Sparkles} title="Tailor to a job description" />
                <p className="text-sm text-stone-500 mb-4">Paste the job posting below. The AI will rewrite your summary, sharpen your bullet points, and flag keywords you're missing.</p>
                <div className="space-y-3">
                  <Field label="Company name (optional)" value={companyName} onChange={setCompanyName} placeholder="Acme Corp" />
                  <TextAreaField label="Job description" value={jobDescription} onChange={setJobDescription} placeholder="Paste the full job posting here..." rows={12} />
                </div>
                <button onClick={runTailoring} disabled={!jobDescription.trim() || isAnalyzing} className="mt-4 w-full flex items-center justify-center gap-2 bg-[#1E3A5F] text-white px-5 py-2.5 rounded-md font-medium text-sm disabled:opacity-40 hover:bg-[#142940] transition-colors">
                  {isAnalyzing ? <><Loader2 size={15} className="animate-spin" /> Analyzing...</> : <><Sparkles size={15} /> Tailor my resume</>}
                </button>
                {tailorError && <p className="text-sm text-red-600 mt-2">{tailorError}</p>}
              </section>
              <button onClick={() => setStep(1)} className="text-sm text-stone-500 hover:text-stone-800">← Back to resume builder</button>
            </div>
          )}

          {/* STEP 3: EXPORT */}
          {step === 3 && (
            <div className="space-y-5">
              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <SectionHeader icon={Sparkles} title="AI tailoring results" />
                  {tailorResult && (
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-600 -mt-3">
                      <input type="checkbox" checked={useTailored} onChange={(e) => setUseTailored(e.target.checked)} className="accent-[#1E3A5F]" />
                      Apply tailored version
                    </label>
                  )}
                </div>
                {!tailorResult && <p className="text-sm text-stone-400">Run tailoring from the previous step to see results here.</p>}
                {tailorResult && (
                  <div className="space-y-4">
                    {tailorResult.matchedSkills?.length > 0 && (
                      <div>
                        <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1.5">Matched skills</span>
                        <div className="flex flex-wrap gap-1.5">
                          {tailorResult.matchedSkills.map((s, i) => (
                            <span key={i} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-[#7A8B6F]/15 text-[#4d5c43] font-medium"><Check size={11} /> {s}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {tailorResult.missingKeywords?.length > 0 && (
                      <div>
                        <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1.5">Keywords to consider adding</span>
                        <div className="flex flex-wrap gap-1.5">
                          {tailorResult.missingKeywords.map((s, i) => (
                            <span key={i} className="text-xs px-2 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">{s}</span>
                          ))}
                        </div>
                        <p className="text-xs text-stone-400 mt-1.5">Add these only if genuinely true of your experience.</p>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={FileText} title="Cover letter" />
                {!coverLetter && (
                  <button onClick={generateCoverLetter} disabled={isGeneratingCover || !jobDescription.trim()} className="w-full flex items-center justify-center gap-2 bg-stone-100 text-stone-700 px-5 py-2.5 rounded-md font-medium text-sm hover:bg-stone-200 transition-colors disabled:opacity-40">
                    {isGeneratingCover ? <><Loader2 size={15} className="animate-spin" /> Writing cover letter...</> : "Generate cover letter"}
                  </button>
                )}
                {coverLetter && (
                  <div>
                    <textarea value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} rows={10} className="w-full text-sm border border-stone-200 rounded-md p-3 font-serif leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" />
                    <button onClick={generateCoverLetter} className="mt-2 text-xs font-medium text-[#1E3A5F]">Regenerate</button>
                  </div>
                )}
              </section>

              <section className="bg-white rounded-lg border border-stone-200 p-5">
                <SectionHeader icon={Download} title="Export" />
                <p className="text-sm text-stone-500 mb-3">Download as PDF or DOCX for editing in Word.</p>
                <div className="flex gap-2">
                  <button onClick={handlePrint} className="flex-1 flex items-center justify-center gap-2 bg-[#1E3A5F] text-white px-4 py-2.5 rounded-md font-medium text-sm hover:bg-[#142940] transition-colors">
                    <Download size={15} /> Save as PDF
                  </button>
                  <button onClick={handleExportDocx} disabled={isExportingDocx} className="flex-1 flex items-center justify-center gap-2 border border-stone-300 text-stone-700 px-4 py-2.5 rounded-md font-medium text-sm hover:bg-stone-50 transition-colors disabled:opacity-50">
                    {isExportingDocx ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />}
                    {isExportingDocx ? "Generating..." : "Save as DOCX"}
                  </button>
                </div>
              </section>

              <button onClick={() => setStep(2)} className="text-sm text-stone-500 hover:text-stone-800">← Back to tailoring</button>
            </div>
          )}

          {/* STEP 4: DISCOVER */}
          {step === 4 && (
            <div className="space-y-5">
              <DiscoverTab
                resumeState={{ summary, experience, education, skills, certifications, projects }}
                session={session}
              />
              <button onClick={() => setStep(1)} className="text-sm text-stone-500 hover:text-stone-800">← Back to resume builder</button>
            </div>
          )}

        </div>

        {/* RIGHT: live preview */}
        <div className="lg:sticky lg:top-24 self-start">
          <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
            <div className="bg-stone-50 border-b border-stone-200 px-4 py-2 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-stone-500 uppercase tracking-wide">Live preview</span>
              <div className="flex items-center gap-1">
                {TEMPLATE_ORDER.map((key) => (
                  <button key={key} onClick={() => setSelectedTemplate(key)} title={TEMPLATES[key].description}
                    className={`text-[11px] font-medium px-2 py-1 rounded-md transition-colors ${selectedTemplate === key ? "bg-[#1E3A5F] text-white" : "text-stone-500 hover:bg-stone-200"}`}>
                    {TEMPLATES[key].label}
                  </button>
                ))}
              </div>
              {tailorResult && useTailored && <span className="text-xs font-medium text-[#1E3A5F] flex items-center gap-1"><Sparkles size={11} /> Tailored</span>}
            </div>
            <div className="p-6 max-h-[75vh] overflow-y-auto">
              {(() => {
                const tpl = TEMPLATES[selectedTemplate];
                const heading = (text) => (
                  <h2 className={`${tpl.headingFont} ${tpl.headingStyle} mt-4 mb-2`} style={{ color: tpl.accentColor, borderColor: tpl.accentColor }}>{text}</h2>
                );
                return (
                  <div ref={previewRef} className={`${tpl.bodyFont} text-[13px] leading-relaxed text-stone-800`}>
                    <h1 className={`${tpl.nameFont} ${tpl.nameStyle} text-stone-900`}>{personal.name || "Your Name"}</h1>
                    <div className="contact text-xs text-stone-500 mt-1 mb-3">
                      {[personal.email, personal.phone, personal.location, personal.linkedin].filter(Boolean).join("  •  ") || "email • phone • location"}
                    </div>
                    {displaySummary && (<>{heading("Summary")}<p>{displaySummary}</p></>)}
                    {experience.some((e) => e.title) && (
                      <>{heading("Experience")}
                        {experience.filter((e) => e.title).map((exp) => (
                          <div key={exp.id} className="entry mb-3">
                            <div className="entry-title font-semibold text-stone-900">{exp.title}{exp.company ? `, ${exp.company}` : ""}</div>
                            <div className="entry-sub text-xs text-stone-500 italic mb-1">{[exp.start, exp.end].filter(Boolean).join(" – ")}</div>
                            <ul className="list-disc ml-4 space-y-0.5">{getBullets(exp).map((b, i) => <li key={i}>{b}</li>)}</ul>
                          </div>
                        ))}
                      </>
                    )}
                    {education.some((e) => e.school) && (
                      <>{heading("Education")}
                        {education.filter((e) => e.school).map((edu) => (
                          <div key={edu.id} className="mb-1.5">
                            <span className="font-semibold text-stone-900">{edu.school}</span>
                            {edu.degree || edu.field ? `, ${[edu.degree, edu.field].filter(Boolean).join(" in ")}` : ""}
                            {edu.end ? <span className="text-stone-500 text-xs italic"> ({edu.end})</span> : null}
                          </div>
                        ))}
                      </>
                    )}
                    {skills && (<>{heading("Skills")}<p className="skills">{skills}</p></>)}
                    {certifications.some((c) => c.name) && (
                      <>{heading("Certifications")}
                        {certifications.filter((c) => c.name).map((c) => (
                          <div key={c.id} className="mb-1">{c.name}{c.issuer ? ` — ${c.issuer}` : ""}{c.year ? ` (${c.year})` : ""}</div>
                        ))}
                      </>
                    )}
                    {projects.some((p) => p.name) && (
                      <>{heading("Projects")}
                        {projects.filter((p) => p.name).map((p) => (
                          <div key={p.id} className="mb-2">
                            <span className="font-semibold text-stone-900">{p.name}</span>
                            {p.description && <p className="text-stone-700">{p.description}</p>}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </main>

      {/* Storage panel */}
      {showStoragePanel && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setShowStoragePanel(false)}>
          <div className="bg-white rounded-lg max-w-lg w-full max-h-[85vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-lg flex items-center gap-2"><Folder size={17} className="text-[#1E3A5F]" /> My resumes</h2>
              <button onClick={() => setShowStoragePanel(false)} className="text-stone-400 hover:text-stone-700"><X size={18} /></button>
            </div>
            <label className="block mb-4">
              <span className="block text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1">Current resume name</span>
              <input value={resumeLabel} onChange={(e) => setResumeLabel(e.target.value)} placeholder="e.g. Resume — Acme Corp PM role" className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]" />
            </label>
            <button onClick={startNewResume} className="w-full mb-4 flex items-center justify-center gap-2 border border-stone-300 text-stone-700 px-4 py-2 rounded-md text-sm font-medium hover:bg-stone-50">
              <Plus size={14} /> Start a new blank resume
            </button>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500 mb-2">Saved resumes {savedResumes.length === 0 && "(none yet)"}</p>
            <div className="space-y-2">
              {savedResumes.map((r) => (
                <div key={r.id} className={`flex items-center justify-between border rounded-md px-3 py-2 ${r.id === activeResumeId ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-stone-200"}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-800 truncate">{r.label}</p>
                    <p className="text-xs text-stone-400">Updated {new Date(r.updated_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {r.id !== activeResumeId && <button onClick={() => loadResume(r.id)} className="text-xs font-medium text-[#1E3A5F] hover:text-[#142940]">Load</button>}
                    <button onClick={() => deleteResume(r.id)} className="text-stone-400 hover:text-red-500"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Data settings / insights panel */}
      {showInsightsPanel && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setShowInsightsPanel(false)}>
          <div className="bg-white rounded-lg max-w-lg w-full max-h-[85vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-lg flex items-center gap-2"><Shield size={17} className="text-[#1E3A5F]" /> Data & insights</h2>
              <button onClick={() => setShowInsightsPanel(false)} className="text-stone-400 hover:text-stone-700"><X size={18} /></button>
            </div>
            <div className="mb-5 p-4 rounded-md border border-stone-200 bg-stone-50">
              <p className="text-sm font-medium mb-1">Contribute anonymized data to keep this free</p>
              <p className="text-xs text-stone-500 mb-3">Currently: <span className={consentChoice ? "text-[#4d5c43] font-medium" : "text-stone-700 font-medium"}>{consentChoice ? "Contributing" : "Not contributing"}</span></p>
              <div className="flex gap-2">
                <button onClick={() => updateConsent(true)} className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium ${consentChoice ? "bg-[#1E3A5F] text-white" : "border border-stone-300 text-stone-600"}`}>Turn on</button>
                <button onClick={() => updateConsent(false)} className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium ${!consentChoice ? "bg-stone-700 text-white" : "border border-stone-300 text-stone-600"}`}>Turn off</button>
              </div>
            </div>
            <div className="flex items-start gap-2 mb-4 text-xs text-stone-500">
              <Info size={14} className="shrink-0 mt-0.5" />
              <p>Only anonymized signals are ever extracted — no name, email, phone, location, links, or raw text. Each extraction is shown below so nothing is hidden.</p>
            </div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500 mb-2">Recent extractions {aggregationLog.length === 0 && "(none yet)"}</p>
            <div className="space-y-3">
              {aggregationLog.map((entry, i) => (
                <div key={i} className="border border-stone-200 rounded-md p-3 text-xs">
                  <p className="text-stone-400 mb-2">{new Date(entry.extractedAt).toLocaleString()}</p>
                  {entry.titleTokens?.length > 0 && <p className="mb-1"><span className="font-medium text-stone-700">Title tokens:</span> {entry.titleTokens.join(", ")}</p>}
                  {entry.skillTokens?.length > 0 && <p className="mb-1"><span className="font-medium text-stone-700">Skill tokens:</span> {entry.skillTokens.join(", ")}</p>}
                  {entry.matchedSkillTokens?.length > 0 && <p className="mb-1"><span className="font-medium text-stone-700">Matched skills:</span> {entry.matchedSkillTokens.join(", ")}</p>}
                  {entry.topJdTerms?.length > 0 && <p className="mb-1"><span className="font-medium text-stone-700">Top JD terms:</span> {entry.topJdTerms.join(", ")}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
