// comando/tinder.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarTinder(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'tinder') {
            // Pega os participantes do grupo se for grupo
            let metadata = null;
            if (deQuem.endsWith('@g.us')) {
                try { metadata = await sock.groupMetadata(deQuem); } catch (e) {}
            }

            if (!metadata) {
                await sock.sendMessage(deQuem, { text: "⚠️ Use este comando dentro de um grupo!" }, { quoted: msg });
                return;
            }

            const participantes = metadata.participants.map(p => p.id);
            const autor = msg.key.participant || msg.participant;
            
            // Sorteia duas pessoas diferentes do grupo
            const pessoa1 = autor;
            let pessoa2 = participantes[Math.floor(Math.random() * participantes.length)];
            while (pessoa2 === pessoa1 && participantes.length > 1) {
                pessoa2 = participantes[Math.floor(Math.random() * participantes.length)];
            }

            const compatibilidade = Math.floor(Math.random() * 100) + 1;
            const legenda = `💘 TINDER DO GURUPO 💘\n\n` +
                            `❤️ @${pessoa1.split('@')[0]}\n` +
                            `💖 & \n` +
                            `❤️ @${pessoa2.split('@')[0]}\n\n` +
                            `📊 Compatibilidade: ${compatibilidade}%\n` +
                            `💌 Veredito: ${compatibilidade > 70 ? "Casamento marcado para o próximo mês! 💍" : "Melhor continuarem apenas como amigos... 💀"}`;

            await sock.sendMessage(deQuem, { text: legenda, mentions: [pessoa1, pessoa2] }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}
module.exports = { processarTinder };