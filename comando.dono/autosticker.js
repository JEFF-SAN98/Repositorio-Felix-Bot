// comando/autosticker.js
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');

// Sistemas de controle e configurações do seu bot
const { estaAtivo, definirStatus } = require('../configure/gerenciadorSistemas.js');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Configura o FFmpeg local na pasta bin da raiz
const caminhoFFmpeg = path.join(__dirname, '..', 'bin', 'ffmpeg.exe');
process.env.FFMPEG_PATH = caminhoFFmpeg;
ffmpeg.setFfmpegPath(caminhoFFmpeg);

module.exports = {
    nome: ['autosticker'],

    async exec(sock, msg) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const sender = msg.key.participant || from;
            const type = Object.keys(msg.message)[0];
            if (!type) return;

            const body = (type === 'conversation') ? msg.message.conversation :
                (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text :
                    (type === 'imageMessage') ? msg.message.imageMessage?.caption :
                        (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

            const textoSeguro = body ? body.toString() : '';
            const prefixo = dadosPrefixo.prefixo;
            const textoLimpo = textoSeguro.trim();

            // 1. COMANDO DE CONFIGURAÇÃO (Restrito ao Dono, por chat, com verificação de status)
            if (textoLimpo.startsWith(prefixo)) {
                const [comando, opcao] = textoLimpo.slice(prefixo.length).trim().split(/ +/);

                if (comando.toLowerCase() === 'autosticker') {
                    const idDonoConfig = dadosDono.idDono
                        ? dadosDono.idDono.replace(/\D/g, '')
                        : '';

                    const senderCompletoLimpo = sender.split('@')[0].split(':')[0];

                    const ehDono = msg.key.fromMe === true ||
                        Boolean(idDonoConfig && senderCompletoLimpo === idDonoConfig);

                    if (!ehDono) {
                        return await sock.sendMessage(from, { text: '❌ *Apenas o dono do bot* pode ligar ou desligar este recurso!' }, { quoted: msg });
                    }

                    if (opcao === '1') {
                        definirStatus(from, 'autosticker', 1);
                        return await sock.sendMessage(from, { text: '🟢 *AutoSticker ativado* com sucesso neste chat pelo Dono!' }, { quoted: msg });
                    } else if (opcao === '0') {
                        definirStatus(from, 'autosticker', 0);
                        return await sock.sendMessage(from, { text: '🔴 *AutoSticker desativado* com sucesso neste chat pelo Dono!' }, { quoted: msg });
                    } else {
                        const status = estaAtivo(from, 'autosticker') ? '🟢 ATIVADO (1)' : '🔴 DESATIVADO (0)';
                        return await sock.sendMessage(from, {
                            text: `⚙️ *Status do AutoSticker neste chat:* ${status}\n\n*Uso (Apenas Dono):*\n• *${prefixo}autosticker 1* (Ligar)\n• *${prefixo}autosticker 0* (Desligar)`
                        }, { quoted: msg });
                    }
                }
            }

            // 2. VERIFICA SE O AUTOSTICKER ESTÁ ATIVO NESTE CHAT ESPECÍFICO (Não global)
            if (!estaAtivo(from, 'autosticker')) return;

            const eMidia = type === 'imageMessage' || type === 'videoMessage';
            if (!eMidia) return;

            const tipoMidia = type;

            if (tipoMidia === 'videoMessage') {
                const dadosVideo = msg.message.videoMessage;
                const segundos = dadosVideo.seconds || 0;
                if (segundos > 60) return;
            }

            const timestamp = Date.now();
            const arquivoTemporarioEntrada = path.join(__dirname, `autosticker_in_${timestamp}.${tipoMidia === 'imageMessage' ? 'jpg' : 'mp4'}`);
            const arquivoTemporarioSaida = path.join(__dirname, `autosticker_out_${timestamp}.webp`);

            try {
                const stream = await downloadContentFromMessage(msg.message[tipoMidia], tipoMidia.replace('Message', ''));
                let buffer = Buffer.from([]);
                for await (const chunk of stream) {
                    buffer = Buffer.concat([buffer, chunk]);
                }

                if (!buffer || buffer.length < 50) return;

                fs.writeFileSync(arquivoTemporarioEntrada, buffer);

                // 🚀 Conversão direta para WebP otimizado para figurinha via FFmpeg puro
                await new Promise((resolve, reject) => {
                    let ffmpegProcess = ffmpeg(arquivoTemporarioEntrada);

                    if (tipoMidia === 'imageMessage') {
                        ffmpegProcess
                            .outputOptions([
                                '-vcodec libwebp',
                                '-vf', "scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000",
                                '-q:v 60'
                            ])
                            .save(arquivoTemporarioSaida);
                    } else {
                        ffmpegProcess
                            .inputOptions('-ss 00:00:00')
                            .duration(6)
                            .outputOptions([
                                '-vcodec libwebp',
                                '-vf', "scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000",
                                '-loop 0',
                                '-ss 00:00:00',
                                '-t 6',
                                '-preset default',
                                '-an',
                                '-vsync 0'
                            ])
                            .save(arquivoTemporarioSaida);
                    }

                    ffmpegProcess
                        .on('end', () => resolve())
                        .on('error', (err) => reject(err));
                });

                if (!fs.existsSync(arquivoTemporarioSaida)) {
                    throw new Error('Falha ao gerar o ficheiro WebP no FFmpeg.');
                }

                const bufferFigurinha = fs.readFileSync(arquivoTemporarioSaida);

                // Limpa os ficheiros temporários
                if (fs.existsSync(arquivoTemporarioEntrada)) fs.unlinkSync(arquivoTemporarioEntrada);
                if (fs.existsSync(arquivoTemporarioSaida)) fs.unlinkSync(arquivoTemporarioSaida);

                await sock.sendMessage(from, {
                    sticker: bufferFigurinha,
                    mimetype: 'image/webp'
                }, { quoted: msg });

            } catch (erroInterno) {
                console.error('[Erro AutoSticker Processamento]:', erroInterno.message);
                if (fs.existsSync(arquivoTemporarioEntrada)) fs.unlinkSync(arquivoTemporarioEntrada);
                if (fs.existsSync(arquivoTemporarioSaida)) fs.unlinkSync(arquivoTemporarioSaida);
            }

        } catch (erroGlobal) {
            // Silencia erros globais
        }
    }
};