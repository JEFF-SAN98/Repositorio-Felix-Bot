// comando/togif.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const sharp = require('sharp');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const pastaTmp = path.join(process.cwd(), 'temp');

async function processarTogif(sock, msg) {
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

        if (cmd === 'togif' || cmd === 'gif') {
            const mensagemCitada = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const tipoCitado = mensagemCitada ? Object.keys(mensagemCitada)[0] : null;

            const ehVideoDireto = tipoMensagem === 'videoMessage';
            const ehStickerDireto = tipoMensagem === 'stickerMessage';

            const ehVideoCitado = tipoCitado === 'videoMessage';
            const ehStickerCitado = tipoCitado === 'stickerMessage';

            if (!ehVideoDireto && !ehStickerDireto && !ehVideoCitado && !ehStickerCitado) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Envie um **vídeo** ou **figurinha** com a legenda *${prefixoBot}${cmd}* ou responda a eles com o comando!` 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '🎞️', key: msg.key } });

            // Monta o objeto de mensagem estruturado corretamente para o Baileys conseguir processar
            let msgParaBaixar = msg;
            if (ehVideoCitado || ehStickerCitado) {
                msgParaBaixar = {
                    key: {
                        remoteJid: deQuem,
                        id: msg.message.extendedTextMessage.contextInfo.stanzaId,
                        participant: msg.message.extendedTextMessage.contextInfo.participant
                    },
                    message: mensagemCitada
                };
            }

            const isSticker = tipoMensagem === 'stickerMessage' || tipoCitado === 'stickerMessage';
            const idSessao = Date.now();
            const arquivoTempSaida = path.join(pastaTmp, `saida_${idSessao}.mp4`);
            let arquivoTempEntrada = '';
            let comandoFFmpeg = '';

            try {
                // Força o download utilizando o reuploadRequest do socket para renegociar o link caso necessário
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

                if (isSticker) {
                    // O Sharp converte o webp animado diretamente para GIF limpo, que o FFmpeg processa sem erros
                    arquivoTempEntrada = path.join(pastaTmp, `entrada_${idSessao}.gif`);
                    await sharp(buffer, { animated: true })
                        .toFormat('gif')
                        .toFile(arquivoTempEntrada);
                } else {
                    arquivoTempEntrada = path.join(pastaTmp, `entrada_${idSessao}.mp4`);
                    fs.writeFileSync(arquivoTempEntrada, buffer);
                }

            } catch (errDownload) {
                console.error("Erro de Download ou processamento Sharp:", errDownload);
                return await sock.sendMessage(deQuem, { 
                    text: '❌ Ocorreu um erro ao processar essa mídia. Tente enviar o arquivo novamente.' 
                }, { quoted: msg });
            }

            // Comando FFmpeg universal ultra-otimizado para velocidade máxima (-preset ultrafast)
            comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${arquivoTempEntrada}" -preset ultrafast -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -loop 0 "${arquivoTempSaida}"`;

            exec(comandoFFmpeg, async (erro, stdout, stderr) => {
                try { if (fs.existsSync(arquivoTempEntrada)) fs.unlinkSync(arquivoTempEntrada); } catch(e){}

                if (erro) {
                    console.error("Erro no FFmpeg ao gerar GIF:", stderr || erro);
                    try { if (fs.existsSync(arquivoTempSaida)) fs.unlinkSync(arquivoTempSaida); } catch(e){}
                    return await sock.sendMessage(deQuem, { text: '❌ Erro ao converter a mídia para GIF.' }, { quoted: msg });
                }

                await sock.sendMessage(deQuem, {
                    video: { url: arquivoTempSaida },
                    mimetype: 'video/mp4',
                    gifPlayback: true,
                    caption: '🎞️ *Aqui está o seu GIF convertido!*'
                }, { quoted: msg });

                setTimeout(() => {
                    try { if (fs.existsSync(arquivoTempSaida)) fs.unlinkSync(arquivoTempSaida); } catch(e){}
                }, 5000);
            });
        }
    } catch (erro) {
        console.error("Erro no comando togif:", erro);
    }
}

module.exports = { processarTogif };