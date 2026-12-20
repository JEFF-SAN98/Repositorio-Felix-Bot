// comando/ping.js
const os = require('os');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process'); // Usado para conversão assíncrona do áudio
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

// Otimizado: Busca a pasta 'bin' a partir da raiz do processo ativo do projeto (GOKU-BOT)
const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

// Função rápida e assíncrona que faz a conversão sem congelar o bot
function converterEEnviarPing(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo ping.mp3 em segundo plano pela primeira vez...");
    
    exec(`"${caminhoFFmpegExe}" -y -i "${entrada}" -c:a libopus -b:a 64k -vbr on "${saida}"`, async (err) => {
        if (err) {
            console.error("[FFmpeg] Erro na conversão rápida do ping:", err.message);
            return;
        }
        
        // Envia o áudio assim que a primeira conversão terminar (marcando o usuário)
        await sock.sendMessage(deQuem, { 
            audio: fs.readFileSync(saida), 
            mimetype: 'audio/ogg; codecs=opus', 
            ptt: true 
        }, { quoted: msg });
    });
}

// Função auxiliar para formatar o tempo de Uptime do Bot
function formatarUptime(segundos) {
    const d = Math.floor(segundos / (3600 * 24));
    const h = Math.floor((segundos % (3600 * 24)) / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = Math.floor(segundos % 60);

    const dDisplay = d > 0 ? `${d}d ` : "";
    const hDisplay = h > 0 ? `${h}h ` : "";
    const mDisplay = m > 0 ? `${m}m ` : "";
    const sDisplay = s > 0 ? `${s}s` : "0s";
    return dDisplay + hDisplay + mDisplay + sDisplay;
}

async function processarPing(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;

       if (deQuem === 'status@broadcast') return;

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;

        if (!textoRecebido.startsWith(prefixoBot)) return;

        const cuerpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const comando = cuerpoComando.shift().toLowerCase();

        // 🏓 Comando: ping
        if (comando === 'ping') {
            // 1. Reage imediatamente com o emoji ⚡
            await sock.sendMessage(deQuem, {
                react: { text: '⚡', key: msg.key }
            });

            // Definição dos caminhos para o áudio do ping
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'ping.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'ping.opus');

            // 2. Sistema de Áudio em Segundo Lugar (Marcando a mensagem do usuário)
            if (fs.existsSync(caminhoAudioMp3)) {
                if (fs.existsSync(caminhoAudioOpus)) {
                    await sock.sendMessage(deQuem, { 
                        audio: fs.readFileSync(caminhoAudioOpus), 
                        mimetype: 'audio/ogg; codecs=opus', 
                        ptt: true 
                    }, { quoted: msg });
                } else {
                    converterEEnviarPing(caminhoAudioMp3, caminhoAudioOpus, sock, deQuem, msg);
                }
            } else {
                console.log(`[Aviso] Se quiser áudio no ping, coloque o arquivo 'ping.mp3' em: ${caminhoAudioMp3}`);
            }

            // Captura inteligentemente quem pediu o comando (pushName ou número)
            const nomeUsuario = msg.pushName || msg.key.participant?.split('@')[0] || deQuem.split('@')[0];

            // 📡 3. Cálculos da Latência e Estatísticas (Texto enviado sem marcar, igual ao menu)
            const timestampMensagem = msg.messageTimestamp ? (msg.messageTimestamp * 1000) : Date.now();
            const latencia = Date.now() - timestampMensagem;

            const uptime = formatarUptime(process.uptime());

            const ramUsadaBot = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2); // Em MB
            const ramTotalSistema = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2); // Em GB

            const cpus = os.cpus();
            const modeloCPU = cpus.length > 0 ? cpus[0].model.trim() : 'Desconhecido';
            const nucleosCPU = cpus.length;

            const versaoNode = process.version;

            const agora = new Date();
            const horarioAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Sao_Paulo' });
            const dataAtual = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

            // Montagem do texto incluindo a informação de quem pediu o comando
            const textoPing = `👤 *• ᴜsᴜᴀ́ʀɪᴏ:* \`${nomeUsuario}\`
📡 *• ʟᴀᴛᴇ̂ɴᴄɪᴀ:* \`${latencia}ms\`
⏳ *• ᴜᴘᴛɪᴍᴇ:* \`${uptime}\`
🧠 *• ʀᴀᴍ ᴜsᴀᴅᴀ:* \`${ramUsadaBot} MB\`
📊 *• ʀᴀᴍ ᴛᴏᴛᴀʟ:* \`${ramTotalSistema} GB\`
💻 *• ᴄᴘᴜ:* \`${modeloCPU}\`
🔧 *• ɴúᴄʟᴇᴏs:* \`${nucleosCPU}\`
🟢 *• ɴᴏᴅᴇ.ᴊs:* \`${versaoNode}\`
⏱️ *• ʜᴏʀᴀ́ʀɪᴏ:* \`${horarioAtual}\`
📅 *• ᴅᴀᴛᴀ:* \`${dataAtual}\``;

            // Envia o texto do ping sem as aspas do quoted (igual à imagem do menu)
            await sock.sendMessage(deQuem, { text: textoPing });
        }

    } catch (erro) {
        console.error("Erro ao processar comando ping:", erro);
    }
}

module.exports = { processarPing };