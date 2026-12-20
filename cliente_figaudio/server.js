const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA = Number(process.env.FIGAUDIO_CLIENT_PORT || 3847);
const clientesSse = new Set();
let historico = [];
let filaEnvios = [];
let ultimoChatJid = null;

function broadcast(evento, dados) {
    const msg = `event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`;
    for (const res of clientesSse) {
        try {
            res.write(msg);
        } catch {
            clientesSse.delete(res);
        }
    }
}

function lerCorpoJson(req) {
    return new Promise((resolve, reject) => {
        let raw = '';
        req.on('data', (chunk) => {
            raw += chunk.toString('utf8');
        });
        req.on('end', () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch (err) {
                reject(err);
            }
        });
        req.on('error', reject);
    });
}

const server = http.createServer(async (req, res) => {
    const urlLimpa = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && (urlLimpa === '/' || urlLimpa === '/index.html')) {
        const htmlPath = path.join(__dirname, 'index.html');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(htmlPath).pipe(res);
        return;
    }

    if (req.method === 'GET' && urlLimpa === '/events') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*'
        });
        res.write(`event: init\ndata: ${JSON.stringify(historico)}\n\n`);
        clientesSse.add(res);
        req.on('close', () => clientesSse.delete(res));
        return;
    }

    if (req.method === 'GET' && urlLimpa === '/api/pacotes') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            ok: true,
            ultimo: historico[0] || null,
            ultimoChatJid,
            total: historico.length,
            itens: historico
        }));
        return;
    }

    if (req.method === 'GET' && urlLimpa.startsWith('/api/pacotes/')) {
        const idAlvo = decodeURIComponent(urlLimpa.replace('/api/pacotes/', '').trim());
        const encontrado = historico.find((item) => item.id === idAlvo) || null;
        if (!encontrado) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, erro: 'Pacote não encontrado no cliente.' }));
            return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, item: encontrado }));
        return;
    }

    if (req.method === 'POST' && urlLimpa === '/api/push') {
        try {
            const parsed = await lerCorpoJson(req);
            if (!parsed.id) {
                parsed.id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            }
            if (parsed.chatJid) {
                ultimoChatJid = parsed.chatJid;
            }
            historico = [parsed, ...historico.filter((i) => i.id !== parsed.id)].slice(0, 30);
            broadcast('nova-figaudio', parsed);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, id: parsed.id }));
        } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, erro: err.message }));
        }
        return;
    }

    if (req.method === 'POST' && urlLimpa === '/api/enviar-whatsapp') {
        try {
            const body = await lerCorpoJson(req);
            const item = body.id
                ? historico.find((i) => i.id === body.id)
                : historico[0];

            if (!item) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: false, erro: 'Figurinha não encontrada no histórico.' }));
                return;
            }

            const destino = (body.chatJid || item.chatJid || ultimoChatJid || '').trim();
            if (!destino) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: false, erro: 'Informe o JID do chat/grupo no topo da página.' }));
                return;
            }

            const tarefa = {
                tarefaId: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                chatJid: destino,
                item
            };
            filaEnvios.push(tarefa);

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, tarefaId: tarefa.tarefaId, chatJid: destino }));
        } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, erro: err.message }));
        }
        return;
    }

    if (req.method === 'GET' && urlLimpa === '/api/fila-envio') {
        const pendentes = filaEnvios.splice(0, filaEnvios.length);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, tarefas: pendentes }));
        return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Não encontrado');
});

server.listen(PORTA, '127.0.0.1', () => {
    console.log(`🎧 Cliente FigAudio rodando em http://127.0.0.1:${PORTA}`);
});