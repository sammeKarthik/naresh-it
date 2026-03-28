
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage, Type, ThinkingLevel } from '@google/genai';
import { InterviewConfig, TranscriptionEntry } from '../types';
import { SYSTEM_INSTRUCTION, INTERVIEW_DURATION_MS } from '../constants';
import { decode, decodeAudioData, createPcmBlob } from '../services/audioUtils';

interface InterviewRoomProps {
  config: InterviewConfig;
  onFinish: (history: TranscriptionEntry[]) => void;
  onResetKey: () => void;
}

const InterviewRoom: React.FC<InterviewRoomProps> = ({ config, onFinish, onResetKey }) => {
  const [isPreflight, setIsPreflight] = useState(true);
  const [timeLeft, setTimeLeft] = useState(INTERVIEW_DURATION_MS);
  const [isInterviewerSpeaking, setIsInterviewerSpeaking] = useState(false);
  const [userAudioLevel, setUserAudioLevel] = useState(0);
  const [showInactivityPrompt, setShowInactivityPrompt] = useState(false);
  const [currentTranscription, setCurrentTranscription] = useState<{ user: string; interviewer: string }>({ user: '', interviewer: '' });
  const [history, setHistory] = useState<TranscriptionEntry[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [averageScore, setAverageScore] = useState<number>(0);
  const [signalStrength, setSignalStrength] = useState(100);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const MAX_RETRIES = 5;

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptionEndRef = useRef<HTMLDivElement>(null);
  const videoIntervalRef = useRef<number | null>(null);
  const sessionActiveRef = useRef<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const lastActivityTimeRef = useRef<number>(Date.now());
  const interviewStartTimeRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const wakeLockRef = useRef<any>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const userTranscriptionRef = useRef<string>('');
  const interviewerTranscriptionRef = useRef<string>('');
  const currentQuestionRef = useRef<string>('Introduction');

  useEffect(() => {
    const requestWakeLock = async () => {
      if ('wakeLock' in navigator) {
        try {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        } catch (err) {
          console.warn("Neural Lock (Wake Lock) failed:", err);
        }
      }
    };
    if (!isPreflight) requestWakeLock();
    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isPreflight]);

  useEffect(() => {
    transcriptionEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, currentTranscription]);

  // Precise Session Timer
  useEffect(() => {
    if (isPreflight || connectionError) return;
    
    if (interviewStartTimeRef.current === null) {
      interviewStartTimeRef.current = Date.now();
    }

    let rafId: number;
    const update = () => {
      const now = Date.now();
      const elapsed = now - (interviewStartTimeRef.current as number);
      const remaining = Math.max(0, INTERVIEW_DURATION_MS - elapsed);
      
      setTimeLeft(remaining);

      if (remaining === 0) {
        endInterview();
        return;
      }

      const inactivityMs = now - lastActivityTimeRef.current;
      if (inactivityMs > 15000 && !isInterviewerSpeaking && sessionActiveRef.current) {
        setShowInactivityPrompt(true);
      } else {
        setShowInactivityPrompt(false);
      }

      if (now % 3000 < 50) {
        setSignalStrength(prev => Math.min(100, Math.max(70, prev + (Math.random() * 10 - 5))));
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [isPreflight, connectionError, isInterviewerSpeaking]);

  const cleanup = useCallback((isReconnecting = false) => {
    sessionActiveRef.current = false;
    
    if (sessionRef.current) {
      sessionRef.current.then((s: any) => {
        try { s.close(); } catch(e) {}
      }).catch(() => {});
      sessionRef.current = null;
    }

    if (!isReconnecting) {
      if (scriptProcessorRef.current) {
        try { scriptProcessorRef.current.disconnect(); } catch(e) {}
        scriptProcessorRef.current = null;
      }
      if (audioContextRef.current) {
        try { audioContextRef.current.close(); } catch(e) {}
        audioContextRef.current = null;
      }
      if (outputAudioContextRef.current) {
        try { outputAudioContextRef.current.close(); } catch(e) {}
        outputAudioContextRef.current = null;
      }
      if (videoIntervalRef.current) {
        clearInterval(videoIntervalRef.current);
        videoIntervalRef.current = null;
      }
    }
    
    sourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
    sourcesRef.current.clear();
  }, []);

  const endInterview = useCallback(() => {
    cleanup();
    onFinish(history);
  }, [history, onFinish, cleanup]);

  const evaluateAnswer = async (question: string, answer: string) => {
    if (!answer || answer.trim().length < 10) return; 
    setIsScoring(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      // Using Flash for real-time speed, Pro is reserved for the final report
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `As a technical interviewer, score this candidate's response on a scale of 0-100.
        
        CONTEXT:
        Role: ${config.topic}
        Question Asked: "${question}"
        Candidate's Answer: "${answer}"
        
        CRITERIA:
        - Technical Accuracy (40%)
        - Depth of Knowledge (30%)
        - Communication Clarity (20%)
        - Problem Solving Approach (10%)`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.NUMBER, description: "Integer between 0 and 100" },
              reasoning: { type: Type.STRING }
            },
            required: ['score', 'reasoning']
          }
        }
      });
      const result = JSON.parse(response.text || '{}');
      if (typeof result.score === 'number') {
        const newScore = Math.min(100, Math.max(0, Math.round(result.score)));
        setLastScore(newScore);
        setAverageScore(prev => prev === 0 ? newScore : Math.round((prev * 0.7) + (newScore * 0.3)));
      }
    } catch (e) {
      console.warn("Real-time scoring latency/error:", e);
    } finally {
      setIsScoring(false);
    }
  };

  const setupLiveSession = useCallback(async (stream: MediaStream, isResume = false) => {
    if (!isResume) {
      setConnectionError(null);
      setIsConnecting(true);
    } else {
      setIsReconnecting(true);
    }

    try {
      cleanup(isResume); 
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const inputCtx = audioContextRef.current || new (window.AudioContext || (window as any).webkitAudioContext)({ 
        sampleRate: 16000,
        latencyHint: 'interactive'
      });
      const outputCtx = outputAudioContextRef.current || new (window.AudioContext || (window as any).webkitAudioContext)({ 
        sampleRate: 24000,
        latencyHint: 'interactive'
      });

      if (inputCtx.state === 'suspended') await inputCtx.resume();
      if (outputCtx.state === 'suspended') await outputCtx.resume();
      audioContextRef.current = inputCtx;
      outputAudioContextRef.current = outputCtx;

      const micSource = inputCtx.createMediaStreamSource(stream);
      const analyser = analyserRef.current || inputCtx.createAnalyser();
      analyser.fftSize = 64;
      analyserRef.current = analyser;
      micSource.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateLevel = () => {
        if (!analyserRef.current || (!sessionActiveRef.current && !isReconnecting)) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        const level = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setUserAudioLevel(level);
        if (level > 12) lastActivityTimeRef.current = Date.now();
        requestAnimationFrame(updateLevel);
      };

      const outputNode = outputCtx.createGain();
      outputNode.connect(outputCtx.destination);

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION + `\n\nTRACK: ${config.topic}\nSTRATEGY: ${config.questionType}\nMODULES: ${config.subTopics.join(', ')}\nRECONNECTION_EVENT: ${isResume ? 'YES - Pick up where you left off.' : 'NO'}`,
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          inputAudioTranscription: {},
          outputAudioTranscription: {}
        },
        callbacks: {
          onopen: () => {
            setIsConnecting(false);
            setIsReconnecting(false);
            setIsPreflight(false);
            setRetryCount(0);
            sessionActiveRef.current = true;
            lastActivityTimeRef.current = Date.now();
            updateLevel();

            if (!scriptProcessorRef.current) {
              const scriptProcessor = inputCtx.createScriptProcessor(2048, 1, 1);
              scriptProcessorRef.current = scriptProcessor;
              scriptProcessor.onaudioprocess = (e) => {
                if (!sessionActiveRef.current) return;
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createPcmBlob(inputData);
                sessionRef.current?.then((session: any) => {
                  if (sessionActiveRef.current) session.sendRealtimeInput({ media: pcmBlob });
                }).catch(() => {});
              };
              scriptProcessor.connect(inputCtx.destination);
            }
            micSource.connect(scriptProcessorRef.current);

            if (!videoIntervalRef.current) {
              videoIntervalRef.current = window.setInterval(() => {
                if (!sessionActiveRef.current || !videoRef.current || !canvasRef.current) return;
                const canvas = canvasRef.current;
                const video = videoRef.current;
                canvas.width = 320; canvas.height = 240;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(blob => {
                  if (blob && sessionActiveRef.current) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const base64 = (reader.result as string).split(',')[1];
                      sessionRef.current?.then((session: any) => {
                        if (sessionActiveRef.current) {
                          try {
                            session.sendRealtimeInput({ media: { data: base64, mimeType: 'image/jpeg' } });
                          } catch (e) {
                            console.warn("Failed to send video frame", e);
                          }
                        }
                      }).catch(() => {});
                    };
                    reader.readAsDataURL(blob);
                  }
                }, 'image/jpeg', 0.3); // Reduced quality slightly to save bandwidth
              }, 2000); // Reduced frequency to 2s to prevent 'Deadline expired'
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (!sessionActiveRef.current) return;
            
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              lastActivityTimeRef.current = Date.now();
              setIsInterviewerSpeaking(true);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
              const source = outputCtx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNode);
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsInterviewerSpeaking(false);
              };
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text || '';
              if (text.trim()) lastActivityTimeRef.current = Date.now();
              userTranscriptionRef.current += text;
              setCurrentTranscription(prev => ({ ...prev, user: userTranscriptionRef.current }));
            }

            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text || '';
              interviewerTranscriptionRef.current += text;
              setCurrentTranscription(prev => ({ ...prev, interviewer: interviewerTranscriptionRef.current }));
            }

            if (message.serverContent?.turnComplete) {
              const uText = userTranscriptionRef.current;
              const iText = interviewerTranscriptionRef.current;
              
              if (uText.trim()) evaluateAnswer(currentQuestionRef.current, uText);
              if (iText.trim()) currentQuestionRef.current = iText;

              setHistory(prev => [
                ...prev,
                ...(uText.trim() ? [{ role: 'user' as const, text: uText, timestamp: Date.now() }] : []),
                ...(iText.trim() ? [{ role: 'interviewer' as const, text: iText, timestamp: Date.now() }] : [])
              ]);

              userTranscriptionRef.current = ''; 
              interviewerTranscriptionRef.current = '';
              setCurrentTranscription({ user: '', interviewer: '' });
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsInterviewerSpeaking(false);
            }
          },
          onerror: (e: any) => {
            const msg = e?.message || e?.toString() || 'Connection unstable';
            if (msg.includes("Requested entity was not found")) {
              onResetKey();
              return;
            }
            console.error("Neural Error:", msg);
            
            // Specific handling for transient errors
            const isTransient = msg.includes("Internal error") || 
                               msg.includes("unavailable") || 
                               msg.includes("Deadline expired") ||
                               msg.includes("timeout");

            if (isTransient && retryCount < MAX_RETRIES) {
              setHistory(prev => [...prev, { role: 'interviewer', text: `[SYSTEM_ALERT]: Connection jitter detected. Restoring neural link (Attempt ${retryCount + 1}/${MAX_RETRIES})...`, timestamp: Date.now() }]);
              handleReconnect();
            } else if (retryCount >= MAX_RETRIES) {
              setConnectionError("Maximum reconnection attempts reached. Please check your network and try again.");
              cleanup();
            } else {
              setHistory(prev => [...prev, { role: 'interviewer', text: `[SYSTEM_ALERT]: ${msg}. Attempting to restore uplink...`, timestamp: Date.now() }]);
              handleReconnect();
            }
          },
          onclose: (e: CloseEvent) => {
            if (sessionActiveRef.current && timeLeft > 0) {
              handleReconnect();
            }
          }
        }
      });
      sessionRef.current = sessionPromise;
    } catch (error: any) {
      setConnectionError(`Neural Link Initialization Failure: ${error.message}`);
      setIsConnecting(false);
    }
  }, [config.topic, config.subTopics, cleanup, onResetKey, timeLeft]);

  const handleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    
    // Exponential backoff
    const delay = Math.min(10000, 1000 * Math.pow(2, retryCount));
    
    reconnectTimeoutRef.current = window.setTimeout(() => {
      if (timeLeft > 0 && mediaStreamRef.current) {
        setRetryCount(prev => prev + 1);
        setupLiveSession(mediaStreamRef.current, true);
      }
    }, delay);
  }, [setupLiveSession, timeLeft, retryCount]);

  useEffect(() => {
    const initStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            sampleRate: 16000
          }, 
          video: { width: 640, height: 480, frameRate: 15 } 
        });
        mediaStreamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (err) {
        setConnectionError("Hardware permission denied. Audio/Video required.");
      }
    };
    initStream();
    return () => cleanup();
  }, [cleanup]);

  const formatTime = (ms: number) => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-[#030305] flex flex-col md:flex-row p-6 gap-6 overflow-hidden">
      <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #38bdf8 1px, transparent 1px)', backgroundSize: '30px 30px' }} />

      <aside className="w-full md:w-80 flex flex-col gap-6 shrink-0 z-20">
        <div className="glass p-8 rounded-[3rem] border-t-4 border-amber-500 shadow-2xl relative">
          <div className="scanline" />
          <div className="text-center space-y-3 relative z-10">
            <p className="text-[9px] font-black text-amber-500 tracking-[0.5em] uppercase">Uplink Duration</p>
            <div className={`text-6xl font-black font-mono tracking-tighter transition-all ${timeLeft < 180000 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
              {formatTime(timeLeft)}
            </div>
            <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden mt-4">
              <div className="h-full bg-amber-500 transition-all duration-300" style={{ width: `${(timeLeft / INTERVIEW_DURATION_MS) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="glass p-6 rounded-[2.5rem] border-l-4 border-emerald-500/80 relative overflow-hidden">
           {isScoring && (
             <div className="absolute inset-0 bg-emerald-500/5 animate-pulse pointer-events-none" />
           )}
           <div className="flex items-center justify-between mb-3">
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                {isScoring ? 'Evaluating Response...' : 'Neural Score'}
              </span>
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className={`w-1.5 h-1.5 rounded-full ${isScoring ? 'bg-sky-500 animate-bounce' : isReconnecting ? 'bg-amber-500 animate-bounce' : 'bg-emerald-500/40 animate-pulse'}`} />
                ))}
              </div>
           </div>
           <div className="flex items-baseline gap-2">
              <span className={`text-6xl font-black font-mono tracking-tighter transition-all duration-500 ${isScoring ? 'text-emerald-400/40 scale-95' : 'text-emerald-400'}`}>
                {averageScore}
              </span>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">/ 100 Depth</span>
           </div>
           {lastScore !== null && !isScoring && (
             <div className="mt-2 text-[8px] font-black text-emerald-500/60 uppercase tracking-widest animate-in fade-in slide-in-from-top-1">
               Last Answer: {lastScore}%
             </div>
           )}
        </div>

        <div className="glass p-6 rounded-[2.5rem] flex-1 min-h-0 overflow-y-auto space-y-6 custom-scrollbar border border-white/5">
           <div className="space-y-4">
              <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] pb-2 border-b border-white/5">Interface Status</h3>
              <div className="space-y-4">
                 {[
                   { label: 'Uplink', value: isReconnecting ? 'Resyncing...' : signalStrength > 90 ? 'Nominal' : 'Stable', color: isReconnecting ? 'amber' : 'sky' },
                   { label: 'Session', value: 'Active', color: 'indigo' },
                   { label: 'Hardware', value: 'Streaming', color: 'emerald' }
                 ].map((stat, i) => (
                   <div key={i} className="space-y-2">
                      <div className="flex justify-between text-[10px] font-black uppercase tracking-tight">
                        <span className="text-slate-500">{stat.label}</span>
                        <span className={`text-${stat.color}-400`}>{stat.value}</span>
                      </div>
                      <div className="h-1 w-full bg-white/5 rounded-full">
                        <div className={`h-full bg-${stat.color}-500/60 rounded-full transition-all duration-500`} style={{ width: isReconnecting ? '50%' : '100%' }} />
                      </div>
                   </div>
                 ))}
              </div>
           </div>

           <div className="pt-4 space-y-4">
              <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em]">Track Parameters</h3>
              <div className="flex flex-wrap gap-2">
                {config.subTopics.slice(0, 4).map((t, i) => (
                  <span key={i} className="px-2 py-1 rounded-lg bg-white/5 border border-white/5 text-[9px] text-slate-400 font-bold uppercase tracking-widest">{t}</span>
                ))}
              </div>
           </div>
        </div>

        <div className="flex flex-col gap-3 mt-auto">
          {confirmFinish ? (
            <div className="flex gap-2 animate-in slide-in-from-bottom-2 duration-300">
              <button 
                onClick={() => endInterview()}
                className="flex-1 p-4 bg-sky-500 text-black rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-sky-400 transition-all"
              >
                Confirm Finish
              </button>
              <button 
                onClick={() => setConfirmFinish(false)}
                className="p-4 glass border-white/10 text-white rounded-2xl font-black uppercase text-[10px] hover:bg-white/5 transition-all"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button 
              onClick={() => { setConfirmFinish(true); }}
              className="p-5 glass border-sky-500/20 text-sky-500 hover:bg-sky-500/10 rounded-2xl transition-all font-black uppercase text-[9px] tracking-[0.4em]"
            >
              Finish Early
            </button>
          )}
        </div>
      </aside>

      <main className="flex-1 relative flex flex-col gap-6 min-h-0">
        {(isPreflight || (connectionError && !isReconnecting)) && !isConnecting ? (
          <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center p-8 animate-in fade-in zoom-in duration-500">
            <div className="max-w-2xl w-full glass-strong p-12 rounded-[4rem] text-center space-y-10 border border-white/10 shadow-2xl gradient-border bg-slate-950">
              <div className="relative w-20 h-20 mx-auto">
                 <div className="absolute inset-0 bg-sky-500/20 blur-2xl rounded-full animate-pulse" />
                 <div className="relative w-full h-full bg-slate-900 border border-sky-500/30 rounded-[1.5rem] flex items-center justify-center">
                    <svg className="w-10 h-10 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a2 2 0 00-1.96 1.414l-.477 2.387a2 2 0 00.547 1.022l1.428 1.428a2 2 0 001.022.547l2.387.477a2 2 0 001.96-1.414l.477-2.387a2 2 0 00-.547-1.022l-1.428-1.428z" />
                    </svg>
                 </div>
              </div>
              <div className="space-y-4">
                <h2 className="text-4xl font-black uppercase tracking-tighter">Evaluation Handshake</h2>
                <p className="text-slate-500 text-sm max-w-sm mx-auto">Calibrating hardware for 18-minute immersive assessment. Please ensure a stable network.</p>
              </div>

              {connectionError && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-mono leading-relaxed">
                  [SYSTEM_ERROR]: {connectionError}
                </div>
              )}

              <button 
                onClick={() => setupLiveSession(mediaStreamRef.current!)} 
                className="w-full py-7 rounded-[2.5rem] bg-sky-500 hover:bg-sky-400 text-black font-black text-2xl uppercase tracking-[0.2em] transition-all shadow-2xl shadow-sky-500/30"
              >
                Establish Link
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 glass rounded-[4rem] overflow-hidden relative border border-white/5 bg-[#020204] group shadow-inner">
              <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover opacity-60 grayscale-[0.1] brightness-[1.1] scale-x-[-1] transition-opacity duration-1000" />
              <canvas ref={canvasRef} className="hidden" />
              
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />

              {(isConnecting || isReconnecting) && (
                <div className="absolute inset-0 bg-black/90 backdrop-blur-2xl flex flex-col items-center justify-center space-y-10 z-[60]">
                  <div className="relative">
                    <div className="w-20 h-20 border-2 border-sky-500/10 border-t-sky-500 rounded-full animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                       <div className="w-12 h-12 bg-sky-500/5 rounded-full animate-pulse border border-sky-500/20" />
                    </div>
                  </div>
                  <div className="text-center space-y-3">
                    <p className="text-sky-500 font-black uppercase tracking-[0.8em] text-[9px] animate-pulse">Syncing Neural Core_</p>
                    <p className="text-slate-600 text-[9px] font-mono uppercase tracking-widest">Protocol Version 2.5.1</p>
                  </div>
                </div>
              )}

              {showInactivityPrompt && !isInterviewerSpeaking && !isConnecting && !isReconnecting && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-500">
                  <div className="glass px-16 py-10 rounded-[4rem] border-amber-500/40 bg-slate-950/90 shadow-[0_0_100px_rgba(245,158,11,0.2)] text-center space-y-6 animate-float">
                    <div className="relative w-20 h-20 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto border-2 border-amber-500/30">
                        <svg className="w-10 h-10 text-amber-500 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-4xl font-black text-amber-500 uppercase tracking-tighter">VOICE_INPUT_IDLE</h3>
                      <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.4em]">Candidate response mandatory</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="absolute top-10 left-10 glass px-6 py-4 rounded-[2.5rem] border-white/10 flex items-center gap-4 bg-slate-950/80">
                 <div className={`w-3 h-3 rounded-full ${sessionActiveRef.current ? 'bg-red-500 animate-pulse shadow-[0_0_15px_red]' : 'bg-slate-800'}`} />
                 <span className="text-[10px] font-black text-white uppercase tracking-widest">Neural Live</span>
              </div>

              {/* Real-time Spectrum Visualizer */}
              <div className="absolute bottom-10 left-10 right-10 flex items-end gap-1 h-16 pointer-events-none overflow-hidden">
                {[...Array(50)].map((_, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-gradient-to-t from-sky-600/20 to-sky-400/80 rounded-t-full transition-all duration-[80ms]" 
                    style={{ 
                      height: `${Math.max(4, (userAudioLevel * (0.6 + Math.random() * 2)))}%`,
                      opacity: userAudioLevel > 5 ? 1 : 0.1
                    }} 
                  />
                ))}
              </div>
            </div>

            <div className="h-64 glass rounded-[4rem] p-12 overflow-hidden flex flex-col border border-white/5 bg-slate-950/40 relative">
               <div className="scanline" />
               <div className="flex-1 overflow-y-auto space-y-8 font-mono text-[11px] leading-relaxed custom-scrollbar pr-6">
                  {history.length === 0 && !isConnecting && !isReconnecting && !currentTranscription.interviewer && (
                    <div className="flex items-center justify-center h-full text-slate-700 uppercase tracking-[0.5em] font-black text-[10px]">
                      Awaiting Neural Transmission_
                    </div>
                  )}
                  {history.map((entry, idx) => (
                    <div key={idx} className={`flex gap-8 animate-in slide-in-from-left-4 duration-500 ${entry.role === 'user' ? 'text-sky-300' : 'text-slate-400'}`}>
                      <span className={`font-black text-[9px] uppercase w-28 shrink-0 mt-1 px-3 py-1 rounded-full border inline-block text-center ${entry.role === 'user' ? 'border-sky-500/30 text-sky-400 bg-sky-500/5' : 'border-slate-800 bg-slate-900/50'}`}>
                        {entry.role === 'user' ? 'Candidate' : 'Evaluator'}
                      </span>
                      <p className="flex-1 tracking-tight leading-[1.8]">{entry.text}</p>
                    </div>
                  ))}
                  {(currentTranscription.user || currentTranscription.interviewer) && (
                    <div className="flex gap-8 opacity-40">
                      <span className="font-black text-[9px] uppercase w-28 shrink-0 mt-1 px-3 py-1 rounded-full border border-white/5 text-center bg-white/5 tracking-widest">LINK_ACTIVE</span>
                      <p className="flex-1 tracking-tight leading-[1.8]">
                        {currentTranscription.user && <span className="text-sky-200">{currentTranscription.user}</span>}
                        {currentTranscription.interviewer && <span className="text-slate-500 italic">{currentTranscription.interviewer}</span>}
                        <span className="inline-block w-2 h-4 bg-sky-500 animate-pulse ml-2 align-middle" />
                      </p>
                    </div>
                  )}
                  <div ref={transcriptionEndRef} />
               </div>
            </div>
          </>
        )}
      </main>

      <style>{`
        @keyframes loading-bar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-loading-bar {
          animation: loading-bar 1.5s infinite linear;
        }
      `}</style>
    </div>
  );
};

export default InterviewRoom;
