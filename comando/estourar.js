// comando/estourar.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const caminhoFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe');
const pastaTmp = path.join(process.cwd(), 'temp');

async function processarEstourar(sock, msg) {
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

        if (cmd === 'estourar' || cmd === 'deepfry' || cmd === 'fried') {
            const mensagemCitada = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const tipoCitado = mensagemCitada ? Object.keys(mensagemCitada)[0] : null;

            const ehAudioDireto = tipoMensagem === 'audioMessage';
            const ehAudioCitado = tipoCitado === 'audioMessage';

            if (!ehAudioDireto && !ehAudioCitado) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Envie ou responda a um **áudio ou nota de voz** com o comando *${prefixoBot}${cmd}* para estourar o som!` 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '💥', key: msg.key } });

            let msgParaBaixar = msg;
            if (ehAudioCitado) {
                msgParaBaixar = {
                    key: {
                        remoteJid: deQuem,
                        id: msg.message.extendedTextMessage.contextInfo.stanzaId,
                        participant: msg.message.extendedTextMessage.contextInfo.participant
                    },
                    message: mensagemCitada
                };
            }

            if (!fs.existsSync(pastaTmp)) {
                fs.mkdirSync(pastaTmp, { recursive: true });
            }

            const idSessao = Date.now();
            const arquivoEntrada = path.join(pastaTmp, `input_audio_${idSessao}.ogg`);
            const arquivoSaida = path.join(pastaTmp, `output_audio_${idSessao}.ogg`);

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
                    throw new Error("Buffer de áudio vazio.");
                }

                fs.writeFileSync(arquivoEntrada, buffer);

                // Saída configurada em .ogg com codec libopus e bitrate otimizado para Android, iOS e PC
                const comandoFFmpeg = `"${caminhoFFmpeg}" -y -i "${arquivoEntrada}" -af "volume=25.0,bass=g=30,treble=g=20" -c:a libopus -b:a 64k "${arquivoSaida}"`;

                await new Promise((resolve, reject) => {
                    exec(comandoFFmpeg, (erro, stdout, stderr) => {
                        if (erro) reject(stderr || erro);
                        else resolve(stdout);
                    });
                });

                if (!fs.existsSync(arquivoSaida)) {
                    throw new Error("Áudio estourado não foi gerado.");
                }

                const audioBuffer = fs.readFileSync(arquivoSaida);

                await sock.sendMessage(deQuem, {
                    audio: audioBuffer,
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true
                }, { quoted: msg });

                await sock.sendMessage(deQuem, { react: { text: '✅', key: msg.key } });

            } catch (err) {
                console.error("Erro ao estourar áudio:", err);
                await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
            } finally {
                try { if (fs.existsSync(arquivoEntrada)) fs.unlinkSync(arquivoEntrada); } catch(e){}
                setTimeout(() => {
                    try { if (fs.existsSync(arquivoSaida)) fs.unlinkSync(arquivoSaida); } catch(e){}
                }, 5000);
            }
        }
    } catch (erro) {
        console.error("Erro no comando estourar áudio:", erro);
    }
}

module.exports = { processarEstourar };