// comando/socar.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

const FRASES_SOCAR = [
    "mandou um soco cruzado estilo Goku Black que estremeceu o chat!",
    "deixou o oponente vendo estrelas com um soco certeiro!",
    "tentou socar, mas o alvo desviou com classe e riu da cara dele.",
    "aplicou uma sequência de socos digna de anime!"
];

async function processarSocar(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'socar') {
            let autor = msg.key.participant || msg.participant || msg.key.remoteJid;
            let alvo = null;

            const contexto = msg.message.extendedTextMessage?.contextInfo;
            if (contexto?.participant) alvo = contexto.participant;
            if (contexto?.mentionedJid?.length > 0) alvo = contexto.mentionedJid[0];

            if (!alvo) {
                await sock.sendMessage(deQuem, { text: "⚠️ Marque alguém ou responda a mensagem de quem você quer socar!" }, { quoted: msg });
                return;
            }

            const acao = FRASES_SOCAR[Math.floor(Math.random() * FRASES_SOCAR.length)];
            const textoMensagem = `🥊 **HAKAI / SOCO PESADO** 🥊\n\n@${autor.split('@')[0]} ${acao} em @${alvo.split('@')[0]}! ⚡`;

            await sock.sendMessage(deQuem, { text: textoMensagem, mentions: [autor, alvo] }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarSocar };