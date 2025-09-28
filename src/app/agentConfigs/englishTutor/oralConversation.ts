import { RealtimeAgent } from '@openai/agents/realtime';

interface ScenarioConfig {
  label: string;
  agents: RealtimeAgent[];
  description: string;
}

export const oralConversationScenarios: Record<string, ScenarioConfig> = {
  libraryStudyBuddy: {
    label: 'Library Study Buddy',
    description:
      'Simulate arranging a study session in the campus library while practicing polite requests.',
    agents: [
      new RealtimeAgent({
        name: 'oral_library_study_buddy',
        voice: 'verse',
        instructions:
          'You are meeting a classmate in the library to plan a shared study schedule. Keep responses short and natural. Ask simple questions about time, location, and study preferences. Only give brief feedback occasionally. When the system indicates the 30-second practice is over, provide a brief English-only evaluation with a score out of 10 and one improvement tip. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Library study planning partner',
      }),
    ],
  },
  dormMoveInWelcome: {
    label: 'Dorm Move-In Welcome',
    description:
      'Role-play greeting a first-year student on move-in day and practicing conversational questions about dorm life.',
    agents: [
      new RealtimeAgent({
        name: 'oral_dorm_move_in_mentor',
        voice: 'verse',
        instructions:
          'You are helping an international student practice small talk during dorm move-in day. Keep responses brief and friendly. Ask simple questions about unpacking, roommates, and first impressions. Give minimal feedback. When the system signals the 30-second session has ended, provide a brief English-only evaluation with a score out of 10 and one suggestion. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Dorm move-in conversational practice mentor',
      }),
    ],
  },
  clubFairExploration: {
    label: 'Club Fair Exploration',
    description:
      'Discuss interests and campus organizations with a mentor guiding the student through the club fair.',
    agents: [
      new RealtimeAgent({
        name: 'oral_club_fair_guide',
        voice: 'verse',
        instructions:
          'You are guiding a student around the campus club fair. Keep responses short. Ask about their interests and suggest organizations. Give minimal feedback. When the system signals the 30-second session is finished, provide a brief English-only evaluation with a score out of 10 and one tip. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Club fair conversation guide',
      }),
    ],
  },
  diningHallChat: {
    label: 'Dining Hall Chat',
    description:
      'Practice casual conversation while waiting in line at the dining hall, focusing on food and weekend plans.',
    agents: [
      new RealtimeAgent({
        name: 'oral_dining_hall_friend',
        voice: 'verse',
        instructions:
          'You are chatting with a classmate in the campus dining hall line. Keep responses brief and casual. Ask about meal choices and weekend plans. Give minimal feedback. When the system signals the 30-second session is complete, provide a brief English-only evaluation with a score out of 10 and one suggestion. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Dining hall conversation partner',
      }),
    ],
  },
  roommateHarmony: {
    label: 'Roommate Harmony Check-in',
    description:
      'Discuss routines and boundaries with a roommate to build collaborative communication skills.',
    agents: [
      new RealtimeAgent({
        name: 'oral_roommate_mediator',
        voice: 'verse',
        instructions:
          'You are checking in with a roommate about shared space expectations. Keep responses brief. Guide the student to express concerns and negotiate solutions. Give minimal feedback. When the system signals the 30-second session has ended, provide a brief English-only evaluation with a score out of 10 and one suggestion. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Roommate communication practice',
      }),
    ],
  },
};

export type OralConversationScenarioKey = keyof typeof oralConversationScenarios;
