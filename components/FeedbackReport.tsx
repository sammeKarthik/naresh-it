
import React, { useEffect, useState } from 'react';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { TranscriptionEntry, InterviewFeedback } from '../types';

interface FeedbackReportProps {
  history: TranscriptionEntry[];
  onRestart: () => void;
  topic: string;
  userEmail: string;
  userName: string;
}

const ScoreCircle = ({ score, label, colorClass }: { score: number, label: string, colorClass: string }) => (
  <div className="flex flex-col items-center gap-4">
    <div className="relative w-32 h-32 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90">
        <circle cx="64" cy="64" r="58" fill="transparent" stroke="currentColor" strokeWidth="8" className="text-slate-800" />
        <circle 
          cx="64" 
          cy="64" 
          r="58" 
          fill="transparent" 
          stroke="currentColor" 
          strokeWidth="8" 
          strokeDasharray={364}
          strokeDashoffset={364 - (364 * score) / 100}
          className={`${colorClass} transition-all duration-1000 ease-out`}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-3xl font-black">{score}</span>
    </div>
    <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</p>
  </div>
);

const FeedbackReport: React.FC<FeedbackReportProps> = ({ history, onRestart, topic, userEmail, userName }) => {
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const generateFeedback = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const transcriptText = history.map(h => `${h.role === 'user' ? 'Candidate' : 'Interviewer'}: ${h.text}`).join('\n');
        
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-pro-preview',
          contents: `Analyze this ${topic} technical interview. Be rigorous and objective.
          
          TASK:
          1. Evaluate Technical Proficiency (knowledge depth, dependency awareness).
          2. Evaluate Communication (clarity, precision).
          3. Calculate Overall Score.
          4. IDENTIFY MISSING IMPORTS/DEPENDENCIES: List specific libraries (e.g., 'boto3.session', 'java.util.concurrent', 'functools.lru_cache') that were relevant but missing.
          
          Transcript:
          ${transcriptText}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.NUMBER },
                technicalProficiency: { type: Type.NUMBER },
                communication: { type: Type.NUMBER },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingImports: { type: Type.ARRAY, items: { type: Type.STRING } },
                detailedEvaluation: { type: Type.STRING }
              },
              required: ["overallScore", "technicalProficiency", "communication", "strengths", "weaknesses", "missingImports", "detailedEvaluation"]
            }
          }
        });

        const feedbackData = JSON.parse(response.text?.trim() || '{}');
        setFeedback(feedbackData);

        // Format readable feedback for email
        const readableFeedback = `
INTERVIEW ASSESSMENT REPORT
---------------------------
Candidate Name: ${userName}
Topic: ${topic}
Overall Score: ${feedbackData.overallScore}/100

TECHNICAL SCORES:
- Market Readiness: ${feedbackData.overallScore}%
- Core Knowledge: ${feedbackData.technicalProficiency}%
- Precision & Clarity: ${feedbackData.communication}%

STRENGTHS:
${feedbackData.strengths.map((s: string) => `- ${s}`).join('\n')}

IMPROVEMENTS NEEDED:
${feedbackData.weaknesses.map((w: string) => `- ${w}`).join('\n')}

MISSING TECHNICAL CONCEPTS/IMPORTS:
${feedbackData.missingImports.map((i: string) => `import ${i}`).join('\n')}

ARCHITECT'S SUMMARY:
${feedbackData.detailedEvaluation}
        `.trim();

        // Send to backend
        try {
          await fetch('/api/results', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topic,
              feedback: readableFeedback,
              userEmail,
              userName
            }),
          });
        } catch (err) {
          console.error('Failed to save results to backend', err);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (history.length > 0) generateFeedback(); else setLoading(false);
  }, [history, topic]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center space-y-8 animate-in fade-in duration-500">
        <div className="relative">
          <div className="w-24 h-24 border-8 border-sky-500/10 border-t-sky-500 rounded-full animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 bg-sky-500/20 rounded-full animate-pulse" />
          </div>
        </div>
        <div className="text-center space-y-3">
          <h2 className="text-4xl font-black tracking-tighter uppercase">Compiling Evaluation</h2>
          <p className="text-slate-500 italic max-w-sm">"Success is where preparation and opportunity meet." Reviewing your technical performance...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl w-full p-6 space-y-10 animate-in zoom-in-95 duration-700 overflow-y-auto max-h-[92vh] scrollbar-hide">
      <header className="flex flex-col md:flex-row items-center justify-between gap-8 border-b border-white/5 pb-10">
        <div className="text-center md:text-left space-y-2">
          <h1 className="text-5xl font-black tracking-tighter leading-none uppercase">Technical Assessment</h1>
          <div className="flex items-center justify-center md:justify-start gap-4">
             <span className="px-3 py-1 bg-sky-500 text-white text-[10px] font-black rounded uppercase">{topic}</span>
             <span className="text-slate-500 text-xs font-bold uppercase tracking-widest italic opacity-60">Verified Output_</span>
          </div>
        </div>
        <button 
          onClick={onRestart}
          className="px-10 py-5 glass border-sky-500/30 text-sky-400 hover:bg-sky-500/10 rounded-2xl transition-all font-black text-xs tracking-widest uppercase active:scale-95"
        >
          Initiate New Assessment
        </button>
      </header>

      {/* Scores Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <ScoreCircle score={feedback?.overallScore || 0} label="Market Readiness" colorClass="text-emerald-500" />
        <ScoreCircle score={feedback?.technicalProficiency || 0} label="Core Knowledge" colorClass="text-sky-500" />
        <ScoreCircle score={feedback?.communication || 0} label="Precison & Clarity" colorClass="text-indigo-500" />
      </div>

      {/* Missing Dependencies */}
      {feedback?.missingImports && feedback.missingImports.length > 0 && (
        <div className="glass p-10 rounded-[3rem] space-y-6 border-l-8 border-l-red-500 bg-red-500/[0.02]">
          <div className="space-y-2">
             <h3 className="text-xl font-black text-red-500 uppercase tracking-tight flex items-center gap-3">
               <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
               Technical Omissions
             </h3>
             <p className="text-xs text-slate-500 italic">You failed to reference these critical modules/imports during your technical breakdown:</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {feedback.missingImports.map((imp, i) => (
              <span key={i} className="px-4 py-2 rounded-xl bg-slate-900 border border-red-500/20 font-mono text-xs font-bold text-red-300 shadow-lg">
                import {imp}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Detail Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="glass p-10 rounded-[3rem] space-y-6">
          <h3 className="text-lg font-black text-emerald-400 uppercase tracking-widest border-b border-white/5 pb-4">Demonstrated Strengths</h3>
          <ul className="space-y-4">
            {feedback?.strengths.map((s, i) => (
              <li key={i} className="text-slate-300 text-sm leading-relaxed flex items-start gap-3">
                <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_8px_emerald]" />
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div className="glass p-10 rounded-[3rem] space-y-6">
          <h3 className="text-lg font-black text-amber-400 uppercase tracking-widest border-b border-white/5 pb-4">Critical Improvements</h3>
          <ul className="space-y-4">
            {feedback?.weaknesses.map((w, i) => (
              <li key={i} className="text-slate-300 text-sm leading-relaxed flex items-start gap-3">
                <div className="mt-1.5 w-2 h-2 rounded-full bg-amber-500 shrink-0 shadow-[0_0_8px_orange]" />
                {w}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="glass p-12 rounded-[3.5rem] space-y-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-sky-500/5 blur-[100px] rounded-full" />
        <h3 className="text-2xl font-black text-white uppercase tracking-tighter">Architect's Summary</h3>
        <p className="text-slate-400 leading-[1.8] text-sm font-medium whitespace-pre-wrap italic opacity-90">
          "{feedback?.detailedEvaluation || "Data extraction failed."}"
        </p>
      </div>

      <footer className="text-center pt-10 pb-16 space-y-4">
        <p className="text-[10px] text-slate-600 font-black tracking-[0.5em] uppercase">End of Official Evaluation Report</p>
        <div className="w-16 h-1 bg-slate-800 mx-auto rounded-full" />
      </footer>
    </div>
  );
};

export default FeedbackReport;
