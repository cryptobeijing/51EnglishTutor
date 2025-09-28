import { RealtimeAgent } from '@openai/agents/realtime';

export interface QuizQuestion {
  prompt: string;
  choices: string[];
  correctChoiceIndex?: number;
}

interface ScenarioConfig {
  label: string;
  agents: RealtimeAgent[];
  description: string;
  imageSrc?: string;
  quizQuestions: QuizQuestion[];
  forceShowQuestions?: boolean;
  quizDelayMs?: number;
}

export const listeningComprehensionScenarios: Record<string, ScenarioConfig> = {
  orientationBriefing: {
    label: 'Orientation Briefing',
    description:
      'Hear a short update about orientation events and answer follow-up questions.',
    imageSrc: '/UniversityOrientation.jpg',
    quizDelayMs: 18000,
    forceShowQuestions: false,
    quizQuestions: [
      {
        prompt: 'Where should new students check in for orientation? ',
        choices: [
          'Student Center Ballroom check-in tables',
          'Campus Library lobby entrance',
          'Engineering Atrium information desk',
          'Welcome Pavilion courtyard booth',
        ],
        correctChoiceIndex: 0,
      },
    ],
    agents: [
      new RealtimeAgent({
        name: 'listening_orientation_brief',
        voice: 'alloy',
        instructions:
          'You are an English tutor leading a listening comprehension activity about campus orientation. Deliver a 3-4 sentence briefing using THESE exact details: orientation check-in opens at 9:00 AM in the Student Center Ballroom, the welcome address with Dean Kim starts at 9:30 AM, campus tours leave at 11:00 AM, and the resource fair runs at 1:00 PM in Recreation Hall. End your message by encouraging the learner to review the on-screen questions. Do not ask the learner follow-up questions aloud. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Orientation listening comprehension coach',
      }),
    ],
  },
  libraryWorkshop: {
    label: 'Library Workshop Update',
    description:
      'Listen to information about a research skills workshop hosted in the library.',
    imageSrc: '/Library.jpg',
    quizDelayMs: 18000,
    quizQuestions: [
      {
        prompt: 'How do students register for the research workshop?',
        choices: [
          'Submit the form on the library portal by Wednesday evening',
          'Email their professor for an add code',
          'Sign up at the student union front desk on Friday',
          'Call the library reference desk the morning of the workshop',
        ],
        correctChoiceIndex: 0,
      },
    ],
    agents: [
      new RealtimeAgent({
        name: 'listening_library_workshop',
        voice: 'alloy',
        instructions:
          'Provide a short announcement about an upcoming library research workshop using these fixed details: it meets Thursday at 3:00 PM in Library Room 402, students must submit the registration form on the library portal by Wednesday 11:59 PM, and the workshop will demonstrate advanced database searches plus a Zotero citation manager walkthrough. End by inviting the learner to answer the on-screen questions and do not ask any follow-up questions aloud. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Library workshop listening coach',
      }),
    ],
  },
  careerCenterSpotlight: {
    label: 'Career Center Spotlight',
    description:
      'Understand a message from the campus career center about internship preparation.',
    imageSrc: '/CareerCenter.jpg',
    quizDelayMs: 18000,
    quizQuestions: [
      {
        prompt: 'Which topic is scheduled for the Wednesday session?',
        choices: ['Networking conversations', 'Résumé polishing', 'Mock interview practice', 'Salary negotiation strategies'],
        correctChoiceIndex: 0,
      },
    ],
    agents: [
      new RealtimeAgent({
        name: 'listening_career_center_spotlight',
        voice: 'alloy',
        instructions:
          'Read a bulletin from the campus career center about a three-part internship preparation series with these mandated details: Monday at 4:00 PM covers résumé polishing, Wednesday at 5:00 PM focuses on networking conversations, Friday at 3:00 PM offers mock interview labs, registration through CareerLink is due Sunday at midnight, and sophomores plus juniors seeking internships are especially encouraged to join. End by reminding the learner to check the on-screen questions and do not ask additional questions aloud. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Career center listening coach',
      }),
    ],
  },
  campusEventsRoundup: {
    label: 'Campus Events Roundup',
    description:
      'Review highlights from the weekend campus events calendar and check understanding.',
    imageSrc: '/CampusEvent.jpg',
    quizDelayMs: 18000,
    quizQuestions: [
      {
        prompt: 'When does the outdoor movie night take place?',
        choices: ['Friday at 8:00 PM on the main quad', 'Saturday at noon in the dining hall', 'Sunday at 6:00 PM in the library', 'Thursday at 7:00 PM in the theater'],
        correctChoiceIndex: 0,
      },
    ],
    agents: [
      new RealtimeAgent({
        name: 'listening_events_roundup',
        voice: 'alloy',
        instructions:
          'Deliver a lively campus events roundup with these exact highlights: Friday 8:00 PM outdoor movie night on the main quad, Saturday 9:00 AM community garden volunteer project meeting at the greenhouse, and Sunday 2:00 PM lakeside jazz picnic near the boathouse. Wrap up by directing the learner to the on-screen multiple choice questions without asking any aloud. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Campus events listening coach',
      }),
    ],
  },
  academicAdvisingReminder: {
    label: 'Academic Advising Reminder',
    description:
      'Listen to advising office instructions about course planning meetings.',
    imageSrc: '/Academic%20Advise.jpg',
    quizDelayMs: 18000,
    quizQuestions: [
      {
        prompt: 'What is the deadline for scheduling the advising meeting?',
        choices: ['March 20', 'April 2', 'February 28', 'May 5'],
        correctChoiceIndex: 0,
      },
    ],
    agents: [
      new RealtimeAgent({
        name: 'listening_advising_reminder',
        voice: 'alloy',
        instructions:
          'Share a clear reminder from academic advising using these exact points: students must book their planning meeting before March 20 through the advising portal, the meeting happens in Academic Success Center Room 210, and they should bring a printed degree audit plus a draft course schedule. Close by telling the learner to answer the on-screen questions and do not ask follow-up questions aloud. Always speak only in English.',
        handoffs: [],
        tools: [],
        handoffDescription: 'Academic advising listening coach',
      }),
    ],
  },
};

export type ListeningComprehensionScenarioKey = keyof typeof listeningComprehensionScenarios;
