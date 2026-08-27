"use client";

import { useState } from "react";

interface JobInputFormProps {
  onSubmit: (data: {
    company: string;
    role: string;
    jobDescription: string;
    jobUrl: string;
    location: string;
    resumeType: string;
    emphasis: string;
  }) => void;
  initialData?: {
    company: string;
    role: string;
    jobDescription: string;
    jobUrl: string;
    location: string;
    resumeType: string;
    emphasis: string;
  };
}

const RESUME_TYPES = [
  { value: "internship", label: "Internship" },
  { value: "fulltime", label: "Full-time" },
  { value: "research", label: "Research" },
  { value: "general", label: "General" },
] as const;

export default function JobInputForm({ onSubmit, initialData }: JobInputFormProps) {
  const [form, setForm] = useState(
    initialData || {
      company: "",
      role: "",
      jobDescription: "",
      jobUrl: "",
      location: "",
      resumeType: "general",
      emphasis: "",
    }
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Company Name
        </label>
        <input
          type="text"
          name="company"
          value={form.company}
          onChange={handleChange}
          placeholder="e.g., Amazon Web Services"
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Job Title / Role
        </label>
        <input
          type="text"
          name="role"
          value={form.role}
          onChange={handleChange}
          placeholder="e.g., Software Development Engineer Intern"
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Job Description
        </label>
        <textarea
          name="jobDescription"
          rows={8}
          value={form.jobDescription}
          onChange={handleChange}
          placeholder="Paste the full job description here (required for accurate optimization)..."
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
          required
        />
        <p className="mt-2 text-xs text-zinc-500">
          Do not depend only on the company name. The actual job description must be
          the primary source for optimization.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Job Posting URL (optional)
        </label>
        <input
          type="url"
          name="jobUrl"
          value={form.jobUrl}
          onChange={handleChange}
          placeholder="https://example.com/job-posting"
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Location
        </label>
        <input
          type="text"
          name="location"
          value={form.location}
          onChange={handleChange}
          placeholder="e.g., Chennai, India or Remote"
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Resume Type
        </label>
        <div className="flex flex-wrap gap-2">
          {RESUME_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, resumeType: t.value }))}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                form.resumeType === t.value
                  ? "border-gold-400/50 bg-gold-500/20 text-gold-200"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-300 mb-2">
          Emphasize Specific Areas (optional)
        </label>
        <textarea
          name="emphasis"
          rows={3}
          value={form.emphasis}
          onChange={handleChange}
          placeholder="e.g., Python, full-stack development, AI/ML, leadership..."
          className="w-full bg-white/5 border border-white/10 rounded-md px-4 py-2 text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-gold-400/30"
        />
        <p className="mt-2 text-xs text-zinc-500">
          What aspects should be highlighted for this role?
        </p>
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          className="px-6 py-2.5 bg-gold-500 text-black font-medium rounded-full hover:bg-gold-400 transition-colors"
        >
          Analyze My Profile →
        </button>
      </div>
    </form>
  );
}
