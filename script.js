let ws;
let username = null;

const messagesDiv = document.getElementById('messages');
const input = document.getElementById('input');
const sendBtn = document.getElementById('send');
const usersList = document.getElementById('users-list');

function connect() {
    ws = new WebSocket('ws://localhost:3000');

    ws.onopen = () => {
        if (!username) {
            username = prompt('Введите ваше имя:');
            const color = prompt('Выберите цвет (например, red, blue, yellow):', 'black');
            if (username && color) {
                ws.send(JSON.stringify({ type: 'join', name: username, color: color }));
            } else {
                alert('Имя и цвет обязательны!');
                connect();
            }
        }
    };


    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'userlist') {
            usersList.innerHTML = '';
            msg.users.forEach(name => {
                const li = document.createElement('li');
                li.textContent = name;
                
                li.onclick = () => {
                    input.value = `/msg ${name} `;
                    input.focus();
                };
                usersList.appendChild(li);
            });
            return;
        }

        const p = document.createElement('p');
        if (msg.type === 'system') {
            p.style.color = 'gray';
            
        } else if (msg.type === 'chat') {
            p.style.color = msg.color || 'black';
        }

        p.textContent = msg.text;
        messagesDiv.appendChild(p);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;

    };


    ws.onclose = () => {
        setTimeout(connect, 1000);
    };
}

function sendMessage() {
    const text = input.value.trim();
    if (!text || ws.readyState !== WebSocket.OPEN) return;

    if (text.startsWith('/msg ')) {
        const parts = text.slice(5).split(' ');
        const target = parts[0];
        const privateText = parts.slice(1).join(' ');
        ws.send(JSON.stringify({ type: 'private', to: target, text: privateText }));
    } else {
        
        ws.send(JSON.stringify({ type: 'chat', text }));
    }

    input.value = '';
}


sendBtn.onclick = sendMessage;
input.onkeypress = (e) => {
    if (e.key === 'Enter') sendMessage();
};

connect();