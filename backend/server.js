const http = require('http');
const Koa = require('koa');
const WS = require('ws');

const app = new Koa();

// Health Check для Render: сервер обязан возвращать HTTP-ответ, иначе деплой упадет
app.use(async (ctx) => {
  ctx.body = { status: 'ok', message: 'Chat backend is running' };
});

const server = http.createServer(app.callback());
const wss = new WS.Server({ server });

// Хранилище сессий: ключ - id, значение - { name, ws }
const users = new Map();

wss.on('connection', (ws) => {
  let currentUser = null; // Данные текущего юзера в рамках этой сессии сокета

  ws.on('message', (msg) => {
    let request;
    try {
      request = JSON.parse(msg);
    } catch (e) {
      return;
    }

    // Обработка регистрации пользователя
    if (request.type === 'register') {
      const name = request.name?.trim();
      
      // Валидация по ТЗ: проверка уникальности никнейма без учета регистра
      const isTaken = Array.from(users.values()).some(
        (u) => u.name.toLowerCase() === name.toLowerCase()
      );

      if (!name || isTaken) {
        ws.send(JSON.stringify({ type: 'register-error', message: 'Name already taken' }));
      } else {
        const id = Math.random().toString(36).substring(2, 11);
        currentUser = { id, name };
        users.set(id, { name, ws });

        ws.send(JSON.stringify({ type: 'register-success', user: currentUser }));
        broadcastUsers(); // Рассылка обновленного списка пользователей онлайн
      }
    }

    // Обработка и трансляция сообщений всем участникам чата
    if (request.type === 'send' && currentUser) {
      // Формирование структуры сообщения строго по регламенту ТЗ
      const responseMessage = JSON.stringify({
        type: 'send',
        message: request.message,
        user: currentUser
      });

      for (const client of users.values()) {
        if (client.ws.readyState === WS.OPEN) {
          client.ws.send(responseMessage);
        }
      }
    }
  });

  // Автоматическое удаление пользователя из списка при отключении (закрытие вкладки и т.д.)
  ws.on('close', () => {
    if (currentUser) {
      users.delete(currentUser.id);
      broadcastUsers();
    }
  });
});

// Сборка и отправка актуального списка участников (массив {id, name}) для левой панели
function broadcastUsers() {
  const userList = Array.from(users.entries()).map(([id, client]) => ({
    id,
    name: client.name
  }));

  const msg = JSON.stringify({ type: 'users', users: userList });

  for (const client of users.values()) {
    if (client.ws.readyState === WS.OPEN) {
      client.ws.send(msg);
    }
  }
}

// Привязка к порту: Render автоматически назначает динамический port через env
const port = process.env.PORT || 7070;
server.listen(port, () => {
  console.log(`Backend is running on port ${port}`);
});
