// comando/chute.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

const FRASES_CHUTE = [
    "deu uma voadora de dois pés com direito a mortal carpado!",
    "aplicou um chute estilo voadora do 4x4 que mandou o alvo direto pra lua!",
    "tentou dar um chute ninja, mas escorregou na casca de banana e caiu sentado.",
    "mandou um chute voador digno de torneio de artes marciais!"
];

async function processarChute(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'chute') {
            let autor = msg.key.participant || msg.participant || msg.key.remoteJid;
            let alvo = null;

            const contexto = msg.message.extendedTextMessage?.contextInfo;
            if (contexto?.participant) alvo = contexto.participant;
            if (contexto?.mentionedJid?.length > 0) alvo = contexto.mentionedJid[0];

            if (!alvo) {
                await sock.sendMessage(deQuem, { text: "⚠️ Marque alguém ou responda a mensagem de quem você quer chutar!" }, { quoted: msg });
                return;
            }

            const acao = FRASES_CHUTE[Math.floor(Math.random() * FRASES_CHUTE.length)];
            const textoMensagem = `🥋 **VOADORA NO ALVO** 🥋\n\n@${autor.split('@')[0]} ${acao} em @${alvo.split('@')[0]}! 💥`;

            await sock.sendMessage(deQuem, { text: textoMensagem, mentions: [autor, alvo] }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarChute };