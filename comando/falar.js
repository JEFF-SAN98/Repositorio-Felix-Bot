// comando/falar.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const googleTTS = require('google-tts-api');
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarFalar(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        const comando = args.shift().toLowerCase();

        if (comando === 'falar') {
            const textoParaFalar = args.join(' ');
            if (!textoParaFalar) {
                await sock.sendMessage(deQuem, { text: "⚠️ Escreva alguma coisa para o bot falar! Exemplo: `/falar Olá grupo`" }, { quoted: msg });
                return;
            }

            // 1. Pega a URL do áudio em MP3 gerado pelo Google TTS
            const urlAudio = googleTTS.getAudioUrl(textoParaFalar, {
                lang: 'pt',
                slow: false,
                host: 'https://translate.google.com',
                timeout: 10000,
            });

            // Caminhos temporários
            const pastaTemp = path.join(process.cwd(), 'caminho', 'temp');
            if (!fs.existsSync(pastaTemp)) {
                fs.mkdirSync(pastaTemp, { recursive: true });
            }

            const arquivoMp3 = path.join(pastaTemp, `tts_${Date.now()}.mp3`);
            const arquivoOpus = path.join(pastaTemp, `tts_${Date.now()}.opus`);

            // 2. Baixa o MP3 da API do Google
            const response = await fetch(urlAudio);
            const buffer = await response.arrayBuffer();
            fs.writeFileSync(arquivoMp3, Buffer.from(buffer));

            // 3. Aponta diretamente para o executável do ffmpeg dentro da pasta bin/ do seu projeto
            const caminhoFfmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe');
            const comandoFfmpeg = `"${caminhoFfmpeg}" -i "${arquivoMp3}" -c:a libopus -b:a 64k -vbr on "${arquivoOpus}"`;

            exec(comandoFfmpeg, async (error) => {
                try {
                    if (error) {
                        console.error("Erro no FFmpeg ao converter áudio:", error);
                        await sock.sendMessage(deQuem, { text: "❌ Erro ao converter o áudio." }, { quoted: msg });
                        return;
                    }

                    // 4. Lê o arquivo Opus convertido e envia como mensagem de voz (PTT)
                    const audioBuffer = fs.readFileSync(arquivoOpus);
                    await sock.sendMessage(deQuem, {
                        audio: audioBuffer,
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true // Áudio de voz gravado rodando liso no celular
                    }, { quoted: msg });

                    // 5. Limpa os arquivos temporários
                    if (fs.existsSync(arquivoMp3)) fs.unlinkSync(arquivoMp3);
                    if (fs.existsSync(arquivoOpus)) fs.unlinkSync(arquivoOpus);

                } catch (errEnvio) {
                    console.error("Erro ao enviar áudio:", errEnvio);
                }
            });

        }
    } catch (e) { 
        console.error("Erro geral no comando falar:", e); 
    }
}

module.exports = { processarFalar };