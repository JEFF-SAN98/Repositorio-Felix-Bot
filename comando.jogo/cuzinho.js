// comando/tapa.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo cuzinho.mp3 em segundo plano pela primeira vez...");
    exec(`"${caminhoFFmpegExe}" -y -i "${entrada}" -c:a libopus -b:a 64k -vbr on "${saida}"`, async (err) => {
        if (err) return console.error("[FFmpeg Audio Erro]:", err.message);
        await sock.sendMessage(deQuem, { 
            audio: fs.readFileSync(saida), 
            mimetype: 'audio/ogg; codecs=opus', 
            ptt: true 
        }, { quoted: msg });
    });
}

function converterGifEEnviar(caminhoGif, caminhoMp4Convertido, sock, deQuem, legenda, mencoes, msg) {
    console.log("[FFmpeg] Otimizando GIF de tapa para MP4 leve...");
    const comandoFFmpeg = `"${caminhoFFmpegExe}" -y -i "${caminhoGif}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${caminhoMp4Convertido}"`;

    exec(comandoFFmpeg, async (err) => {
        if (err) {
            console.error("[FFmpeg GIF Erro]:", err.message);
            return sock.sendMessage(deQuem, { video: { url: caminhoGif }, gifPlayback: true, caption: legenda, mentions: mencoes }, { quoted: msg });
        }
        await sock.sendMessage(deQuem, { 
            video: { url: caminhoMp4Convertido }, 
            gifPlayback: true, 
            caption: legenda,
            mentions: mencoes
        }, { quoted: msg });
    });
}

async function processarTapa(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;

       if (deQuem === 'status@broadcast') return;

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        const textoLimpo = textoRecebido.trim();

        if (!textoLimpo.startsWith(prefixoBot)) return;

        const cuerpoComando = textoLimpo.slice(prefixoBot.length).trim().split(/ +/);
        const comando = cuerpoComando.shift().toLowerCase();

        if (['cuzinho', 'cuzn'].includes(comando)) {
            
            await sock.sendMessage(deQuem, {
                react: { text: '🍆', key: msg.key }
            });

            const quemMandou = msg.key.participant || msg.participant || msg.key.remoteJid;

            let alvo = null;
            const respostaContexto = msg.message[tipoMensagem]?.contextInfo || msg.message.extendedTextMessage?.contextInfo;

            if (respostaContexto?.participant) {
                alvo = respostaContexto.participant;
            }

            const mencionados = respostaContexto?.mentionedJid;
            if (mencionados && mencionados.length > 0) {
                alvo = mencionados[0];
            }

            if (!alvo) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Marque alguém ou responda a mensagem de quem você quer Destrói o cuzinho da(o) !` 
                }, { quoted: msg });
            }

            const legenda = `@${quemMandou.split('@')[0]} Destrói o cuzinho da(o) @${alvo.split('@')[0]}`;
            const listaMencoes = [quemMandou, alvo];

            // 1. Áudios na pasta configurada
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'cuzinho.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'cuzinho.opus');
            const caminhoAudioOgg = path.join(caminhosMidia.audios, 'cuzinho.ogg');

            if (fs.existsSync(caminhoAudioOpus)) {
                await sock.sendMessage(deQuem, { 
                    audio: fs.readFileSync(caminhoAudioOpus), 
                    mimetype: 'audio/ogg; codecs=opus', 
                    ptt: true 
                }, { quoted: msg });
            } else if (fs.existsSync(caminhoAudioOgg)) {
                await sock.sendMessage(deQuem, { 
                    audio: fs.readFileSync(caminhoAudioOgg), 
                    mimetype: 'audio/ogg; codecs=opus', 
                    ptt: true 
                }, { quoted: msg });
            } else if (fs.existsSync(caminhoAudioMp3)) {
                converterEEnviarAudio(caminhoAudioMp3, caminhoAudioOpus, sock, deQuem, msg);
            }

            // 2. Aponta para as mídias locais (GIFs e Fotos)
            const pastaGifs = caminhosMidia.gifs;
            const pastaFotos = caminhosMidia.fotos;

            const arquivoGif = path.join(pastaGifs, 'cuzinho.gif');
            const arquivoGifOtimizado = path.join(pastaGifs, 'cuzinho_otimizado.mp4');
            const arquivoMp4 = path.join(pastaGifs, 'cuzinho.mp4');

            const arquivoJpg = path.join(pastaFotos, 'cuzinho.jpg');
            const arquivoJpeg = path.join(pastaFotos, 'cuzinho.jpeg');
            const arquivoPng = path.join(pastaFotos, 'cuzinho.png');

            if (fs.existsSync(arquivoGif)) {
                if (fs.existsSync(arquivoGifOtimizado)) {
                    await sock.sendMessage(deQuem, { 
                        video: { url: arquivoGifOtimizado }, 
                        gifPlayback: true, 
                        caption: legenda,
                        mentions: listaMencoes
                    }, { quoted: msg });
                } else {
                    converterGifEEnviar(arquivoGif, arquivoGifOtimizado, sock, deQuem, legenda, listaMencoes, msg);
                }
            } else if (fs.existsSync(arquivoMp4)) {
                await sock.sendMessage(deQuem, { 
                    video: { url: arquivoMp4 }, 
                    gifPlayback: true, 
                    caption: legenda,
                    mentions: listaMencoes
                }, { quoted: msg });
            } else if (fs.existsSync(arquivoJpg)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoJpg }, 
                    caption: legenda,
                    mentions: listaMencoes
                }, { quoted: msg });
            } else if (fs.existsSync(arquivoJpeg)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoJpeg }, 
                    caption: legenda,
                    mentions: listaMencoes
                }, { quoted: msg });
            } else if (fs.existsSync(arquivoPng)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoPng }, 
                    caption: legenda,
                    mentions: listaMencoes
                }, { quoted: msg });
            } else {
                try {
                    const urlFoto = await sock.profilePictureUrl(alvo, 'image');
                    await sock.sendMessage(deQuem, { 
                        image: { url: urlFoto }, 
                        caption: legenda,
                        mentions: listaMencoes
                    }, { quoted: msg });
                } catch (e) {
                    await sock.sendMessage(deQuem, { 
                        text: legenda, 
                        mentions: listaMencoes 
                    }, { quoted: msg });
                }
            }
        }

    } catch (erro) {
        console.error("Erro no comando cuzinho:", erro);
    }
}

module.exports = { processarTapa };