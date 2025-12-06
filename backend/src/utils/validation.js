const validateUserJoin = (data) => {
  if (!data) {
    return 'Join data is required';
  }

  if (!data.name || typeof data.name !== 'string') {
    return 'Name is required';
  }

  if (data.name.trim().length === 0) {
    return 'Name cannot be empty';
  }

  if (data.name.length > 50) {
    return 'Name is too long (max 50 characters)';
  }

  if (!data.role || !['student', 'teacher'].includes(data.role)) {
    return 'Invalid role';
  }

  return null;
};

const validateQuestionCreate = (data) => {
  if (!data) {
    return 'Question data is required';
  }

  if (!data.text || typeof data.text !== 'string') {
    return 'Question text is required';
  }

  if (data.text.trim().length === 0) {
    return 'Question cannot be empty';
  }

  if (data.text.length > 500) {
    return 'Question is too long (max 500 characters)';
  }

  if (!Array.isArray(data.options)) {
    return 'Options must be an array';
  }

  if (data.options.length < 2) {
    return 'At least 2 options are required';
  }

  if (data.options.length > 6) {
    return 'Maximum 6 options allowed';
  }

  for (let i = 0; i < data.options.length; i++) {
    const option = data.options[i];
    
    if (!option.text || typeof option.text !== 'string') {
      return `Option ${i + 1} text is required`;
    }

    if (option.text.trim().length === 0) {
      return `Option ${i + 1} cannot be empty`;
    }

    if (option.text.length > 200) {
      return `Option ${i + 1} is too long (max 200 characters)`;
    }
  }

  if (typeof data.duration !== 'number' || data.duration < 10 || data.duration > 300) {
    return 'Duration must be between 10 and 300 seconds';
  }

  return null;
};

const validateAnswer = (data) => {
  if (!data) {
    return 'Answer data is required';
  }

  if (!data.questionId || typeof data.questionId !== 'string') {
    return 'Question ID is required';
  }

  if (typeof data.optionIndex !== 'number') {
    return 'Option index is required';
  }

  if (data.optionIndex < 0) {
    return 'Invalid option index';
  }

  return null;
};

module.exports = {
  validateUserJoin,
  validateQuestionCreate,
  validateAnswer
};