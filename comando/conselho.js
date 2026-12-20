// comando/conselho.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

const CONSELHOS = [
    "Se a vida te der lemons, faça uma limonada... e jogue nos olhos dos seus inimigos.",
    "Nunca adie para amanhã o que você pode deixar de fazer para sempre.",
    "Se o trabalho dignifica o homem, deixe que os dignificados trabalhem e vá dormir.",
    "Dê um peixe a um homem e ele comerá por um dia. Ensiná-lo a pescar e ele vai encher o saco todo fim de semana.",
    "O NÃO você já tem, agora vá atrás da humilhação!",
    "Se persistir o erro, mude de tática e coloque a culpa no amiguinho."
];

async function processarConselho(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'conselho') {
            const conselhoAleatorio = CONSELHOS[Math.floor(Math.random() * CONSELHOS.length)];
            const legenda = `💡 **CONSELHO DO GOKU BOT** 💡\n\n"${conselhoAleatorio}"`;

            await sock.sendMessage(deQuem, { text: legenda }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarConselho };