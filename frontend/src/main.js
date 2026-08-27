import './styles.css';

// Настройка адреса: локально или продакшн на Render
const BACKEND_URL = window.location.hostname === 'localhost'
  ? 'ws://localhost:7070'
  : 'wss://://onrender.com'; // Поменяешь после деплоя бэкенда

let socket = null;
let currentUser = null;

const authModal = document.getElementById('auth-modal');
const chatContainer = document.getElementById('chat-container');
const nicknameInput = document.getElementById('nickname-input');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');
const usersList = document.getElementById('users-list');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');

function initWebSocket(nickname) {
  socket = new WebSocket(BACKEND_URL);

  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({ type: 'register', name: nickname }));
  });

  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);

    switch (data.type) {
      case 'register-success':
        currentUser = data.user;
        authModal.classList.add('hidden');
        chatContainer.classList.remove('hidden');
        messageInput.focus();
        break;

      case 'register-error':
        authError.classList.remove('hidden');
        nicknameInput.value = '';
        socket.close();
        break;

      case 'users':
        renderUsers(data.users);
        break;

      case 'send':
        renderMessage(data);
        break;
    }
  });
}

authSubmit.addEventListener('click', () => {
  const name = nicknameInput.value.trim();
  if (name) {
    initWebSocket(name);
  }
});

nicknameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') authSubmit.click();
});

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const text = messageInput.value.trim();
    if (text) {
      socket.send(JSON.stringify({ type: 'send', message: text }));
      messageInput.value = '';
    }
  }
});

function renderUsers(users) {
  usersList.innerHTML = '';
  users.forEach(user => {
    const li = document.createElement('li');
    if (currentUser && user.id === currentUser.id) {
      li.textContent = 'You';
      li.classList.add('current-user');
    } else {
      li.textContent = user.name;
    }
    usersList.appendChild(li);
  });
}

function renderMessage(data) {
  const isMe = currentUser && data.user.id === currentUser.id;

  const wrapper = document.createElement('div');
  wrapper.classList.add('message-wrapper', isMe ? 'my-message' : 'other-message');

  const meta = document.createElement('div');
  meta.classList.add('message-meta');
  
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  meta.textContent = isMe ? `You, ${time}` : `${data.user.name}, ${time}`;

  const text = document.createElement('div');
  text.classList.add('message-text');
  text.textContent = data.message;

  wrapper.appendChild(meta);
  wrapper.appendChild(text);
  messagesContainer.appendChild(wrapper);

  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}
