// comando/gostoso.js
const path = require('path');
const fs = require('fs');
const Jimp = require('jimp-legacy');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const pastaFotos = path.join(process.cwd(), 'caminho', 'fotos');

function obterPorcentagemAleatoria() {
    return Math.floor(Math.random() * 100) + 1;
}

// Aplica um tom rosado/brilhante de beleza
async function aplicarEfeitoGostoso(bufferOuUrl) {
    try {
        const imagem = await Jimp.read(bufferOuUrl);
        imagem.resize(500, 500);
        imagem.color([{ apply: 'red', params: [20] }, { apply: 'lighten', params: [10] }]);
        return await imagem.getBufferAsync(Jimp.MIME_PNG);
    } catch (e) { return null; }
}

async function processarGostoso(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'gostoso') {
            let alvo = msg.key.participant || msg.participant || msg.key.remoteJid;
            const contexto = msg.message.extendedTextMessage?.contextInfo;
            if (contexto?.participant) alvo = contexto.participant;
            if (contexto?.mentionedJid?.length > 0) alvo = contexto.mentionedJid[0];

            let imagemBruta = null;
            try { imagemBruta = await sock.profilePictureUrl(alvo, 'image'); } 
            catch (e) { }

            const imagemParaEnviar = imagemBruta ? await aplicarEfeitoGostoso(imagemBruta) : null;
            const porc = obterPorcentagemAleatoria();
            const legenda = `🔥 TERMÔMETRO DA GOSTOSURA 🔥\n👤 Alvo: @${alvo.split('@')[0]}\n📊 Taxa de Ousadia: ${porc}%\n✨ Uma verdadeira obra de arte do caos!`;

            if (imagemParaEnviar) {
                await sock.sendMessage(deQuem, { image: imagemParaEnviar, caption: legenda, mentions: [alvo] }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { text: legenda, mentions: [alvo] }, { quoted: msg });
            }
        }
    } catch (e) { console.error(e); }
}
module.exports = { processarGostoso };