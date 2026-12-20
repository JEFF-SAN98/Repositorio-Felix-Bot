// comando/goku.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarGoku(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'goku') {
            const legenda = `🌹 **GOKU BLACK - SUBARASHII** 🌹\n\n` +
                            `"Subarashii... A beleza deste mundo sem mortais imperfeitos é magnífica."\n\n` +
                            `⚡ *Status do Bot:* Operando em potência máxima (Ki Divino Rose Ativado).`;

            await sock.sendMessage(deQuem, { text: legenda }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarGoku };