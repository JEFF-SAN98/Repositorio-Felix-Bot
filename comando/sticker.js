// comando/sticker.js
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const path = require('path');
const { execFile } = require('child_process');
const fs = require('fs');

// IMPORTAÇÕES OFICIAIS DO BOT
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

// Caminho oficial do FFmpeg local na pasta bin da raiz
const caminhoFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function obterContextInfo(msg) {
    if (!msg || !msg.message) return null;
    const m = msg.message;
    return (
        m.extendedTextMessage?.contextInfo ||
        m.imageMessage?.contextInfo ||
        m.videoMessage?.contextInfo ||
        m.documentMessage?.contextInfo ||
        m.buttonsResponseMessage?.contextInfo ||
        m.templateButtonReplyMessage?.contextInfo ||
        null
    );
}

function limparArquivosTemp(arquivos) {
    for (const arq of arquivos) {
        if (arq && fs.existsSync(arq)) {
            try {
                fs.unlinkSync(arq);
            } catch (_) {}
        }
    }
}

function rodarFFmpeg(args) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(caminhoFFmpeg)) {
            return reject(new Error(`FFmpeg não encontrado em: ${caminhoFFmpeg}`));
        }

        execFile(caminhoFFmpeg, args, { windowsHide: true }, (err, stdout, stderr) => {
            if (err) {
                return reject(new Error(stderr || err.message));
            }
            resolve({ stdout, stderr });
        });
    });
}

module.exports = {
    nome: ['sticker', 's'],

    async exec(sock, msg) {
        if (!msg || !msg.message) return;

        const from = msg.key.remoteJid;
        const type = Object.keys(msg.message)[0];
        if (!type) return;

        const body = (type === 'conversation') ? msg.message.conversation :
                     (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text :
                     (type === 'imageMessage') ? msg.message.imageMessage?.caption :
                     (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

        const textoSeguro = body ? body.toString() : '';
        const prefixo = dadosPrefixo.prefixo || '/';
        const textoLimpo = textoSeguro.toLowerCase().trim();

        if (textoLimpo !== `${prefixo}s` && textoLimpo !== `${prefixo}sticker`) return;

        const eMidiaDireta = type === 'imageMessage' || type === 'videoMessage';
        const contextInfo = obterContextInfo(msg);
        const quoted = contextInfo?.quotedMessage;
        const eMarcado = Boolean(quoted && (quoted.imageMessage || quoted.videoMessage));

        if (!eMidiaDireta && !eMarcado) {
            return await sock.sendMessage(from, {
                text: `❌ Envie ou marque uma imagem ou vídeo/GIF curto com o comando *${prefixo}sticker* ou *${prefixo}s*`
            }, { quoted: msg });
        }

        const mensagemComMidia = eMidiaDireta ? msg.message : quoted;
        const tipoMidia = mensagemComMidia.imageMessage ? 'imageMessage' : 'videoMessage';

        if (tipoMidia === 'videoMessage') {
            const dadosVideo = mensagemComMidia.videoMessage;
            const segundos = dadosVideo.seconds || 0;

            if (segundos > 300) {
                return await sock.sendMessage(from, {
                    text: `⚠️ Este vídeo é longo demais (${Math.round(segundos / 60)} minutos)! Envie um vídeo de no máximo *5 minutos* para eu fazer a figurinha.`
                }, { quoted: msg });
            }
        }

        const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const extEntrada = tipoMidia === 'imageMessage' ? 'img' : 'mp4';
        const arquivoEntrada = path.join(__dirname, `temp_in_${stamp}.${extEntrada}`);
        const arquivoSaidaWebp = path.join(__dirname, `temp_out_${stamp}.webp`);

        try {
            await sock.sendMessage(from, {
                text: '⏳ Processando sua figurinha (estática/animada), aguarde...'
            }, { quoted: msg });

            const stream = await downloadContentFromMessage(
                mensagemComMidia[tipoMidia],
                tipoMidia.replace('Message', '')
            );

            const chunks = [];
            for await (const chunk of stream) {
                if (chunk) chunks.push(chunk);
            }

            const bufferEntrada = Buffer.concat(chunks);
            if (!bufferEntrada || bufferEntrada.length < 100) {
                throw new Error('Download da mídia retornou vazio ou incompleto.');
            }

            fs.writeFileSync(arquivoEntrada, bufferEntrada);

            if (tipoMidia === 'imageMessage') {
                await rodarFFmpeg([
                    '-y',
                    '-i', arquivoEntrada,
                    '-vf', 'scale=400:400:force_original_aspect_ratio=increase,crop=400:400,setsar=1,format=rgba',
                    '-c:v', 'libwebp',
                    '-quality', '75',
                    '-compression_level', '4',
                    '-loop', '0',
                    arquivoSaidaWebp
                ]);
            } else {
                await rodarFFmpeg([
                    '-y',
                    '-ss', '00:00:00',
                    '-t', '6',
                    '-i', arquivoEntrada,
                    '-vf', 'fps=12,scale=400:400:force_original_aspect_ratio=increase,crop=400:400,setsar=1,format=rgba',
                    '-c:v', 'libwebp',
                    '-quality', '60',
                    '-compression_level', '4',
                    '-loop', '0',
                    '-preset', 'default',
                    '-an',
                    arquivoSaidaWebp
                ]);
            }

            if (!fs.existsSync(arquivoSaidaWebp)) {
                throw new Error('FFmpeg não gerou o arquivo .webp de saída.');
            }

            const bufferFigurinha = fs.readFileSync(arquivoSaidaWebp);
            limparArquivosTemp([arquivoEntrada, arquivoSaidaWebp]);

            if (!bufferFigurinha || bufferFigurinha.length < 100) {
                throw new Error('Buffer final do .webp ficou vazio.');
            }

            await sock.sendMessage(from, {
                sticker: bufferFigurinha,
                mimetype: 'image/webp'
            }, { quoted: msg });

        } catch (erro) {
            console.error('Erro ao criar sticker:', erro);
            registrarErro(erro, 'sticker');
            limparArquivosTemp([arquivoEntrada, arquivoSaidaWebp]);

            await sock.sendMessage(from, {
                text: `❌ Ocorreu um erro ao tentar gerar a figurinha no ${dadosDono.nomeBot}.`
            }, { quoted: msg });
        }
    }
};