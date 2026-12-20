// comando.jogo/morder.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

const FRASES_MORDER = [
    'deu uma mordida de surpresa bem no meio da resenha!',
    'mandou uma mordida feroz digna de bicho solto no grupo!',
    'deu uma mordida de brincadeira e saiu correndo igual o Flash!',
    'mordeu sem dó nem piedade no meio da conversa!',
    'deu uma mordida clássica que ninguém esperava!'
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

async function enviarMidiaMorder(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia.gifs;
    const arquivoGif = path.join(pastaMidia, 'morder.gif');
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `morder_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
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
            registrarErro(erroMidia, 'morder.gif');
            try {
                await sock.sendMessage(from, {
                    video: { url: arquivoGif },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                }, { quoted: msg });
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'morder.gif.fallback');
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
    nome: ['morder', 'mordida'],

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
            if (textoLimpo !== `${prefixo}morder` && textoLimpo !== `${prefixo}mordida`) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            let alvo = extrairAlvo(msg, isGrupo);
            let foiAleatorio = false;

            if (!alvo && isGrupo) {
                try {
                    const metadata = await sock.groupMetadata(from);
                    const candidatos = (metadata?.participants || [])
                        .map(p => p.id)
                        .filter(id => id && id !== remetente);

                    if (candidatos.length > 0) {
                        alvo = candidatos[Math.floor(Math.random() * candidatos.length)];
                        foiAleatorio = true;
                    }
                } catch (erroGrupo) {
                    registrarErro(erroGrupo, 'morder.metadata');
                }
            }

            const tagOrigem = `@${remetente.replace(/[^0-9]/g, '')}`;
            const frase = FRASES_MORDER[Math.floor(Math.random() * FRASES_MORDER.length)];
            const forca = Math.floor(Math.random() * 101);

            let linhaAlvo = '🎯 *Alvo:* alguém aleatório da resenha';
            const mentions = [remetente];

            if (alvo) {
                const tagAlvo = `@${alvo.replace(/[^0-9]/g, '')}`;
                linhaAlvo = foiAleatorio
                    ? `🎲 *Alvo sorteado:* ${tagAlvo}`
                    : `🎯 *Alvo:* ${tagAlvo}`;
                if (!mentions.includes(alvo)) mentions.push(alvo);
            }

            const resposta = `🦷 *MORDIDA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `${tagOrigem} ${frase}\n` +
                             `${linhaAlvo}\n` +
                             `💥 *Força da mordida:* ${forca}%`;

            await enviarMidiaMorder(sock, from, msg, resposta, mentions);
        } catch (erro) {
            console.error('Erro no comando morder:', erro);
            registrarErro(erro, 'morder');
        }
    }
};