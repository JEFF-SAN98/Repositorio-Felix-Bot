// comando/menu.jogo.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo menu.jogo.mp3 em segundo plano...");
    exec(`"${caminhoFFmpegExe}" -y -i "${entrada}" -c:a libopus -b:a 64k -vbr on "${saida}"`, async (err) => {
        if (err) {
            console.error("[FFmpeg Audio Erro]:", err.message);
            registrarErro(err, 'menu.jogo.audio');
            return;
        }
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
            registrarErro(err, 'menu.jogo.gif');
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

        if (comando === 'mjgo' || comando === 'menujogo') {
            
            await sock.sendMessage(deQuem, { react: { text: '🎮', key: msg.key } });

            const agora = new Date();
            const horaBrasil = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
            const dataBrasil = agora.toLocaleDateString('pt-BR');
            const horaInt = parseInt(horaBrasil.split(':')[0]);
            
            let saudacao = '🌙 Boa noite';
            if (horaInt >= 5 && horaInt < 12) saudacao = '☀️ Bom dia';
            else if (horaInt >= 12 && horaInt < 18) saudacao = '🌤️ Boa tarde';

            // 1. Envia o áudio (PTT) em segundo plano
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'menu.jogo.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'menu.jogo.opus');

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

            // 2. Texto do Menu com os comandos existentes + mamada + suicidio
            const textoMenu = `🏮═════  ${dadosDono.nomeBot}  ═════🏮
┃ 👋 ${saudacao}, ${nomeUsuario}!
┃ ⭐ Data: ${dataBrasil}
┃ 🕒 Hora: ${horaBrasil}
┣━━━━━━━━━━━━━━━━━━━━━━
┃   *👾 LISTA DE JOGOS & DIVERSÃO*
┣━━━━━━━━━━━━━━━━━━━━━━
┃🏳️‍🌈 TESTE GAY: ${prefixoBot}gay
┃🐂 TESTE CORNO: ${prefixoBot}corno
┃🐃 RANK CORNO: ${prefixoBot}rankcorno
┃🐂 GADO: ${prefixoBot}gado
┃😎 GOSTOSO: ${prefixoBot}gostoso
┃✨ LINDO: ${prefixoBot}lindo
┃💍 CASAMENTO: ${prefixoBot}casar
┃👥 PERFIL CASAL: ${prefixoBot}casal
┃💔 DIVÓRCIO: ${prefixoBot}divorcio
┃🐍 TRAIÇÃO: ${prefixoBot}trair
┃🎮 JOKENPO: ${prefixoBot}ppt
┃❌ JOGO DA VELHA: ${prefixoBot}velha
┃💖 TINDER: ${prefixoBot}tinder
┃👤 PERFIL: ${prefixoBot}perfil
┃🏆 RANK MENSAGENS: ${prefixoBot}rank
┃👋 TAPA: ${prefixoBot}tapa
┃👊 SOCAR: ${prefixoBot}socar
┃🥋 CHUTE: ${prefixoBot}chute
┃🍆 XERECA: ${prefixoBot}xereca
┃🍑 CUZINHO: ${prefixoBot}cuzinho
┃💦 GOZADA: ${prefixoBot}gozada
┃🍌 GROSSO: ${prefixoBot}grosso
┃🔴 COMANDO CU: ${prefixoBot}cu
┃🔥 BUCETINHA: ${prefixoBot}xereca
┣━━━━━━━━━━━━━━━━━━━━━━
┃   *🎲 NOVOS JOGOS & INTERAÇÕES*
┣━━━━━━━━━━━━━━━━━━━━━━
┃🎯 CHANCE: ${prefixoBot}chance
┃🔫 ROLETA: ${prefixoBot}roleta
┃🪙 CARA OU COROA: ${prefixoBot}caraoucoroa
┃🎭 VERDADE/DESAFIO: ${prefixoBot}vod
┃💋 BEIJAR: ${prefixoBot}beijar
┃🤗 ABRAÇO: ${prefixoBot}abraco
┃🦷 MORDER: ${prefixoBot}morder
┃🍀 SORTE DO DIA: ${prefixoBot}sorte
┃💍 FIEL: ${prefixoBot}fiel
┃😤 CIUMENTO: ${prefixoBot}ciumento
┃🍻 BEBE: ${prefixoBot}bebe
┃💎 RICO: ${prefixoBot}rico
┃🪢 FORCA: ${prefixoBot}forca
┃🔮 ADIVINHA: ${prefixoBot}adivinha
┃🍆 MAMADA: ${prefixoBot}mamada
┃⚰️ SUICÍDIO: ${prefixoBot}suicidio
╚══════════ 🎮🕹️ ═══════╝`;

            // 3. Sistema Dinâmico de Mídia (GIF / Vídeo / Imagem)
            const pastaMidia = caminhosMidia.gifs;
            const pastaFotos = caminhosMidia.fotos;

            const arquivoGif = path.join(pastaMidia, 'menu.jogo.gif');
            const arquivoGifOtimizado = path.join(pastaMidia, 'menu.jogo_otimizado.mp4');
            const arquivoMp4 = path.join(pastaMidia, 'menu.jogo.mp4');
            const arquivoJpg = path.join(pastaFotos, 'menu.jogo.jpg');
            const arquivoPng = path.join(pastaFotos, 'menu.jogo.png');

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
        console.error("Erro ao processar o menu de jogos:", erro);
        registrarErro(erro, 'menu.jogo');
    }
}

module.exports = { processarComandos };