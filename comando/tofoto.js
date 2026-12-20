// comando/tofoto.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const sharp = require('sharp');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const pastaTmp = path.join(process.cwd(), 'temp');

async function processarTofoto(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        
        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.trim().slice(prefixoBot.length).split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'tofoto' || cmd === 'toimage' || cmd === 'foto') {
            const mensagemCitada = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const tipoCitado = mensagemCitada ? Object.keys(mensagemCitada)[0] : null;

            const ehStickerDireto = tipoMensagem === 'stickerMessage';
            const ehStickerCitado = tipoCitado === 'stickerMessage';

            if (!ehStickerDireto && !ehStickerCitado) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Envie ou responda a uma **figurinha** com o comando *${prefixoBot}${cmd}* para transformá-la em foto!` 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '🔄', key: msg.key } });

            let msgParaBaixar = msg;
            if (ehStickerCitado) {
                msgParaBaixar = {
                    key: {
                        remoteJid: deQuem,
                        id: msg.message.extendedTextMessage.contextInfo.stanzaId,
                        participant: msg.message.extendedTextMessage.contextInfo.participant
                    },
                    message: mensagemCitada
                };
            }

            const idSessao = Date.now();
            const arquivoTempEntrada = path.join(pastaTmp, `entrada_sticker_${idSessao}.webp`);
            const arquivoTempSaida = path.join(pastaTmp, `foto_${idSessao}.png`);

            try {
                const buffer = await downloadMediaMessage(
                    msgParaBaixar,
                    'buffer',
                    {},
                    { 
                        logger: { level: 'silent', child: () => ({ level: 'silent', trace: ()=>{}, debug: ()=>{}, info: ()=>{}, warn: ()=>{}, error: ()=>{} }) }, 
                        reuploadRequest: sock.updateMediaMessage 
                    }
                );

                if (!buffer || buffer.length === 0) {
                    throw new Error("Buffer retornado vazio.");
                }

                fs.writeFileSync(arquivoTempEntrada, buffer);

                let convertidoComSucesso = false;

                // Tenta converter direto pelo Sharp
                try {
                    await sharp(buffer)
                        .png()
                        .toFile(arquivoTempSaida);
                    convertidoComSucesso = true;
                } catch (errSharp) {
                    convertidoComSucesso = false;
                }

                // Se o Sharp falhar por causa da estrutura do webp, o FFmpeg faz o trabalho pesado de extrair o frame
                if (!convertidoComSucesso) {
                    const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${arquivoTempEntrada}" -vframes 1 "${arquivoTempSaida}"`;
                    await new Promise((resolve, reject) => {
                        exec(comandoFFmpeg, (erro, stdout, stderr) => {
                            if (erro) reject(stderr || erro);
                            else resolve(stdout);
                        });
                    });
                }

                if (!fs.existsSync(arquivoTempSaida)) {
                    throw new Error("Arquivo de saída não foi gerado.");
                }

                await sock.sendMessage(deQuem, {
                    image: { url: arquivoTempSaida },
                    caption: '📸 *Aqui está a sua foto em alta definição!*'
                }, { quoted: msg });

            } catch (err) {
                console.error("Erro ao converter figurinha para foto:", err);
                return await sock.sendMessage(deQuem, { text: '❌ Ocorreu um erro ao transformar esta figurinha em foto.' }, { quoted: msg });
            } finally {
                try { if (fs.existsSync(arquivoTempEntrada)) fs.unlinkSync(arquivoTempEntrada); } catch(e){}
                setTimeout(() => {
                    try { if (fs.existsSync(arquivoTempSaida)) fs.unlinkSync(arquivoTempSaida); } catch(e){}
                }, 5000);
            }
        }
    } catch (erro) {
        console.error("Erro no comando tofoto:", erro);
    }
}

module.exports = { processarTofoto };