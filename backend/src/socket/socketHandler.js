const PollManager = require('../models/pollManager');
const { validateUserJoin, validateQuestionCreate, validateAnswer } = require('../utils/validation');

const pollManager = new PollManager();
const joiningClients = new Set();

module.exports = (io) => {
  console.log('[SOCKET_HANDLER] ✅ Initializing socket handlers');

  io.on('connection', (socket) => {
    console.log(`\n========================================`);
    console.log(`[CONNECTION] New client connected: ${socket.id}`);
    console.log(`[CONNECTION] Total connected: ${io.sockets.sockets.size}`);
    console.log(`========================================`);

    // USER JOIN
    socket.on('user:join', (data) => {
      try {
        console.log(`\n========================================`);
        console.log(`[USER:JOIN] 📥 EVENT RECEIVED`);
        console.log(`[USER:JOIN] Socket ID: ${socket.id}`);
        console.log(`[USER:JOIN] Data:`, JSON.stringify(data, null, 2));
        
        if (joiningClients.has(socket.id)) {
          console.log(`[USER:JOIN] ⚠️ Already joining, ignoring duplicate`);
          return;
        }
        
        joiningClients.add(socket.id);

        const validationError = validateUserJoin(data);
        if (validationError) {
          console.error(`[USER:JOIN] ❌ Validation error:`, validationError);
          socket.emit('error', { message: validationError });
          joiningClients.delete(socket.id);
          return;
        }

        const { name, role } = data;
        
        // Handle duplicate names for students
        if (role === 'student') {
          const existingNames = pollManager.getStudentNames();
          let finalName = name;
          let counter = 1;
          
          while (existingNames.includes(finalName.toLowerCase())) {
            finalName = `${name} (${counter})`;
            counter++;
          }
          
          data.name = finalName;
        }

        // Add participant to poll manager
        const participant = pollManager.addParticipant(socket.id, data.name, role);
        
        // Join common room
        socket.join('poll-room');
        
        console.log(`[USER:JOIN] ✅ SUCCESS - Participant added`);
        console.log(`[USER:JOIN] Participant ID: ${participant.id}`);
        console.log(`[USER:JOIN] Name: ${participant.name}`);
        console.log(`[USER:JOIN] Role: ${participant.role}`);

        // Send confirmation to user
        socket.emit('user:joined', {
          userId: participant.id,
          name: participant.name,
          role: participant.role
        });

        // Get fresh participants list
        const participantsList = pollManager.getParticipantsList();
        console.log(`[USER:JOIN] Total participants: ${participantsList.length}`);
        participantsList.forEach((p, i) => {
          console.log(`  ${i + 1}. ${p.name} (${p.role}) - ID: ${p.id}`);
        });

        // Send participants list to the new user
        socket.emit('participants:update', participantsList);
        console.log(`[USER:JOIN] Sent participants list to new user`);

        // Broadcast updated participants list to everyone in the room
        io.to('poll-room').emit('participants:update', participantsList);
        console.log(`[USER:JOIN] Broadcasted participants update to all`);

        // Send chat history to new user
        const chatHistory = pollManager.getChatMessages();
        socket.emit('chat:history', chatHistory);
        console.log(`[USER:JOIN] Sent chat history (${chatHistory.length} messages)`);

        // Send current question/state if applicable
        if (role === 'student') {
          const currentQuestion = pollManager.getCurrentQuestion();
          if (currentQuestion && !currentQuestion.expired) {
            socket.emit('question:new', currentQuestion);
            console.log(`[USER:JOIN] Sent current question to student`);
          }
        } else if (role === 'teacher') {
          const currentQuestion = pollManager.getCurrentQuestion();
          if (currentQuestion) {
            const results = pollManager.calculateResults(currentQuestion.id);
            socket.emit('question:results', results);
            console.log(`[USER:JOIN] Sent results to teacher`);
          }
        }

        joiningClients.delete(socket.id);
        console.log(`========================================\n`);

      } catch (error) {
        console.error('[ERROR] user:join:', error);
        console.error('[ERROR] Stack:', error.stack);
        socket.emit('error', { message: 'Failed to join: ' + error.message });
        joiningClients.delete(socket.id);
      }
    });

    // QUESTION CREATE
    socket.on('question:create', (questionData) => {
      try {
        console.log(`\n[QUESTION:CREATE] 📥 EVENT RECEIVED from ${socket.id}`);
        
        const participant = pollManager.getParticipant(socket.id);
        
        if (!participant) {
          console.error(`[QUESTION:CREATE] ❌ Participant not found`);
          socket.emit('error', { message: 'User not found. Please refresh and rejoin.' });
          return;
        }
        
        if (participant.role !== 'teacher') {
          console.error(`[QUESTION:CREATE] ❌ Not a teacher`);
          socket.emit('error', { message: 'Only teachers can create questions' });
          return;
        }

        const validationError = validateQuestionCreate(questionData);
        if (validationError) {
          console.error(`[QUESTION:CREATE] ❌ Validation error:`, validationError);
          socket.emit('error', { message: validationError });
          return;
        }

        if (!pollManager.canAskNewQuestion()) {
          console.error(`[QUESTION:CREATE] ❌ Cannot ask new question yet`);
          socket.emit('error', { 
            message: 'Cannot create new question yet. Wait for all students to answer or timer to expire.' 
          });
          return;
        }

        const question = pollManager.createQuestion(questionData);
        
        console.log(`[QUESTION:CREATE] ✅ SUCCESS - Question ID: ${question.id}`);

        // Broadcast to all participants
        io.to('poll-room').emit('question:new', question);
        console.log(`[QUESTION:CREATE] Broadcasted to all participants`);

        // Set up expiration timer
        setTimeout(() => {
          pollManager.expireQuestion(question.id);
          io.to('poll-room').emit('question:expired', { questionId: question.id });
          console.log(`[QUESTION:EXPIRED] Question ${question.id} expired`);
          
          const results = pollManager.calculateResults(question.id);
          io.to('poll-room').emit('question:results', results);
        }, question.duration * 1000);

      } catch (error) {
        console.error('[ERROR] question:create:', error);
        socket.emit('error', { message: 'Failed to create question: ' + error.message });
      }
    });

    // ANSWER SUBMIT
    socket.on('answer:submit', (data) => {
      try {
        console.log(`\n[ANSWER:SUBMIT] 📥 Received from ${socket.id}`);
        
        const participant = pollManager.getParticipant(socket.id);
        
        if (!participant || participant.role !== 'student') {
          socket.emit('error', { message: 'Only students can submit answers' });
          return;
        }

        const validationError = validateAnswer(data);
        if (validationError) {
          socket.emit('error', { message: validationError });
          return;
        }

        const { questionId, optionIndex } = data;
        const currentQuestion = pollManager.getCurrentQuestion();

        if (!currentQuestion || currentQuestion.id !== questionId) {
          socket.emit('error', { message: 'Question not active' });
          return;
        }

        if (currentQuestion.expired) {
          socket.emit('error', { message: 'Question has expired' });
          return;
        }

        if (pollManager.hasUserAnswered(participant.id, questionId)) {
          socket.emit('error', { message: 'You have already answered this question' });
          return;
        }

        pollManager.submitAnswer(participant.id, questionId, optionIndex);
        
        console.log(`[ANSWER:SUBMIT] ✅ ${participant.name} answered option ${optionIndex}`);

        socket.emit('answer:submitted', { questionId, optionIndex });

        const results = pollManager.calculateResults(questionId);
        io.to('poll-room').emit('question:results', results);
        console.log(`[ANSWER:SUBMIT] Results broadcasted`);

      } catch (error) {
        console.error('[ERROR] answer:submit:', error);
        socket.emit('error', { message: 'Failed to submit answer' });
      }
    });

    // CHAT MESSAGE
    socket.on('chat:message', (data) => {
      try {
        console.log(`\n[CHAT:MESSAGE] 📥 Received from ${socket.id}`);
        
        const participant = pollManager.getParticipant(socket.id);
        
        if (!participant) {
          console.error('[CHAT:MESSAGE] ❌ User not found');
          socket.emit('error', { message: 'User not found' });
          return;
        }

        if (!data.text || data.text.trim().length === 0) {
          socket.emit('error', { message: 'Message cannot be empty' });
          return;
        }

        if (data.text.length > 500) {
          socket.emit('error', { message: 'Message too long' });
          return;
        }

        const message = pollManager.addChatMessage(
          participant.id, 
          participant.name, 
          data.text.trim()
        );
        
        console.log(`[CHAT:MESSAGE] ✅ Message from ${participant.name}: "${message.text.substring(0, 50)}${message.text.length > 50 ? '...' : ''}"`);
        
        // Broadcast to everyone in the room (including sender)
        io.to('poll-room').emit('chat:message', message);
        console.log(`[CHAT:MESSAGE] Broadcasted to all participants`);

      } catch (error) {
        console.error('[ERROR] chat:message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // KICK PARTICIPANT
    socket.on('participant:kick', (data) => {
      try {
        console.log(`\n[PARTICIPANT:KICK] 📥 Request to kick user ${data.userId}`);
        
        const teacher = pollManager.getParticipant(socket.id);
        
        if (!teacher || teacher.role !== 'teacher') {
          socket.emit('error', { message: 'Only teachers can kick participants' });
          return;
        }

        const { userId } = data;
        const studentToKick = pollManager.getParticipantByUserId(userId);

        if (!studentToKick) {
          socket.emit('error', { message: 'Student not found' });
          return;
        }

        if (studentToKick.role !== 'student') {
          socket.emit('error', { message: 'Can only kick students' });
          return;
        }

        console.log(`[PARTICIPANT:KICK] Kicking ${studentToKick.name}`);

        // Notify the kicked student
        io.to(studentToKick.socketId).emit('user:kicked');
        
        // Disconnect the socket
        const studentSocket = io.sockets.sockets.get(studentToKick.socketId);
        if (studentSocket) {
          studentSocket.disconnect(true);
        }

        // Remove from poll manager
        pollManager.removeParticipant(studentToKick.socketId);

        // Broadcast updated participants list
        const participantsList = pollManager.getParticipantsList();
        io.to('poll-room').emit('participants:update', participantsList);
        
        console.log(`[PARTICIPANT:KICK] ✅ Kicked ${studentToKick.name}`);

      } catch (error) {
        console.error('[ERROR] participant:kick:', error);
        socket.emit('error', { message: 'Failed to kick participant' });
      }
    });

    // GET HISTORY
    socket.on('history:get', () => {
      try {
        const participant = pollManager.getParticipant(socket.id);
        
        if (!participant || participant.role !== 'teacher') {
          socket.emit('error', { message: 'Only teachers can view history' });
          return;
        }

        const history = pollManager.getQuestionHistory();
        socket.emit('history:data', history);
        console.log(`[HISTORY:GET] Sent ${history.length} historical questions`);

      } catch (error) {
        console.error('[ERROR] history:get:', error);
        socket.emit('error', { message: 'Failed to get history' });
      }
    });

    // CAN ASK QUESTION
    socket.on('question:canAsk', () => {
      try {
        const participant = pollManager.getParticipant(socket.id);
        
        if (!participant || participant.role !== 'teacher') {
          return;
        }

        const canAsk = pollManager.canAskNewQuestion();
        socket.emit('question:canAskResponse', { canAsk });

      } catch (error) {
        console.error('[ERROR] question:canAsk:', error);
      }
    });

    // DISCONNECT
    socket.on('disconnect', () => {
      try {
        const participant = pollManager.getParticipant(socket.id);
        
        if (participant) {
          console.log(`\n[DISCONNECT] ${participant.name} (${participant.role}) disconnected`);
          pollManager.removeParticipant(socket.id);
          
          // Broadcast updated participants list
          const participantsList = pollManager.getParticipantsList();
          io.to('poll-room').emit('participants:update', participantsList);
          console.log(`[DISCONNECT] Broadcasted updated participants list`);
        } else {
          console.log(`\n[DISCONNECT] Unknown client: ${socket.id}`);
        }
        
        joiningClients.delete(socket.id);
        
      } catch (error) {
        console.error('[ERROR] disconnect:', error);
      }
    });
  });

  console.log('✅ Socket.io event handlers initialized');
};