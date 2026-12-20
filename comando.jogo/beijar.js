// comando.jogo/beijar.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

const FRASES_BEIJO = [
    'deu um beijo estalado que ecoou pelo grupo inteiro!',
    'mandou um beijo cinematográfico bem no estilo novela das nove!',
    'deu um beijo surpresa e deixou todo mundo comentando!',
    'roubou um beijo na maior cara de pau e saiu correndo!',
    'mandou um beijo carinhoso digno de respeito no grupo!'
];

function converterGifParaMp4Temp(caminhoGif, caminhoMp4Temp) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(caminhoFFmpegExe)) {
            return reject(new Error('ffmpeg.exe não encontrado em bin/ffmpeg.exe'));
        }

        const comandoFFmpeg = `"${caminhoFFmpegExe}" -y -i "${caminhoGif}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${caminhoMp4Temp}"`;

        exec(comandoFFmpeg, (err) => {
            if (err) {
                console.error('[FFmpeg GIF Erro]:', err.message);
                return reject(err);
            }
            resolve(caminhoMp4Temp);
        });
    });
}

async function enviarMidiaBeijar(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia.gifs;
    const arquivoGif = path.join(pastaMidia, 'beijar.gif');
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `beijar_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
    );

    if (fs.existsSync(arquivoGif)) {
        try {
            await converterGifParaMp4Temp(arquivoGif, arquivoMp4Temp);
            await sock.sendMessage(from, {
                video: { url: arquivoMp4Temp },
                gifPlayback: true,
                caption: texto,
                mentions
            }, { quoted: msg });
            return;
        } catch (erroMidia) {
            registrarErro(erroMidia, 'beijar.gif');
            try {
                await sock.sendMessage(from, {
                    video: { url: arquivoGif },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                }, { quoted: msg });
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'beijar.gif.fallback');
            }
        } finally {
            setTimeout(() => {
                try {
                    if (fs.existsSync(arquivoMp4Temp)) fs.unlinkSync(arquivoMp4Temp);
                } catch (_) {}
            }, 2000);
        }
    }

    await sock.sendMessage(from, {
        text: texto,
        mentions
    }, { quoted: msg });
}

function extrairAlvo(msg, isGrupo) {
    const m = msg.message || {};
    const contextInfo =
        m.extendedTextMessage?.contextInfo ||
        m.imageMessage?.contextInfo ||
        m.videoMessage?.contextInfo ||
        m.documentMessage?.contextInfo ||
        null;

    const mencionados = contextInfo?.mentionedJid;
    if (Array.isArray(mencionados) && mencionados.length > 0) {
        return mencionados[0];
    }

    if (contextInfo?.participant) {
        return contextInfo.participant;
    }

    if (!isGrupo) {
        return msg.key.remoteJid;
    }

    return null;
}

module.exports = {
    nome: ['beijar', 'beijo'],

    async exec(sock, msg, comandoRecebido) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const prefixo = dadosPrefixo.prefixo || '/';

            const tipoMsg = Object.keys(msg.message)[0];
            const textoBruto = comandoRecebido ||
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text ||
                msg.message[tipoMsg]?.text ||
                msg.message[tipoMsg]?.caption || '';

            const textoLimpo = textoBruto.toString().trim().toLowerCase();
            if (textoLimpo !== `${prefixo}beijar` && textoLimpo !== `${prefixo}beijo`) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            let alvo = extrairAlvo(msg, isGrupo);

            if (!alvo && isGrupo) {
                const metadata = await sock.groupMetadata(from);
                const candidatos = (metadata?.participants || [])
                    .map(p => p.id)
                    .filter(id => id && id !== remetente);

                if (candidatos.length > 0) {
                    alvo = candidatos[Math.floor(Math.random() * candidatos.length)];
                }
            }

            if (!alvo) {
                return await sock.sendMessage(from, {
                    text: `❌ Mencione ou responda alguém para usar *${prefixo}beijar*.`
                }, { quoted: msg });
            }

            const tagOrigem = `@${remetente.replace(/[^0-9]/g, '')}`;
            const tagAlvo = `@${alvo.replace(/[^0-9]/g, '')}`;
            const frase = FRASES_BEIJO[Math.floor(Math.random() * FRASES_BEIJO.length)];
            const intensidade = Math.floor(Math.random() * 101);

            const mentions = Array.from(new Set([remetente, alvo]));
            const resposta = `💋 *BEIJO — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `${tagOrigem} ${frase}\n` +
                             `🎯 *Alvo:* ${tagAlvo}\n` +
                             `🔥 *Química:* ${intensidade}%`;

            await enviarMidiaBeijar(sock, from, msg, resposta, mentions);
        } catch (erro) {
            console.error('Erro no comando beijar:', erro);
            registrarErro(erro, 'beijar');
        }
    }
};