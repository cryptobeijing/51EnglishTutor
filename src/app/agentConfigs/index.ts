import type { RealtimeAgent } from '@openai/agents/realtime';

import { oralConversationScenarios } from './englishTutor/oralConversation';
import {
  listeningComprehensionScenarios,
  type QuizQuestion,
} from './englishTutor/listeningComprehension';

export interface ScenarioMeta {
  label: string;
  description: string;
  agentConfigKey: string;
  imageSrc?: string;
  quizQuestions?: QuizQuestion[];
  forceShowQuestions?: boolean;
  quizDelayMs?: number;
}

export interface ScenarioGroupMeta {
  label: string;
  scenarios: Record<string, ScenarioMeta>;
}

const ORAL_PREFIX = 'oralConversation';
const LISTENING_PREFIX = 'listeningComprehension';

export const allAgentSets: Record<string, RealtimeAgent[]> = {};

type ScenarioDefinition = {
  label: string;
  description: string;
  agents: RealtimeAgent[];
  imageSrc?: string;
  quizQuestions?: QuizQuestion[];
  forceShowQuestions?: boolean;
  quizDelayMs?: number;
};

const buildGroupMeta = (
  prefix: string,
  label: string,
  scenarios: Record<string, ScenarioDefinition>,
) => {
  const entries = Object.entries(scenarios);

  return {
    label,
    scenarios: entries.reduce<ScenarioGroupMeta['scenarios']>((acc, [key, value]) => {
      const agentConfigKey = `${prefix}:${key}`;
      acc[key] = {
        label: value.label,
        description: value.description,
        agentConfigKey,
        imageSrc: value.imageSrc,
        quizQuestions: value.quizQuestions,
        forceShowQuestions: value.forceShowQuestions,
        quizDelayMs: value.quizDelayMs,
      };
      allAgentSets[agentConfigKey] = value.agents;
      return acc;
    }, {}),
  } satisfies ScenarioGroupMeta;
};

export const scenarioGroups: Record<string, ScenarioGroupMeta> = {
  [ORAL_PREFIX]: buildGroupMeta(ORAL_PREFIX, 'Oral Conversation', oralConversationScenarios),
  [LISTENING_PREFIX]: buildGroupMeta(
    LISTENING_PREFIX,
    'Listening Comprehension',
    listeningComprehensionScenarios,
  ),
};

export const defaultScenarioGroupKey = ORAL_PREFIX;
export const defaultAgentSetKey = `${ORAL_PREFIX}:libraryStudyBuddy`;

export type AgentConfigKey = keyof typeof allAgentSets;
