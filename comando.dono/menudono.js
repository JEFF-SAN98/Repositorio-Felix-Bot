// comando/menudono.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js'); 

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo menudono.mp3 em segundo plano pela primeira vez...");
    exec(`"${caminhoFFmpegExe}" -y -i "${entrada}" -c:a libopus -b:a 64k -vbr on "${saida}"`, async (err) => {
        if (err) return console.error("[FFmpeg Audio Erro]:", err.message);
        await sock.sendMessage(deQuem, { 
            audio: fs.readFileSync(saida), 
            mimetype: 'audio/ogg; codecs=opus', 
            ptt: true 
        }, { quoted: msg });
    });
}

function converterGifEEnviar(caminhoGif, caminhoMp4Convertido, sock, deQuem, textoMenu) {
    console.log("[FFmpeg] Otimizando GIF pesado para MP4 leve...");
    const comandoFFmpeg = `"${caminhoFFmpegExe}" -y -i "${caminhoGif}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${caminhoMp4Convertido}"`;

    exec(comandoFFmpeg, async (err) => {
        if (err) {
            console.error("[FFmpeg GIF Erro]:", err.message);
            return sock.sendMessage(deQuem, { video: { url: caminhoGif }, gifPlayback: true, caption: textoMenu });
        }
        await sock.sendMessage(deQuem, { 
            video: { url: caminhoMp4Convertido }, 
            gifPlayback: true, 
            caption: textoMenu 
        });
    });
}

async function processarComandos(sock, msg) {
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

        if (!textoRecebido.startsWith(prefixoBot)) return;

        const corpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const comando = corpoComando.shift().toLowerCase();

        const nomeUsuario = msg.pushName || 'Guerreiro';

        // 👑 Comando: menudono / mdono
        if (comando === 'menudono' || comando === 'mdono' || comando === 'comasfgndos') {
            
            await sock.sendMessage(deQuem, {
                react: { text: '👑', key: msg.key }
            });

            const agora = new Date();
            const horaBrasil = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
            const horaInt = parseInt(horaBrasil.split(':')[0]);
            
            let saudacao = '🌙 Boa noite';
            if (horaInt >= 5 && horaInt < 12) {
                saudacao = '☀️ Bom dia';
            } else if (horaInt >= 12 && horaInt < 18) {
                saudacao = '🌤️ Boa tarde';
            }

            // Definição dos áudios
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'menudono.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'menudono.opus');

            const textoMenu = `🏮═════  ${dadosDono.nomeBot}  ═════🏮
┃ 👋 ${saudacao}, ${nomeUsuario}!
┃ 🕒 Hora: ${horaBrasil}
┣━━━━━━━━━━━━━━━━━━━━━━
┃   *👑 MENU DO DONO & SISTEMA*
┣━━━━━━━━━━━━━━━━━━━━━━
┃👑 PROMOVERB: ${prefixoBot}promoverb
┃👑 REBAIXARB: ${prefixoBot}rebaixarb
┃⚡ KAIWOKEN: ${prefixoBot}kaioken
┃🆔 ID USUÁRIO: ${prefixoBot}id
┃🖼️ ID FIGURINHA: ${prefixoBot}idf
┃🔄 ATUALIZAR: ${prefixoBot}atualizar
┃🔗 AUTOLINK: ${prefixoBot}autolink
┃🤖 AUTOSTICKER: ${prefixoBot}autosticker
┃🟢 BOT ON: ${prefixoBot}boton
┃🔴 BOT OFF: ${prefixoBot}botoff
┃🧹 LIMPAR: ${prefixoBot}limpar
┃🗑️ CLEAR GRUPO: ${prefixoBot}cleargrupo
┃🐉 GOKU: ${prefixoBot}goku
╚══════════ 👑👑👑 ═══════╝`;

            // 1. Envia o áudio em segundo plano
            if (fs.existsSync(caminhoAudioMp3)) {
                if (fs.existsSync(caminhoAudioOpus)) {
                    await sock.sendMessage(deQuem, { 
                        audio: fs.readFileSync(caminhoAudioOpus), 
                        mimetype: 'audio/ogg; codecs=opus', 
                        ptt: true 
                    }, { quoted: msg });
                } else {
                    converterEEnviarAudio(caminhoAudioMp3, caminhoAudioOpus, sock, deQuem, msg);
                }
            }

            // 2. Aponta para as pastas corretas (GIFs e Fotos)
            const pastaGifs = caminhosMidia.gifs;
            const pastaFotos = caminhosMidia.fotos;

            const arquivoGif = path.join(pastaGifs, 'menudono.gif');
            const arquivoGifOtimizado = path.join(pastaGifs, 'menudono_otimizado.mp4');
            const arquivoMp4 = path.join(pastaGifs, 'menudono.mp4');

            const arquivoJpg = path.join(pastaFotos, 'menudono.jpg');
            const arquivoJpeg = path.join(pastaFotos, 'menudono.jpeg');
            const arquivoPng = path.join(pastaFotos, 'menudono.png');

            if (fs.existsSync(arquivoGif)) {
                if (fs.existsSync(arquivoGifOtimizado)) {
                    await sock.sendMessage(deQuem, { 
                        video: { url: arquivoGifOtimizado }, 
                        gifPlayback: true, 
                        caption: textoMenu 
                    });
                } else {
                    converterGifEEnviar(arquivoGif, arquivoGifOtimizado, sock, deQuem, textoMenu);
                }
            } else if (fs.existsSync(arquivoMp4)) {
                await sock.sendMessage(deQuem, { 
                    video: { url: arquivoMp4 }, 
                    gifPlayback: true, 
                    caption: textoMenu 
                });
            } else if (fs.existsSync(arquivoJpg)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoJpg }, 
                    caption: textoMenu 
                });
            } else if (fs.existsSync(arquivoJpeg)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoJpeg }, 
                    caption: textoMenu 
                });
            } else if (fs.existsSync(arquivoPng)) {
                await sock.sendMessage(deQuem, { 
                    image: { url: arquivoPng }, 
                    caption: textoMenu 
                });
            } else {
                await sock.sendMessage(deQuem, { text: textoMenu });
            }
        }

    } catch (erro) {
        console.error("Erro ao processar comando menudono:", erro);
    }
}

module.exports = { processarComandos };