// comando/menu.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo menu.mp3 em segundo plano pela primeira vez...");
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

        if (comando === 'menu1' || comando === 'comandos1' || comando === 'help') {
            
            await sock.sendMessage(deQuem, { react: { text: '📜', key: msg.key } });

            const agora = new Date();
            const horaBrasil = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
            const horaInt = parseInt(horaBrasil.split(':')[0]);
            
            let saudacao = '🌙 Boa noite';
            if (horaInt >= 5 && horaInt < 12) saudacao = '☀️ Bom dia';
            else if (horaInt >= 12 && horaInt < 18) saudacao = '🌤️ Boa tarde';

            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'menu.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'menu.opus');

            const textoMenu = `🏮═════  ${dadosDono.nomeBot}  ═════🏮
┃ 👋 ${saudacao}, ${nomeUsuario}!
┃ 🕒 Hora: ${horaBrasil}
┣━━━━━━━━━━━━━━━━━━━━━━
┃   *📜LISTA MENU📜*
┣━━━━━━━━━━━━━━━━━━━━━━
┃💽 MENU-PLAY: ${prefixoBot}menuplay
┃🎮 MENU-JOGO: ${prefixoBot}mjgo
┃👑 MENU-DONO: ${prefixoBot}menudono
┃🍆 MENU +18: ${prefixoBot}menu18
┃🌸 PING: ${prefixoBot}ping┃
┃🌸 Visão Única: ${prefixoBot}av
┃🌸 Pinterest Puxar foto do Pinterest ${prefixoBot}pin
┃🌸 Figurinha com Som: ${prefixoBot}sa
┃🌸
┃🌸
┃🌸
┃🌸
┃🌸
┃🌸
╚══════════ 🐲🐉 ═══════╝`;

            if (fs.existsSync(caminhoAudioMp3)) {
                if (fs.existsSync(caminhoAudioOpus)) {
                    await sock.sendMessage(deQuem, { audio: fs.readFileSync(caminhoAudioOpus), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: msg });
                } else {
                    converterEEnviarAudio(caminhoAudioMp3, caminhoAudioOpus, sock, deQuem, msg);
                }
            }

            const pastaMidia = caminhosMidia.gifs;
            const arquivoGif = path.join(pastaMidia, 'menu.gif');
            const arquivoGifOtimizado = path.join(pastaMidia, 'menu_otimizado.mp4');

            if (fs.existsSync(arquivoGif)) {
                if (fs.existsSync(arquivoGifOtimizado)) {
                    await sock.sendMessage(deQuem, { video: { url: arquivoGifOtimizado }, gifPlayback: true, caption: textoMenu });
                } else {
                    converterGifEEnviar(arquivoGif, arquivoGifOtimizado, sock, deQuem, textoMenu);
                }
            } else {
                await sock.sendMessage(deQuem, { text: textoMenu });
            }
        }
    } catch (erro) {
        console.error("Erro ao processar comando menu:", erro);
    }
}

module.exports = { processarComandos };