// comando/menu.play.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo menu.play.mp3 em segundo plano...");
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

async function processarComandos(sock, msg, comandoRecebido) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;

       if (deQuem === 'status@broadcast') return;

        const prefixoBot = dadosPrefixo.prefixo;

        // Determina o comando independentemente de ter vindo de texto livre ou de clique de botão
        let comando = '';
        if (comandoRecebido) {
            comando = comandoRecebido.replace(prefixoBot, '').trim().toLowerCase();
        } else {
            const tipoMensagem = Object.keys(msg.message)[0];
            const textoRecebido = msg.message.conversation || 
                                  msg.message[tipoMensagem]?.text || 
                                  msg.message[tipoMensagem]?.caption || '';

            if (!textoRecebido.startsWith(prefixoBot)) return;
            const corpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
            comando = corpoComando.shift().toLowerCase();
        }

        const nomeUsuario = msg.pushName || 'Guerreiro';

        // 💿 Comando acionador: menuplay / mply / menu.play
        if (comando === 'menuplay' || comando === 'mply' || comando === 'menu.play') {
            
            await sock.sendMessage(deQuem, {
                react: { text: '💿', key: msg.key }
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

            // Áudios exclusivos para este menu
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'menu.play.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'menu.play.opus');

            const textoMenu = `🏮═════  ${dadosDono.nomeBot}  ═════🏮
┃ 👋 ${saudacao}, ${nomeUsuario}!
┃ 🕒 Hora: ${horaBrasil}
┣━━━━━━━━━━━━━━━━━━━━━━
┃   *🎶LISTA MENU🎶*
┣━━━━━━━━━━━━━━━━━━━━━━
┃🎥 VIDEO: ${prefixoBot}play4
┃🎧 MUSICA: ${prefixoBot}play
┃🎧 MUSICA: ${prefixoBot}play1
╚══════════ ⏭️▶️⏮️ ═══════╝`;

            // 1. Envia o áudio em segundo plano (se existir)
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

            // 2. Sistema Dinâmico de Mídias (Prioriza Imagens)
            const pastaFotos = caminhosMidia.fotos;
            const pastaGifs = caminhosMidia.gifs;

            const arquivoJpg = path.join(pastaFotos, 'menu.play.jpg');
            const arquivoJpeg = path.join(pastaFotos, 'menu.play.jpeg');
            const arquivoPng = path.join(pastaFotos, 'menu.play.png');

            const arquivoGif = path.join(pastaGifs, 'menu.play.gif'); 
            const arquivoGifOtimizado = path.join(pastaGifs, 'menu.play_otimizado.mp4');
            const arquivoMp4 = path.join(pastaGifs, 'menu.play.mp4');

            // Checagem de Fotos primeiro
            if (fs.existsSync(arquivoJpg)) {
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
            } else if (fs.existsSync(arquivoGif)) {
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
            } else {
                await sock.sendMessage(deQuem, { text: textoMenu });
            }
        }

    } catch (erro) {
        console.error("Erro ao processar o menu.play:", erro);
    }
}

module.exports = { processarComandos };