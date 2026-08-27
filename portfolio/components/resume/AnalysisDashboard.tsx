/* Analysis Dashboard
 * Step 2 of the resume builder wizard.
 * Displays: match score, Strong/Partial/Missing lists, selected projects/skills,
 *           with "Why selected?" tooltips for transparency.
 */

import { useState } from 'react'

interface AnalysisDashboardProps {
  matchAnalysis: any
  onBack: () => void
}

export default function AnalysisDashboard({ matchAnalysis, onBack }: AnalysisDashboardProps) {
  const [showWhySelected, setShowWhySelected] = useState<string | null>(null)
  const strongMatches = matchAnalysis.strongMatches || []
  const partialMatches = matchAnalysis.partialMatches || []
  const missingMatches = matchAnalysis.missingMatches || []
  const overallScore = matchAnalysis.overallScore || 0

  return (
    <div className="space-y-6">
      {/* Match Score */}
      <div className="p-6 bg-white/5 rounded-2xl border border-white/10">
        <h2 className="text-xl font-bold text-white mb-4">Match Analysis</h2>
        <div className="text-4xl font-display font-bold text-gold-400">
          {overallScore}%
        </div>
        <p className="text-zinc-400/60 mt-2">
          AI-generated relevance estimate - not a guaranteed ATS pass
        </p>
      </div>

      {/* Strong Matches */}
      <div>
        <h3 className="text-sm font-medium text-gold-300 mb-3">Strong Matches</h3>
        {strongMatches.length > 0 ? (
          <ul className="space-y-2 text-zinc-300">
            {strongMatches.map((skill: string, i: number) => (
              <li key={i} className="flex items-center gap-2">
                <span className="text-gold-300">{skill}</span>
                <span
                  className="cursor-pointer text-xs text-gold-400/60 hover:underline"
                  onClick={() => setShowWhySelected(skill)}
                >
                  Why?
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-zinc-500/60">No strong matches found</p>
        )}
      </div>

      {/* Partial Matches */}
      <div>
        <h3 className="text-sm font-medium text-zinc-300 mb-3">Partial Matches</h3>
        {partialMatches.length > 0 ? (
          <ul className="space-y-2 text-zinc-400/60">
            {partialMatches.map((skill: string, i: number) => (
              <li key={i} className="flex items-center gap-2">
                <span className="text-zinc-400/60">△</span>
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-zinc-500/60">Partial matches available</p>
        )}
      </div>

      {/* Missing / Unverified */}
      <div>
        <h3 className="text-sm font-medium text-red-400 mb-3">Missing / Unverified</h3>
        {missingMatches.length > 0 ? (
          <ul className="space-y-2 text-zinc-500">
            {missingMatches.map((skill: string, i: number) => (
              <li key={i} className="flex items-center gap-2">
                <span className="text-zinc-400/30">✗</span>
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-zinc-500/60">No missing requirements</p>
        )}
      </div>

      {/* Why Selected Tooltip */}
      {showWhySelected && (
        <div className="fixed inset-0 bg-black/60 opacity-80 z-50 flex items-center justify-center p-8">
          <div className="bg-white/90 rounded-xl p-6 max-w-md text-center">
            <p className="font-medium text-zinc-900">{showWhySelected}</p>
            <button
              onClick={() => setShowWhySelected(null)}
              className="mt-4 text-gold-600 underline cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Back button */}
      <div className="mt-8">
        <button
          onClick={onBack}
          className="w-full px-6 py-2 bg-white/5 border border-white/10 rounded-md text-sm font-medium text-zinc-300 hover:bg-white/10 transition-colors"
        >
          ← Back to Job Input
        </button>
      </div>
    </div>
  )
}