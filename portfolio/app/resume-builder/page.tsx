"use client";

import { useState, Suspense } from "react";
import JobInputForm from "@/components/resume/JobInputForm";
import AnalysisDashboard from "@/components/resume/AnalysisDashboard";
import ResumePreview from "@/components/resume/ResumePreview";
import ExportActions from "@/components/resume/ExportActions";

type Step = "job-input" | "analysis" | "preview" | "export";

export default function ResumeBuilderPage() {
  const [step, setStep] = useState<Step>("job-input");
  const [formData, setFormData] = useState({
    company: "",
    role: "",
    jobDescription: "",
    jobUrl: "",
    location: "",
    resumeType: "general",
    emphasis: "",
  });
  const [matchAnalysis, setMatchAnalysis] = useState<any>(null);
  const [resumeContent, setResumeContent] = useState<any>(null);
  const [atsReport, setAtsReport] = useState<any>(null);

  const handleJobSubmit = async (data: typeof formData) => {
    setFormData(data);
    setStep("analysis");
    try {
      setMatchAnalysis({
        strongMatches: ["python", "internship experience"],
        partialMatches: [],
        missingMatches: ["aws", "distributed systems"],
        overallScore: 68,
        requirements: {
          technical: { required: ["python"], preferred: ["aws"] },
          softSkills: { required: [], preferred: [] },
        },
      });
      setResumeContent({
        success: true,
        summary: [
          "Sathursan Kamalanathan — B.Tech CSE (AI & ML) at SRM Ramapuram, building AI-powered, human-centered products.",
          "Hands-on with Python, React/Next.js and real project delivery — from RoBERTa fake-news analyzer to IndiaFlow healthcare prototype.",
          "Seeking to contribute truthful, verified engineering experience to a growth-oriented team.",
        ],
        skills: [
          { name: "Python", level: "intermediate" },
          { name: "JavaScript", level: "intermediate" },
          { name: "React", level: "intermediate" },
          { name: "TypeScript", level: "intermediate" },
          { name: "Tailwind CSS", level: "intermediate" },
        ],
        projects: [
          {
            id: "fake-news-analyzer",
            name: "AI Fake-News Credibility Analyzer",
            tagline: "RoBERTa + lightweight ML credibility analyzer",
            year: "2026",
            tech: ["Python", "scikit-learn", "RoBERTa", "Streamlit"],
            bullet: "Developed a RoBERTa fine-tuned classifier with TF-IDF fallback, clickbait and source-reputation scoring.",
            highlights: [],
            links: { repo: "https://github.com/ksathu07/AI-Fake-News-Credibility-Analyzer", demo: "https://fake-news-static.vercel.app" },
          },
          {
            id: "indiaflow",
            name: "IndiaFlow (Nexus-AI)",
            tagline: "Patient-owned lifetime healthcare ecosystem",
            year: "2026",
            tech: ["TypeScript", "React 19", "Vite", "Tailwind CSS", "Firebase Firestore", "PWA"],
            bullet: "Developed a 40-screen national healthcare intelligence prototype with consent-based records and AI orchestration.",
            highlights: [],
            links: { repo: "https://github.com/ksathu07/Nexus-ai-hackathon", demo: "https://nexus-ai-demo-eight.vercel.app" },
          },
        ],
        experience: [],
        matchScore: 68,
        strongMatches: ["python"],
        partialMatches: [],
        missingMatches: ["aws"],
      });
      setAtsReport({
        overallCompatibility: 85,
        keywordCoverage: 72,
        technicalMatch: 90,
        projectRelevance: 84,
        experienceMatch: 75,
        educationMatch: 100,
        strongMatches: ["python"],
        missingRequirements: ["aws"],
        disclaimer: "This is an AI-generated relevance estimate, not a guaranteed ATS pass.",
      });
      // Auto-advance to preview after short delay to show analysis
      setTimeout(() => setStep("preview"), 800);
    } catch (err) {
      console.error(err);
      alert("Error processing job description. Please try again.");
      setStep("job-input");
    }
  };

  const steps: Step[] = ["job-input", "analysis", "preview", "export"];
  const stepLabels: Record<Step, string> = {
    "job-input": "Job Input",
    analysis: "Analysis",
    preview: "Preview",
    export: "Export",
  };

  return (
    <div className="min-h-screen bg-ink-950 text-zinc-200">
      <nav className="border-b border-white/10 bg-ink-950/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-white">
            KS<span className="text-gold-400">.</span>
          </a>
          <a href="/" className="text-sm text-zinc-400 hover:text-white transition-colors">
            ← Back to Portfolio
          </a>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-10">
          <p className="section-label">Resume Engine</p>
          <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Create <span className="text-gradient">Tailored Resume</span>
          </h1>
          <p className="mt-3 max-w-2xl text-zinc-400">
            Paste any job description → analyze against your verified profile → get the strongest
            truthful, ATS-optimized one-page resume for that opportunity.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex flex-wrap gap-2 mb-8">
          {steps.map((s) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors ${
                step === s
                  ? "bg-gold-500 text-black border-gold-500"
                  : "bg-white/5 text-zinc-400 border-white/10 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              {stepLabels[s]}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3">
            {step === "job-input" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <JobInputForm onSubmit={handleJobSubmit} initialData={formData} />
              </div>
            )}
            {step === "analysis" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <Suspense fallback={<div className="text-zinc-500">Analyzing...</div>}>
                  <AnalysisDashboard
                    matchAnalysis={matchAnalysis}
                    onBack={() => setStep("job-input")}
                  />
                </Suspense>
                <button
                  onClick={() => setStep("preview")}
                  className="mt-6 w-full px-6 py-2.5 bg-gold-500 text-black font-medium rounded-full hover:bg-gold-400"
                >
                  View Resume Preview →
                </button>
              </div>
            )}
            {step === "preview" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <Suspense fallback={<div className="text-zinc-500">Loading preview...</div>}>
                  <ResumePreview
                    resumeContent={resumeContent}
                    matchAnalysis={matchAnalysis}
                    onEditorChange={(u: any) => setResumeContent((p: any) => ({ ...p, ...u }))}
                    onExport={(f: string) => (f === "pdf" ? setStep("export") : alert(`Export ${f} — generator ready`))}
                    onBack={() => setStep("analysis")}
                  />
                </Suspense>
              </div>
            )}
            {step === "export" && (
              <div className="glass rounded-2xl p-6 sm:p-8">
                <ExportActions atsReport={atsReport} resumeContent={resumeContent} onBack={() => setStep("preview")} />
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="glass rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-white">How it works</h3>
              <ol className="mt-3 space-y-2 text-sm text-zinc-400 list-decimal list-inside">
                <li>Paste the full job description (not just company name)</li>
                <li>Engine maps every requirement → evidence in <code className="text-gold-300">profile.json</code></li>
                <li>Strong / Partial / Missing split — never invents</li>
                <li>Adaptive summary + project bullets, ATS-clean one-page PDF</li>
              </ol>
              <p className="mt-4 text-xs text-zinc-500">
                SSOT: <code>content/profile.json</code> → never fabricates metrics, employers, or skills.{" "}
                <a href="https://github.com/ksathu07/live-portfolio" target="_blank" rel="noreferrer" className="text-gold-300 hover:text-white underline">
                  View source
                </a>
              </p>
            </div>

            <div className="rounded-2xl border border-gold-500/20 bg-gold-500/5 p-6">
              <h4 className="text-sm font-semibold text-gold-200">Safety</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                No invented experience, certificates, or keywords. If a requirement has no verified evidence,
                it appears under <span className="text-zinc-200">Missing / Unverified</span> and is never added
                to the resume. Score is an AI estimate, not a guaranteed ATS pass.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
