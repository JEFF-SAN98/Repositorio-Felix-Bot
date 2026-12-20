// comando/cu.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const pastaTmp = path.join(process.cwd(), 'temp');

const pastaAudios = path.join(process.cwd(), 'caminho', 'audios');
const pastaGifs = path.join(process.cwd(), 'caminho', 'gifs');

async function processarcu(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'cu' || cmd === 'c') {
            const videoKaioken = path.join(pastaGifs, 'cu.gif');
            const audioKaioken = path.join(pastaAudios, 'cu.opus');
            const gifPronto = path.join(pastaTmp, 'cu.mp4');

            if (!fs.existsSync(videoKaioken) || !fs.existsSync(audioKaioken)) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Certifique-se de que os arquivos existem nos caminhos:\n\n📁 ${videoKaioken}\n📁 ${audioKaioken}` 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '😡', key: msg.key } });

            const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${videoKaioken}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${gifPronto}"`;

            exec(comandoFFmpeg, async (erro) => {
                if (erro) {
                    console.error("Erro no FFmpeg:", erro);
                    return await sock.sendMessage(deQuem, { text: '❌ Erro do FFmpeg ao renderizar o arquivo.' });
                }

                await sock.sendMessage(deQuem, {
                    video: { url: gifPronto },
                    mimetype: 'video/mp4',
                    gifPlayback: true, 
                    caption: '🔴 *CU!!!*'
                }, { quoted: msg });

                await sock.sendMessage(deQuem, {
                    audio: { url: audioKaioken },
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true 
                });

                setTimeout(() => {
                    try { fs.unlinkSync(gifPronto); } catch(e){}
                }, 5000);
            });
        }
    } catch (erro) {
        console.error("Erro no comando cu:", erro);
    }
}

module.exports = { processarcu };