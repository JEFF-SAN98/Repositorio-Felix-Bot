// comando/kaioken.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');

const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const pastaTmp = path.join(process.cwd(), 'temp');

// Caminhos baseados na imagem IMG-20260704-WA0063.jpg
const pastaAudios = path.join(process.cwd(), 'caminho', 'audios');
const pastaGifs = path.join(process.cwd(), 'caminho', 'gifs');

async function processarKaioken(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'kaioken' || cmd === 'k') {
            // Extrai e limpa o ID de quem enviou o comando (remove letras e símbolos)
            const remetenteBruto = msg.key.participant || msg.key.remoteJid || '';
            const numeroRemetenteLimpo = remetenteBruto.split('@')[0].replace(/[^0-9]/g, '');

            // CORREÇÃO: Puxa o 'idDono' diretamente do dono.js e limpa deixando apenas o número puro
            const donoBruto = String(dadosDono?.idDono || '');
            const numeroDonoLimpo = donoBruto.split('@')[0].replace(/[^0-9]/g, '');

            // Compara os dois números limpos
            if (numeroRemetenteLimpo !== numeroDonoLimpo) {
                return await sock.sendMessage(deQuem, { text: '❌ Apenas o meu Dono pode usar o poder do Kaioken!' }, { quoted: msg });
            }

            // Alterado de .mp4 para .gif para buscar o arquivo correto na sua pasta
            const videoKaioken = path.join(pastaGifs, 'kaioken.gif');
            const audioKaioken = path.join(pastaAudios, 'kaioken.opus');
            const gifPronto = path.join(pastaTmp, 'kaioken_render.mp4');

            if (!fs.existsSync(videoKaioken) || !fs.existsSync(audioKaioken)) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Certifique-se de que os arquivos existem nos caminhos:\n\n📁 ${videoKaioken}\n📁 ${audioKaioken}` 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '😡', key: msg.key } });

            // O FFmpeg converte o .gif original em um MP4 H.264 compatível, corrigindo dimensões ímpares se houver
            const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${videoKaioken}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${gifPronto}"`;

            exec(comandoFFmpeg, async (erro) => {
                if (erro) {
                    console.error("Erro no FFmpeg:", erro);
                    return await sock.sendMessage(deQuem, { text: '❌ Erro do FFmpeg ao renderizar o Kaioken.' });
                }

                // 1. Dispara o GIF com a legenda marcando o comando enviado
                await sock.sendMessage(deQuem, {
                    video: { url: gifPronto },
                    mimetype: 'video/mp4',
                    gifPlayback: true, 
                    caption: '🔴 *KAIOKEN!!!*'
                }, { quoted: msg });

                // 2. Dispara o áudio na sequência como nota de voz gravada
                await sock.sendMessage(deQuem, {
                    audio: { url: audioKaioken },
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true 
                });

                // Deleta apenas o cache temporário gerado na pasta temp após 5 segundos
                setTimeout(() => {
                    try { fs.unlinkSync(gifPronto); } catch(e){}
                }, 5000);
            });
        }
    } catch (erro) {
        console.error("Erro no comando kaioken:", erro);
    }
}

module.exports = { processarKaioken };