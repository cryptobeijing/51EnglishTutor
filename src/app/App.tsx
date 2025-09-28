"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";


// UI components
import Transcript from "./components/Transcript";
import BottomToolbar from "./components/BottomToolbar";
import ListeningExperience from "./components/ListeningExperience";

// Types
import { SessionStatus } from "@/app/types";
import type { RealtimeAgent } from '@openai/agents/realtime';

// Context providers & hooks
import { useTranscript } from "@/app/contexts/TranscriptContext";
import { useEvent } from "@/app/contexts/EventContext";
import { useRealtimeSession } from "./hooks/useRealtimeSession";
import { createModerationGuardrail } from "@/app/agentConfigs/guardrails";

// Agent configs
import {
  allAgentSets,
  defaultAgentSetKey,
  defaultScenarioGroupKey,
  scenarioGroups,
} from "@/app/agentConfigs";

import useAudioDownload from "./hooks/useAudioDownload";
import { useHandleSessionHistory } from "./hooks/useHandleSessionHistory";

const ORAL_CONVERSATION_GROUP_KEY = "oralConversation";
const ORAL_EVALUATION_DELAY_MS = 30_000;

function App() {
  const searchParams = useSearchParams()!;

  // ---------------------------------------------------------------------
  // Codec selector – lets you toggle between wide-band Opus (48 kHz)
  // and narrow-band PCMU/PCMA (8 kHz) to hear what the agent sounds like on
  // a traditional phone line and to validate ASR / VAD behaviour under that
  // constraint.
  //
  // We read the `?codec=` query-param and rely on the `changePeerConnection`
  // hook (configured in `useRealtimeSession`) to set the preferred codec
  // before the offer/answer negotiation.
  // ---------------------------------------------------------------------
  const urlCodec = searchParams.get("codec") || "opus";

  // Agents SDK doesn't currently support codec selection so it is now forced 
  // via global codecPatch at module load 

  const {
    transcriptItems,
    addTranscriptMessage,
    addTranscriptBreadcrumb,
  } = useTranscript();
  const { logClientEvent, logServerEvent } = useEvent();

  const [selectedAgentName, setSelectedAgentName] = useState<string>("");
  const [activeGroupKey, setActiveGroupKey] = useState<string>(
    defaultScenarioGroupKey,
  );
  const [selectedAgentConfigSet, setSelectedAgentConfigSet] = useState<
    RealtimeAgent[] | null
  >(null);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  // Ref to identify whether the latest agent switch came from an automatic handoff
  const handoffTriggeredRef = useRef(false);
  const orientationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sdkAudioElement = React.useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    const el = document.createElement('audio');
    el.autoplay = true;
    el.style.display = 'none';
    document.body.appendChild(el);
    return el;
  }, []);

  // Attach SDK audio element once it exists (after first render in browser)
  useEffect(() => {
    if (sdkAudioElement && !audioElementRef.current) {
      audioElementRef.current = sdkAudioElement;
    }
  }, [sdkAudioElement]);

  const {
    connect,
    disconnect,
    sendUserText,
    sendEvent,
    interrupt,
    mute,
  } = useRealtimeSession({
    onConnectionChange: (s) => setSessionStatus(s as SessionStatus),
    onAgentHandoff: (agentName: string) => {
      handoffTriggeredRef.current = true;
      setSelectedAgentName(agentName);
    },
  });

  const [sessionStatus, setSessionStatus] =
    useState<SessionStatus>("DISCONNECTED");

  const [userText, setUserText] = useState<string>("");
  const [isPTTActive, setIsPTTActive] = useState<boolean>(false);
  const [isPTTUserSpeaking, setIsPTTUserSpeaking] = useState<boolean>(false);
  const [isAudioPlaybackEnabled, setIsAudioPlaybackEnabled] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return true;
      const stored = localStorage.getItem('audioPlaybackEnabled');
      return stored ? stored === 'true' : true;
    },
  );
  const [showListeningQuestions, setShowListeningQuestions] = useState(false);
  const [listeningBriefingAssistantId, setListeningBriefingAssistantId] =
    useState<string | null>(null);
  const [listeningSessionStart, setListeningSessionStart] = useState<number>(0);
  const quizFeedbackRecordRef = useRef<Record<string, number>>({});
  const oralEvaluationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const oralEvaluationRequestedRef = useRef(false);

  const clearOrientationTimer = useCallback(() => {
    if (orientationTimerRef.current) {
      clearTimeout(orientationTimerRef.current);
      orientationTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearOrientationTimer, [clearOrientationTimer]);

  const clearOralEvaluationTimer = useCallback(() => {
    if (oralEvaluationTimerRef.current) {
      clearTimeout(oralEvaluationTimerRef.current);
      oralEvaluationTimerRef.current = null;
    }
  }, []);

  // Initialize the recording hook.
  const { startRecording, stopRecording, downloadRecording } =
    useAudioDownload();

  const sendClientEvent = useCallback(
    (eventObj: any, eventNameSuffix = "") => {
      try {
        sendEvent(eventObj);
        logClientEvent(eventObj, eventNameSuffix);
      } catch (err) {
        console.error('Failed to send via SDK', err);
      }
    },
    [logClientEvent, sendEvent],
  );

  useHandleSessionHistory();

  const agentSetKey = searchParams.get("agentConfig") || defaultAgentSetKey;
  const isListeningGroup = activeGroupKey === 'listeningComprehension';
  const currentGroup = scenarioGroups[activeGroupKey];
  const scenarioOptions = currentGroup
    ? Object.values(currentGroup.scenarios)
    : [];
  const activeScenarioMeta = scenarioOptions.find(
    (meta) => meta.agentConfigKey === agentSetKey,
  );

  useEffect(() => {
    let finalAgentConfig = searchParams.get("agentConfig");
    if (!finalAgentConfig || !allAgentSets[finalAgentConfig]) {
      finalAgentConfig = defaultAgentSetKey;
      const url = new URL(window.location.toString());
      url.searchParams.set("agentConfig", finalAgentConfig);
      window.location.replace(url.toString());
      return;
    }

    const agents = allAgentSets[finalAgentConfig];
    const agentKeyToUse = agents[0]?.name || "";

    setSelectedAgentName(agentKeyToUse);
    setSelectedAgentConfigSet(agents);
    const [maybeGroupKey] = finalAgentConfig.split(":");
    if (maybeGroupKey && scenarioGroups[maybeGroupKey]) {
      setActiveGroupKey(maybeGroupKey);
      if (maybeGroupKey === 'listeningComprehension') {
        setListeningSessionStart(Date.now());
        setListeningBriefingAssistantId(null);
        setShowListeningQuestions(false);
      } else {
        setListeningSessionStart(0);
        setListeningBriefingAssistantId(null);
        setShowListeningQuestions(false);
      }
    } else {
      setActiveGroupKey(defaultScenarioGroupKey);
      setListeningSessionStart(0);
      setListeningBriefingAssistantId(null);
      setShowListeningQuestions(false);
    }
  }, [searchParams]);

  useEffect(() => {
    oralEvaluationRequestedRef.current = false;
    clearOralEvaluationTimer();
  }, [agentSetKey, activeGroupKey, clearOralEvaluationTimer]);

  useEffect(() => {
    if (selectedAgentName && sessionStatus === "DISCONNECTED") {
      connectToRealtime();
    }
  }, [selectedAgentName]);

  useEffect(() => {
    if (
      sessionStatus === "CONNECTED" &&
      selectedAgentConfigSet &&
      selectedAgentName
    ) {
      const currentAgent = selectedAgentConfigSet.find(
        (a) => a.name === selectedAgentName
      );
      addTranscriptBreadcrumb(`Agent: ${selectedAgentName}`, currentAgent);
      updateSession(!handoffTriggeredRef.current);
      // Reset flag after handling so subsequent effects behave normally
      handoffTriggeredRef.current = false;
    }
  }, [selectedAgentConfigSet, selectedAgentName, sessionStatus]);

  useEffect(() => {
    if (sessionStatus === "CONNECTED") {
      updateSession();
    }
  }, [isPTTActive]);

  const triggerOralEvaluation = useCallback(() => {
    if (oralEvaluationRequestedRef.current) return;
    oralEvaluationRequestedRef.current = true;
    clearOralEvaluationTimer();

    const evaluationPrompt =
      "The 30-second speaking practice session has ended. Provide a brief English-only evaluation with a score out of 10 and one improvement tip. Keep it short.";

    const id = uuidv4().slice(0, 32);
    try {
      sendClientEvent(
        {
          type: 'conversation.item.create',
          item: {
            id,
            type: 'message',
            role: 'system',
            content: [{ type: 'input_text', text: evaluationPrompt }],
          },
        },
        'oral evaluation system prompt',
      );
      sendClientEvent({ type: 'response.create' }, 'trigger oral evaluation response');
    } catch (err) {
      console.error('Failed to dispatch oral evaluation prompt', err);
    }
  }, [clearOralEvaluationTimer, sendClientEvent]);

  useEffect(() => {
    if (sessionStatus !== "CONNECTED") {
      clearOralEvaluationTimer();
      if (sessionStatus === "DISCONNECTED") {
        oralEvaluationRequestedRef.current = false;
      }
      return;
    }

    if (activeGroupKey !== ORAL_CONVERSATION_GROUP_KEY) {
      clearOralEvaluationTimer();
      return;
    }

    if (oralEvaluationRequestedRef.current) return;

    clearOralEvaluationTimer();
    oralEvaluationTimerRef.current = setTimeout(() => {
      triggerOralEvaluation();
    }, ORAL_EVALUATION_DELAY_MS);

    return () => {
      clearOralEvaluationTimer();
    };
  }, [
    sessionStatus,
    activeGroupKey,
    triggerOralEvaluation,
    clearOralEvaluationTimer,
  ]);

  const fetchEphemeralKey = async (): Promise<string | null> => {
    logClientEvent({ url: "/session" }, "fetch_session_token_request");

    try {
      const tokenResponse = await fetch("/api/session");
      const data = await tokenResponse.json();
      logServerEvent(data, "fetch_session_token_response");

      if (!tokenResponse.ok) {
        logClientEvent(data, "error.fetch_session_token_failed");
        console.error(
          "Failed to fetch ephemeral key from server",
          data?.error ?? tokenResponse.statusText,
        );
        setSessionStatus("DISCONNECTED");
        return null;
      }

      if (!data.client_secret?.value) {
        logClientEvent(data, "error.no_ephemeral_key");
        console.error("No ephemeral key provided by the server");
        setSessionStatus("DISCONNECTED");
        return null;
      }

      return data.client_secret.value;
    } catch (err) {
      console.error("Unexpected error fetching ephemeral key", err);
      setSessionStatus("DISCONNECTED");
      return null;
    }
  };

  const connectToRealtime = async () => {
    const agentSetKey = searchParams.get("agentConfig") || defaultAgentSetKey;
    const scenarioAgents = allAgentSets[agentSetKey];
    if (!scenarioAgents) {
      console.warn(`No agents configured for scenario: ${agentSetKey}`);
      return;
    }

    if (sessionStatus !== "DISCONNECTED") return;
    if (isListeningGroup) {
      setShowListeningQuestions(false);
      setListeningBriefingAssistantId(null);
      setListeningSessionStart(Date.now());
      if (orientationTimerRef.current) {
        clearTimeout(orientationTimerRef.current);
        orientationTimerRef.current = null;
      }
    } else {
      setListeningSessionStart(0);
      if (orientationTimerRef.current) {
        clearTimeout(orientationTimerRef.current);
        orientationTimerRef.current = null;
      }
    }
    setSessionStatus("CONNECTING");

    try {
      const EPHEMERAL_KEY = await fetchEphemeralKey();
      if (!EPHEMERAL_KEY) return;

      // Ensure the selectedAgentName is first so that it becomes the root
      const reorderedAgents = [...scenarioAgents];
      const idx = reorderedAgents.findIndex((a) => a.name === selectedAgentName);
      if (idx > 0) {
        const [agent] = reorderedAgents.splice(idx, 1);
        reorderedAgents.unshift(agent);
      }

      const guardrail = createModerationGuardrail('Campus English Program');

      await connect({
        getEphemeralKey: async () => EPHEMERAL_KEY,
        initialAgents: reorderedAgents,
        audioElement: sdkAudioElement,
        outputGuardrails: [guardrail],
        extraContext: {
          addTranscriptBreadcrumb,
        },
      });
    } catch (err) {
      console.error("Error connecting via SDK:", err);
      setSessionStatus("DISCONNECTED");
    }
  };

  const disconnectFromRealtime = () => {
    disconnect();
    setSessionStatus("DISCONNECTED");
    setIsPTTUserSpeaking(false);
    setShowListeningQuestions(false);
    setListeningBriefingAssistantId(null);
    if (orientationTimerRef.current) {
      clearTimeout(orientationTimerRef.current);
      orientationTimerRef.current = null;
    }
  };

  const sendSimulatedUserMessage = (text: string) => {
    const id = uuidv4().slice(0, 32);
    addTranscriptMessage(id, "user", text, true);

    sendClientEvent({
      type: 'conversation.item.create',
      item: {
        id,
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text }],
      },
    });
    sendClientEvent({ type: 'response.create' }, '(simulated user text message)');
  };

  const updateSession = (shouldTriggerResponse: boolean = false) => {
    // Reflect Push-to-Talk UI state by (de)activating server VAD on the
    // backend. The Realtime SDK supports live session updates via the
    // `session.update` event.
    const turnDetection = isPTTActive
      ? null
      : {
          type: 'server_vad',
          threshold: 0.9,
          prefix_padding_ms: 300,
          silence_duration_ms: 500,
          create_response: true,
        };

    sendEvent({
      type: 'session.update',
      session: {
        turn_detection: turnDetection,
      },
    });

    // Send an initial 'hi' message to trigger the agent to greet the user
    if (shouldTriggerResponse) {
      sendSimulatedUserMessage('hi');
    }
    return;
  }

  const handleSendTextMessage = () => {
    if (!userText.trim()) return;
    interrupt();

    try {
      sendUserText(userText.trim());
    } catch (err) {
      console.error('Failed to send via SDK', err);
    }

    setUserText("");
  };

  const handleTalkButtonDown = () => {
    if (sessionStatus !== 'CONNECTED') return;
    interrupt();

    setIsPTTUserSpeaking(true);
    sendClientEvent({ type: 'input_audio_buffer.clear' }, 'clear PTT buffer');

    // No placeholder; we'll rely on server transcript once ready.
  };

  const handleTalkButtonUp = () => {
    if (sessionStatus !== 'CONNECTED' || !isPTTUserSpeaking)
      return;

    setIsPTTUserSpeaking(false);
    sendClientEvent({ type: 'input_audio_buffer.commit' }, 'commit PTT');
    sendClientEvent({ type: 'response.create' }, 'trigger response PTT');
  };

  const handleQuizFeedback = useCallback(
    ({
      choiceIndex,
      isCorrect,
      correctChoiceIndex,
      choices,
    }: {
      choiceIndex: number;
      isCorrect: boolean;
      correctChoiceIndex: number;
      choices: string[];
    }) => {
      if (choiceIndex < 0 || choiceIndex >= choices.length) return;
      const questionKey = `${agentSetKey}:${listeningBriefingAssistantId}`;
      const previousChoice = quizFeedbackRecordRef.current[questionKey];
      if (previousChoice === choiceIndex) {
        return;
      }

      const selectedLetter = String.fromCharCode(65 + choiceIndex);
      const selectedChoice = choices[choiceIndex] ?? "";

      quizFeedbackRecordRef.current = {
        ...quizFeedbackRecordRef.current,
        [questionKey]: choiceIndex,
      };

      if (sessionStatus !== "CONNECTED") return;

      let message: string;
      if (isCorrect) {
        message = `The student selected option ${selectedLetter}) ${selectedChoice}. Please respond to the student in English only, congratulating them on choosing the correct answer and offer a brief reinforcement.`;
      } else if (correctChoiceIndex >= 0 && correctChoiceIndex < choices.length) {
        const correctLetter = String.fromCharCode(65 + correctChoiceIndex);
        const correctChoice = choices[correctChoiceIndex];
        message = `The student selected option ${selectedLetter}) ${selectedChoice}, but the correct answer is option ${correctLetter}) ${correctChoice}. Please respond to the student in English only, gently telling them the correct choice and encouraging them.`;
      } else {
        message = `The student selected option ${selectedLetter}) ${selectedChoice}, but the correct answer could not be determined programmatically. Please respond in English only, letting them know you're unable to verify and suggesting you review together.`;
      }

      try {
        sendUserText(message);
      } catch (err) {
        console.error('Failed to send quiz feedback via agent', err);
      }
    },
    [agentSetKey, listeningBriefingAssistantId, sendUserText, sessionStatus],
  );

  const onToggleConnection = () => {
    if (sessionStatus === "CONNECTED" || sessionStatus === "CONNECTING") {
      disconnectFromRealtime();
      setSessionStatus("DISCONNECTED");
    } else {
      connectToRealtime();
    }
  };

  const handleScenarioChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newAgentConfig = e.target.value;
    const url = new URL(window.location.toString());
    url.searchParams.set("agentConfig", newAgentConfig);
    window.location.replace(url.toString());
  };

  const getDefaultScenarioForGroup = (groupKey: string) => {
    const group = scenarioGroups[groupKey];
    if (!group) return defaultAgentSetKey;
    const firstScenario = Object.values(group.scenarios)[0];
    return firstScenario?.agentConfigKey || defaultAgentSetKey;
  };

  const handleTabChange = (groupKey: string) => {
    if (groupKey === activeGroupKey) return;
    const targetScenario = getDefaultScenarioForGroup(groupKey);
    const url = new URL(window.location.toString());
    url.searchParams.set("agentConfig", targetScenario);
    window.location.replace(url.toString());
  };

  useEffect(() => {
    if (!isListeningGroup) {
      clearOrientationTimer();
      setShowListeningQuestions(false);
      if (listeningBriefingAssistantId !== null) {
        setListeningBriefingAssistantId(null);
      }
      return;
    }

    if (activeScenarioMeta?.forceShowQuestions) {
      clearOrientationTimer();
      setShowListeningQuestions(true);
      return;
    }

    if (showListeningQuestions) {
      clearOrientationTimer();
      return;
    }

    if (sessionStatus !== "CONNECTED") {
      clearOrientationTimer();
      setShowListeningQuestions(false);
      return;
    }

    const relevantAssistantMessages = transcriptItems.filter((item) => {
      if (item.type !== "MESSAGE" || item.role !== "assistant") return false;
      if (item.isHidden) return false;
      const createdAt = item.createdAtMs ?? 0;
      return !listeningSessionStart || createdAt >= listeningSessionStart;
    });

    const latestCompletedAssistant = [...relevantAssistantMessages]
      .reverse()
      .find((item) => item.status === "DONE");

    if (!latestCompletedAssistant) {
      clearOrientationTimer();
      setShowListeningQuestions(false);
      if (listeningBriefingAssistantId !== null) {
        setListeningBriefingAssistantId(null);
      }
      return;
    }

    const delayMs = activeScenarioMeta?.quizDelayMs ?? 0;

    if (listeningBriefingAssistantId !== latestCompletedAssistant.itemId) {
      setListeningBriefingAssistantId(latestCompletedAssistant.itemId);
      clearOrientationTimer();
      if (delayMs > 0) {
        setShowListeningQuestions(false);
        orientationTimerRef.current = setTimeout(() => {
          setShowListeningQuestions(true);
          orientationTimerRef.current = null;
        }, delayMs);
      } else {
        setShowListeningQuestions(true);
      }
      return;
    }

    if (delayMs === 0) {
      setShowListeningQuestions(true);
    }
  }, [
    isListeningGroup,
    sessionStatus,
    transcriptItems,
    listeningSessionStart,
    listeningBriefingAssistantId,
    activeScenarioMeta,
    clearOrientationTimer,
    showListeningQuestions,
  ]);

  // Because we need a new connection, refresh the page when codec changes
  const handleCodecChange = (newCodec: string) => {
    const url = new URL(window.location.toString());
    url.searchParams.set("codec", newCodec);
    window.location.replace(url.toString());
  };

  useEffect(() => {
    const storedPushToTalkUI = localStorage.getItem("pushToTalkUI");
    if (storedPushToTalkUI) {
      setIsPTTActive(storedPushToTalkUI === "true");
    }
    const storedAudioPlaybackEnabled = localStorage.getItem(
      "audioPlaybackEnabled"
    );
    if (storedAudioPlaybackEnabled) {
      setIsAudioPlaybackEnabled(storedAudioPlaybackEnabled === "true");
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("pushToTalkUI", isPTTActive.toString());
  }, [isPTTActive]);
  useEffect(() => {
    localStorage.setItem(
      "audioPlaybackEnabled",
      isAudioPlaybackEnabled.toString()
    );
  }, [isAudioPlaybackEnabled]);

  useEffect(() => {
    if (audioElementRef.current) {
      if (isAudioPlaybackEnabled) {
        audioElementRef.current.muted = false;
        audioElementRef.current.play().catch((err) => {
          console.warn("Autoplay may be blocked by browser:", err);
        });
      } else {
        // Mute and pause to avoid brief audio blips before pause takes effect.
        audioElementRef.current.muted = true;
        audioElementRef.current.pause();
      }
    }

    // Toggle server-side audio stream mute so bandwidth is saved when the
    // user disables playback. 
    try {
      mute(!isAudioPlaybackEnabled);
    } catch (err) {
      console.warn('Failed to toggle SDK mute', err);
    }
  }, [isAudioPlaybackEnabled]);

  // Ensure mute state is propagated to transport right after we connect or
  // whenever the SDK client reference becomes available.
  useEffect(() => {
    if (sessionStatus === 'CONNECTED') {
      try {
        mute(!isAudioPlaybackEnabled);
      } catch (err) {
        console.warn('mute sync after connect failed', err);
      }
    }
  }, [sessionStatus, isAudioPlaybackEnabled]);

  useEffect(() => {
    if (sessionStatus === "CONNECTED" && audioElementRef.current?.srcObject) {
      // The remote audio stream from the audio element.
      const remoteStream = audioElementRef.current.srcObject as MediaStream;
      startRecording(remoteStream);
    }

    // Clean up on unmount or when sessionStatus is updated.
    return () => {
      stopRecording();
    };
  }, [sessionStatus]);

  return (
    <div className="text-base flex flex-col h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 text-gray-800 relative">
      {/* Professional Header */}
      <header className="bg-white shadow-md border-b border-blue-100">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div
              className="flex items-center cursor-pointer group transition-all duration-200 hover:scale-105"
              onClick={() => window.location.reload()}
            >
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-2 rounded-lg mr-3 shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-800 group-hover:text-blue-600 transition-colors">
                  51EnglishTutor
                </h1>
                <p className="text-sm text-gray-500 -mt-1">Interactive AI Conversations</p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              {/* Learning Mode Tabs */}
              <div className="flex items-center space-x-2">
                {Object.entries(scenarioGroups).map(([groupKey, groupMeta]) => {
                  const isActive = groupKey === activeGroupKey;
                  return (
                    <button
                      key={groupKey}
                      onClick={() => handleTabChange(groupKey)}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg transform scale-105"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:shadow-md"
                      }`}
                    >
                      {groupMeta.label}
                    </button>
                  );
                })}
              </div>

              {/* Scenario Selector */}
              <div className="flex flex-col">
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Choose Your Practice
                </label>
                <div className="relative">
                  <select
                    value={agentSetKey}
                    onChange={handleScenarioChange}
                    className="appearance-none border border-gray-200 rounded-lg text-sm px-4 py-2 pr-8 cursor-pointer font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm min-w-[200px]"
                  >
                    {scenarioOptions.map((scenario) => (
                      <option
                        key={scenario.agentConfigKey}
                        value={scenario.agentConfigKey}
                      >
                        {scenario.label}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 10.44l3.71-3.21a.75.75 0 111.04 1.08l-4.25 3.65a.75.75 0 01-1.04 0L5.21 8.27a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Welcome Section */}
      {sessionStatus === "DISCONNECTED" && (
        <div className="bg-white border-b border-gray-100 shadow-sm">
          <div className="max-w-4xl mx-auto px-6 py-8">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full mb-4">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a2 2 0 01-2-2v-6a2 2 0 012-2h2m2-4h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a2 2 0 01-2-2v-6a2 2 0 012-2h8z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Welcome to Your English Practice Session
              </h2>
              <p className="text-gray-600 text-lg mb-6 max-w-2xl mx-auto">
                Practice real conversations with our AI tutor. Choose a scenario above and click &quot;Connect&quot; to begin your personalized learning experience.
              </p>

              {activeScenarioMeta?.description && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-2xl mx-auto">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0">
                      <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="text-left">
                      <h3 className="text-sm font-semibold text-blue-900 mb-1">
                        About This Practice
                      </h3>
                      <p className="text-sm text-blue-800">
                        {activeScenarioMeta.description}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 flex justify-center items-stretch px-6 py-6">
          <div className="w-full max-w-5xl">
            {isListeningGroup && activeScenarioMeta ? (
              <div className="bg-white rounded-xl shadow-lg border border-gray-100 h-full">
                <ListeningExperience
                  title={activeScenarioMeta.label}
                  description={activeScenarioMeta.description}
                  imageSrc={activeScenarioMeta.imageSrc}
                  showQuestions={showListeningQuestions}
                  quizQuestions={activeScenarioMeta.quizQuestions}
                  forceShowQuestions={activeScenarioMeta.forceShowQuestions}
                  onAnswerEvaluated={handleQuizFeedback}
                />
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-lg border border-gray-100 h-full">
                <Transcript
                  userText={userText}
                  setUserText={setUserText}
                  onSendMessage={handleSendTextMessage}
                  downloadRecording={downloadRecording}
                  canSend={
                    sessionStatus === "CONNECTED"
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <BottomToolbar
        sessionStatus={sessionStatus}
        onToggleConnection={onToggleConnection}
        isPTTActive={isPTTActive}
        setIsPTTActive={setIsPTTActive}
        isPTTUserSpeaking={isPTTUserSpeaking}
        handleTalkButtonDown={handleTalkButtonDown}
        handleTalkButtonUp={handleTalkButtonUp}
        isAudioPlaybackEnabled={isAudioPlaybackEnabled}
        setIsAudioPlaybackEnabled={setIsAudioPlaybackEnabled}
        codec={urlCodec}
        onCodecChange={handleCodecChange}
      />
    </div>
  );
}

export default App;
