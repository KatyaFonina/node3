const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
    const filePath = req.url === '/' ? 'index.html' : req.url;
    const ext = path.extname(filePath);
    let contentType = 'text/html';
    if (ext === '.js') contentType = 'text/javascript';
    

    fs.readFile(path.join(__dirname, 'public', filePath), (err, content) => {
        if (err) {
            res.writeHead(404);
            res.end('404 Not Found');
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

const wss = new WebSocket.Server({ server });

const clients = new Map();
function sendUserList() {
    const users = Array.from(clients.values()).map(u => u.name);
    const payload = JSON.stringify({ type: 'userlist', users });
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
        }
    });
}

function broadcast(msg, sender = null) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN && client !== sender) {
            client.send(msg);
        }
    });
}

function getOnlineNames() {
    return Array.from(clients.values()).map(u => u.name);
}

wss.on('connection', (ws) => {
    ws.on('message', (data) => {
        const msg = data.toString();
        let parsed;
        try {
            parsed = JSON.parse(msg);
        } catch (e) {
            return; 
        }

        if (parsed.type === 'join') {
            const name = parsed.name?.trim();
            const color = parsed.color || 'black';
            if (!name) return;

            clients.set(ws, { name, color });

            const online = getOnlineNames().filter(n => n !== name);
            if (online.length === 0) {
                ws.send(JSON.stringify({ type: 'system', text: 'Добро пожаловать. Вы первый в чате.' }));
            } else {
                ws.send(JSON.stringify({ type: 'system', text: `Добро пожаловать. В чате уже присутствуют: ${online.join(', ')}.` }));
            }

            broadcast(JSON.stringify({ type: 'system', text: `${name} присоединился к чату.` }), ws);
            sendUserList(); 

        } else if (parsed.type === 'chat') {
            const user = clients.get(ws);
            if (user) {
                const fullMsg = `${user.name}: ${parsed.text}`;
                broadcast(JSON.stringify({ type: 'chat', text: fullMsg, color: user.color }), null);
            }

        } else if (parsed.type === 'private') {  
            const sender = clients.get(ws);
            const targetName = parsed.to;
            const targetWs = Array.from(clients.entries()).find(([clientWs, user]) => user.name === targetName)?.[0];

            if (targetWs && targetWs.readyState === WebSocket.OPEN) {
                targetWs.send(JSON.stringify({
                    type: 'chat',
                    text: `[ЛС от ${sender.name}]: ${parsed.text}`,
                    color: sender.color
                }));
                
                ws.send(JSON.stringify({
                    type: 'chat',
                    text: `[Вы -> ${targetName}]: ${parsed.text}`,
                    color: 'green'
                }));
            } else {
                ws.send(JSON.stringify({ type: 'system', text: `Пользователь ${targetName} не найден.` }));
            }
        }
    });

    ws.on('close', () => {
        const user = clients.get(ws);
        if (user) {
            clients.delete(ws);
            broadcast(JSON.stringify({ type: 'system', text: `${user.name} нас покинул.` }));
            sendUserList();
        }
    });
});

server.listen(3000, () => console.log('Сервер запущен на http://localhost:3000'));