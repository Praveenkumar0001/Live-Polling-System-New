// frontend/src/utils/constants.js
// Make sure your SOCKET_EVENTS match exactly:

export const SOCKET_EVENTS = {
  // User events
  USER_JOIN: 'user:join',
  USER_JOINED: 'user:joined',
  USER_KICKED: 'user:kicked',
  
  // Question events
  QUESTION_CREATE: 'question:create',
  QUESTION_NEW: 'question:new',
  QUESTION_RESULTS: 'question:results',
  QUESTION_EXPIRED: 'question:expired',
  QUESTION_CAN_ASK: 'question:canAsk',
  QUESTION_CAN_ASK_RESPONSE: 'question:canAskResponse',
  
  // Answer events
  ANSWER_SUBMIT: 'answer:submit',
  ANSWER_SUBMITTED: 'answer:submitted',
  
  // Chat events
  CHAT_MESSAGE: 'chat:message',
  CHAT_HISTORY: 'chat:history',
  
  // Participant events
  PARTICIPANTS_UPDATE: 'participants:update',
  PARTICIPANT_KICK: 'participant:kick',
  
  // History events
  HISTORY_GET: 'history:get',
  HISTORY_DATA: 'history:data',
  
  // Error events
  ERROR: 'error'
};

export const ROLES = {
  STUDENT: 'student',
  TEACHER: 'teacher'
};

export const QUESTION_CONFIG = {
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 6,
  MAX_QUESTION_LENGTH: 500,
  MAX_OPTION_LENGTH: 200,
  DEFAULT_DURATION: 60
};

export const UI_MESSAGES = {
  WAIT_TEACHER: 'Waiting for teacher to ask a question...',
  WAIT_NEW_QUESTION: 'Waiting for teacher to ask a new question...',
  NO_MESSAGES: 'No messages yet. Start a conversation!',
  NO_PARTICIPANTS: 'No students have joined yet.'
};

// Validation functions
export const validateName = (name) => {
  if (!name || name.trim().length === 0) {
    return 'Name is required';
  }
  if (name.length > 50) {
    return 'Name is too long';
  }
  return null;
};

export const validateQuestion = (text) => {
  if (!text || text.trim().length === 0) {
    return 'Question is required';
  }
  if (text.length > QUESTION_CONFIG.MAX_QUESTION_LENGTH) {
    return 'Question is too long';
  }
  return null;
};

export const validateOption = (text) => {
  if (!text || text.trim().length === 0) {
    return 'Option is required';
  }
  if (text.length > QUESTION_CONFIG.MAX_OPTION_LENGTH) {
    return 'Option is too long';
  }
  return null;
};

// Utility functions
export const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatTimestamp = (timestamp) => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });
};