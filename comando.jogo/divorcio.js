// comando/divorcio.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { obterCasamento, removerCasamento } = require('../configure/casamento.js');
const path = require('path');
const fs = require('fs');

async function processarDivorcio(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || msg.key.remoteJid;

        const textoRecebido = (
            msg.message.conversation || 
            msg.message.extendedTextMessage?.text || 
            msg.message.imageMessage?.caption || ''
        ).trim().toLowerCase();

        const prefixoBot = dadosPrefixo.prefixo;

        if (textoRecebido.startsWith(`${prefixoBot}divorcio`) || textoRecebido.startsWith(`${prefixoBot}divorciar`)) {
            const dadosCasamento = obterCasamento(remetente);

            if (!dadosCasamento) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Você não está casado(a) com ninguém no momento!` 
                }, { quoted: msg });
            }

            const exConjuge = dadosCasamento.conjuge;
            const p1 = remetente.split('@')[0];
            const p2 = exConjuge.split('@')[0]; 

            // Remove do banco de dados JSON
            removerCasamento(remetente);

            await sock.sendMessage(deQuem, { react: { text: '💔', key: msg.key } });

            const mensagemDivorcio = `🚨 *FIM DA LINHA! DIVÓRCIO NO GRUPO!* 🚨\n\n` +
                `💔 *@${p1}* assinou os papéis e acabou de se divorciar de *@${p2}*!\n\n` +
                `📢 *Aviso aos amigos e talaricos do grupo:* o caminho tá livre e a pista tá salgada de novo! Quem vai se arriscar primeiro? 😂🍻`;

            // 📸 1. Envia a Foto marcando o ex-cônjuge
            const caminhoFoto = path.join(__dirname, '../caminho/fotos/divorcio.jpeg');

            if (fs.existsSync(caminhoFoto)) {
                await sock.sendMessage(deQuem, {
                    image: fs.readFileSync(caminhoFoto),
                    caption: mensagemDivorcio,
                    mentions: [remetente, exConjuge]
                }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, {
                    text: mensagemDivorcio,
                    mentions: [remetente, exConjuge]
                }, { quoted: msg });
            }

            // 🎵 2. Envia o Áudio de Divórcio
            const caminhoAudio = path.join(__dirname, '../caminho/audios/divorcio.ogg');

            if (fs.existsSync(caminhoAudio)) {
                await sock.sendMessage(deQuem, {
                    audio: fs.readFileSync(caminhoAudio),
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true
                });
            }

            return;
        }
    } catch (erro) {
        console.error("Erro no comando Divórcio:", erro);
    }
}

module.exports = { processarDivorcio };