// comando/lindo.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

const FRASES_LINDO = [
    "O espelho até quebra quando tenta refletir tanta beleza!",
    "Eleito o ser mais fotogênico do multiverso por unanimidade.",
    "Beleza pura inspirada diretamente nas obras de arte clássicas.",
    "Brilha mais que o anel dourado de um anjo supremo!"
];

async function processarLindo(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'lindo') {
            let alvo = msg.key.participant || msg.participant || msg.key.remoteJid;
            const contexto = msg.message.extendedTextMessage?.contextInfo;
            if (contexto?.participant) alvo = contexto.participant;
            if (contexto?.mentionedJid?.length > 0) alvo = contexto.mentionedJid[0];

            const nota = (Math.random() * 2 + 8).toFixed(1); // Nota entre 8.0 e 10.0
            const frase = FRASES_LINDO[Math.floor(Math.random() * FRASES_LINDO.length)];

            const legenda = `✨ **TERMÔMETRO DA BELEZA** ✨\n\n` +
                            `👤 Alvo: @${alvo.split('@')[0]}\n` +
                            `⭐ Nota: ${nota} / 10\n` +
                            `💬 ${frase}`;

            await sock.sendMessage(deQuem, { text: legenda, mentions: [alvo] }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarLindo };