// comando/gado.js
const path = require('path');
const fs = require('fs');
const Jimp = require('jimp-legacy');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const pastaFotos = path.join(process.cwd(), 'caminho', 'fotos');

function obterFotoLocalBackup() {
    if (!fs.existsSync(pastaFotos)) fs.mkdirSync(pastaFotos, { recursive: true });
    const extensoes = ['gado.png', 'gado.jpg', 'padrao.png', 'padrao.jpg'];
    for (const ext of extensoes) {
        const caminhoFoto = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoFoto)) return caminhoFoto;
    }
    const arquivos = fs.readdirSync(pastaFotos);
    const fotoEncontrada = arquivos.find(file => /\.(png|jpe?g|webp)$/i.test(file));
    return fotoEncontrada ? path.join(pastaFotos, fotoEncontrada) : null;
}

function obterPorcentagemAleatoria() {
    return Math.floor(Math.random() * 100) + 1;
}

// Aplica faixas em tons terrosos/amarelados de gado na foto
async function aplicarEfeitoGado(bufferOuUrl) {
    try {
        const imagem = await Jimp.read(bufferOuUrl);
        imagem.resize(500, 500);
        const cores = [
            { r: 139, g: 69, b: 19 },   // Marrom Sela
            { r: 205, g: 133, b: 63 }, // Marrom Claro
            { r: 244, g: 164, b: 96 }, // Areia
            { r: 210, g: 105, b: 30 }  // Chocolate
        ];
        const alturaFaixa = Math.ceil(500 / cores.length);
        imagem.scan(0, 0, 500, 500, function (x, y, idx) {
            const indexCor = Math.floor(y / alturaFaixa);
            const cor = cores[indexCor < cores.length ? indexCor : cores.length - 1];
            const alpha = 0.4;
            this.bitmap.data[idx + 0] = Math.round(this.bitmap.data[idx + 0] * (1 - alpha) + cor.r * alpha);
            this.bitmap.data[idx + 1] = Math.round(this.bitmap.data[idx + 1] * (1 - alpha) + cor.g * alpha);
            this.bitmap.data[idx + 2] = Math.round(this.bitmap.data[idx + 2] * (1 - alpha) + cor.b * alpha);
        });
        return await imagem.getBufferAsync(Jimp.MIME_PNG);
    } catch (e) {
        return null;
    }
}

const FRASES_GADO = [
    "Simp profissional! Manda PIX para any-girl do Instagram.",
    "Corre atrás de quem não quer nada com nada há 3 anos.",
    "Já foi promovido a capacho oficial do grupo!",
    "Vê uma foto com filtro e já bota 'Linda' nos comentários."
];

async function processarGado(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'gado') {
            let alvo = msg.key.participant || msg.participant || msg.key.remoteJid;
            const contexto = msg.message.extendedTextMessage?.contextInfo;
            if (contexto?.participant) alvo = contexto.participant;
            if (contexto?.mentionedJid?.length > 0) alvo = contexto.mentionedJid[0];

            let imagemBruta = null;
            try { imagemBruta = await sock.profilePictureUrl(alvo, 'image'); } 
            catch (e) { imagemBruta = obterFotoLocalBackup(); }

            const imagemParaEnviar = imagemBruta ? await aplicarEfeitoGado(imagemBruta) : null;
            const porc = obterPorcentagemAleatoria();
            const frase = FRASES_GADO[Math.floor(Math.random() * FRASES_GADO.length)];
            const legenda = `🐂 MEDIDOR DE GADO 🐂\n👤 Alvo: @${alvo.split('@')[0]}\n📊 Nível: ${porc}%\n💬 ${frase}`;

            if (imagemParaEnviar) {
                await sock.sendMessage(deQuem, { image: imagemParaEnviar, caption: legenda, mentions: [alvo] }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { text: legenda, mentions: [alvo] }, { quoted: msg });
            }
        }
    } catch (e) { console.error(e); }
}
module.exports = { processarGado };