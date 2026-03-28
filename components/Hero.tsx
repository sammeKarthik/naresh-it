
import React, { useState } from 'react';
import { INTERVIEW_TRACKS, InterviewTrack } from '../constants';
import { QuestionType } from '../types';

interface HeroProps {
  onStart: (track: InterviewTrack, subTopics: string[], questionType: QuestionType) => void;
}

const QUESTION_TYPES: { id: QuestionType; label: string; description: string }[] = [
  { id: 'conceptional', label: 'Conceptional', description: 'Focus on core principles and theoretical foundations.' },
  { id: 'in depth', label: 'In Depth', description: 'Deep dive into internals, memory, and performance.' },
  { id: 'scenario', label: 'Scenario', description: 'Architectural challenges and real-world system design.' },
  { id: 'probleamsolving', label: 'Problem Solving', description: 'Algorithmic thinking and troubleshooting complex issues.' },
  { id: 'behiavioral', label: 'Behavioral', description: 'Leadership, conflict resolution, and soft skills.' }
];

const Hero: React.FC<HeroProps> = ({ onStart }) => {
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedQuestionType, setSelectedQuestionType] = useState<QuestionType>('in depth');

  const selectedTrack = INTERVIEW_TRACKS.find(t => t.id === selectedTrackId);

  const toggleTopic = (topic: string) => {
    setSelectedTopics(prev => 
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    );
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'cloud':
        return <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" /></svg>;
      case 'code':
        return <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>;
      case 'coffee':
        return <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 8v8a4 4 0 01-8 0V8m8 0V5a3 3 0 10-6 0v3m6 0h1m-7 0H7m12 0v1a2 2 0 01-2 2h-1" /></svg>;
      default:
        return null;
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-6 py-16 space-y-24 animate-in fade-in zoom-in-95 duration-1000 relative">
      {/* Cinematic Header */}
      <header className="text-center space-y-8 relative z-10">
        <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-[10px] font-black tracking-[0.3em] uppercase mb-4 animate-float">
          <span className="w-2 h-2 rounded-full bg-sky-500 shadow-[0_0_8px_#38bdf8] animate-pulse" />
          Neural Assessment Protocol active
        </div>
        <div className="space-y-4">
          <h1 className="text-7xl md:text-9xl font-black tracking-tighter leading-none uppercase">
            Forge Your <span className="gradient-text">Expertise</span>
          </h1>
          <p className="text-slate-500 text-lg md:text-2xl max-w-3xl mx-auto leading-relaxed font-medium">
            Immersive technical evaluations powered by Gemini Live v2.5. <br className="hidden md:block"/> 
            <span className="text-slate-400">Measure depth, precision, and architectural mastery.</span>
          </p>
        </div>
      </header>

      {/* Advanced Track Selection */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {INTERVIEW_TRACKS.map(track => (
          <button
            key={track.id}
            onClick={() => { setSelectedTrackId(track.id); setSelectedTopics([]); }}
            className={`group relative glass p-10 rounded-[3rem] text-left transition-all duration-700 border-2 overflow-hidden ${
              selectedTrackId === track.id 
                ? 'border-sky-500 bg-sky-500/10 scale-[1.05] shadow-[0_0_50px_rgba(56,189,248,0.2)]' 
                : 'border-white/5 hover:border-white/20 hover:-translate-y-2'
            }`}
          >
            <div className="scanline opacity-0 group-hover:opacity-20" />
            
            <div className={`w-16 h-16 rounded-[1.5rem] flex items-center justify-center mb-10 transition-all duration-500 ${
              selectedTrackId === track.id ? 'bg-sky-500 text-white shadow-2xl shadow-sky-500/40' : 'bg-slate-900 text-slate-500 group-hover:bg-slate-800'
            }`}>
              {getIcon(track.icon)}
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className={`text-3xl font-black uppercase tracking-tighter ${selectedTrackId === track.id ? 'text-white' : 'text-slate-300'}`}>
                  {track.name}
                </h3>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed font-semibold italic">
                {track.description}
              </p>
              <div className="pt-4 flex items-center gap-4">
                <span className={`text-[9px] font-black px-3 py-1 rounded-full border tracking-widest uppercase ${
                  track.difficulty === 'Expert' ? 'border-red-500/40 text-red-500 bg-red-500/5' : 'border-sky-500/40 text-sky-400 bg-sky-500/5'
                }`}>
                  {track.difficulty}
                </span>
                <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">18m Session</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Focus Area Configurator */}
      {selectedTrack && (
        <div className="space-y-12 animate-in slide-in-from-bottom-12 duration-700 border-t border-white/5 pt-20">
          <div className="text-center space-y-4">
            <h2 className="text-4xl font-black uppercase tracking-tighter">Define Focus Parameters</h2>
            <p className="text-slate-500 italic text-sm">"Expertise is the sum of choices made under pressure." Select areas of focus:</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {selectedTrack.topics.map((topic, index) => (
              <button
                key={index}
                onClick={() => toggleTopic(topic.title)}
                className={`p-8 rounded-[2.5rem] text-left border-2 transition-all duration-500 relative group overflow-hidden ${
                  selectedTopics.includes(topic.title)
                    ? 'border-sky-500/50 bg-sky-500/5 shadow-2xl shadow-sky-500/10'
                    : 'border-white/5 hover:border-white/10 bg-slate-950/40'
                }`}
              >
                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className={`text-lg font-black uppercase tracking-tight transition-colors ${selectedTopics.includes(topic.title) ? 'text-sky-400' : 'text-slate-200'}`}>
                      {topic.title}
                    </p>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                      selectedTopics.includes(topic.title) ? 'bg-sky-500 border-sky-500' : 'border-slate-800'
                    }`}>
                      {selectedTopics.includes(topic.title) && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path d="M5 13l4 4L19 7" /></svg>}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">
                    {topic.details}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="text-center space-y-4 pt-10">
            <h2 className="text-4xl font-black uppercase tracking-tighter">Select Question Strategy</h2>
            <p className="text-slate-500 italic text-sm">Choose the primary mode of evaluation:</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {QUESTION_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => setSelectedQuestionType(type.id)}
                className={`p-6 rounded-3xl text-center border-2 transition-all duration-300 flex flex-col items-center gap-3 ${
                  selectedQuestionType === type.id
                    ? 'border-sky-500 bg-sky-500/10 shadow-lg shadow-sky-500/20'
                    : 'border-white/5 hover:border-white/10 bg-slate-950/40'
                }`}
              >
                <span className={`text-xs font-black uppercase tracking-widest ${selectedQuestionType === type.id ? 'text-sky-400' : 'text-slate-400'}`}>
                  {type.label}
                </span>
                <p className="text-[10px] text-slate-500 leading-tight font-medium">
                  {type.description}
                </p>
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center gap-12 py-10">
            <button
              onClick={() => onStart(selectedTrack, selectedTopics.length > 0 ? selectedTopics : selectedTrack.topics.map(t => t.title), selectedQuestionType)}
              className="relative px-24 py-8 rounded-[2.5rem] bg-sky-500 hover:bg-sky-400 text-black font-black text-3xl uppercase tracking-[0.2em] shadow-[0_0_50px_rgba(56,189,248,0.3)] transition-all hover:scale-[1.02] active:scale-95 group overflow-hidden"
            >
              <span className="relative z-10">Initialize Matrix</span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
            </button>
            
            <div className="flex flex-wrap justify-center gap-10 opacity-60">
              {[
                { icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', text: '18m Rigor' },
                { icon: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z', text: 'Live Core' },
                { icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', text: 'Auto Export' }
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} /></svg>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]">{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Hero;
