
import React, { useState, useEffect } from 'react';
import { InterviewStatus, InterviewConfig, TranscriptionEntry } from './types';
import { INTERVIEW_TRACKS, InterviewTrack } from './constants';
import Hero from './components/Hero';
import InterviewRoom from './components/InterviewRoom';
import FeedbackReport from './components/FeedbackReport';
import Auth from './components/Auth';
import { auth } from './firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';

const App: React.FC = () => {
  const [status, setStatus] = useState<InterviewStatus>(InterviewStatus.IDLE);
  const [hasKey, setHasKey] = useState<boolean>(false);
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [config, setConfig] = useState<InterviewConfig>({
    topic: 'Technical Interview',
    durationMinutes: 18,
    subTopics: [],
    questionType: 'conceptional'
  });
  const [transcriptionHistory, setTranscriptionHistory] = useState<TranscriptionEntry[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({ 
          email: firebaseUser.email || '', 
          name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Candidate')
        });
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });

    const checkKey = async () => {
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        const selected = await aistudio.hasSelectedApiKey();
        setHasKey(selected);
      } else {
        setHasKey(true);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      await aistudio.openSelectKey();
      setHasKey(true);
    }
  };

  const resetKey = () => {
    setHasKey(false);
    handleSelectKey();
  };

  const startInterview = (track: InterviewTrack, selectedSubTopics: string[], questionType: any) => {
    setConfig({
      topic: track.name,
      durationMinutes: 18,
      subTopics: selectedSubTopics,
      questionType: questionType
    });
    setStatus(InterviewStatus.PREPARING);
  };

  const handleFinish = (history: TranscriptionEntry[]) => {
    setTranscriptionHistory(history);
    setStatus(InterviewStatus.FINISHED);
  };

  const handleRestart = () => {
    setStatus(InterviewStatus.IDLE);
    setTranscriptionHistory([]);
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="w-12 h-12 border-4 border-sky-500/20 border-t-sky-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Auth onLogin={(u) => setUser(u)} />;
  }

  if (!hasKey) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-950 text-center">
        <div className="max-w-md glass p-8 rounded-[2rem] space-y-6">
          <div className="w-16 h-16 bg-sky-500/10 rounded-2xl flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold">API Key Required</h1>
          <p className="text-slate-400">
            This immersive interview uses high-performance native audio models. Please select an API key from a paid GCP project to continue.
          </p>
          <div className="space-y-4">
            <button
              onClick={handleSelectKey}
              className="w-full py-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold transition-all"
            >
              Select API Key
            </button>
            <a 
              href="https://ai.google.dev/gemini-api/docs/billing" 
              target="_blank" 
              rel="noopener noreferrer"
              className="block text-xs text-sky-400 hover:underline"
            >
              Learn about billing and project setup
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-950">
      <div className="fixed top-6 right-6 z-50">
        <button
          onClick={handleLogout}
          className="px-4 py-2 rounded-lg bg-slate-900/50 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-sm font-medium"
        >
          Sign Out ({user.email})
        </button>
      </div>
      {status === InterviewStatus.IDLE && (
        <Hero onStart={startInterview} />
      )}

      {(status === InterviewStatus.PREPARING || status === InterviewStatus.ACTIVE) && (
        <InterviewRoom 
          config={config} 
          onFinish={handleFinish} 
          onResetKey={resetKey}
        />
      )}

      {status === InterviewStatus.FINISHED && (
        <FeedbackReport 
          history={transcriptionHistory} 
          onRestart={handleRestart} 
          topic={config.topic}
          userEmail={user.email}
          userName={user.name}
        />
      )}
    </div>
  );
};

export default App;
