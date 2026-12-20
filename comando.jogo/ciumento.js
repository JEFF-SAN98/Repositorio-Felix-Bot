// comando.jogo/ciumento.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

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

async function enviarMidiaCiumento(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia.gifs;
    const arquivoGif = path.join(pastaMidia, 'ciumento.gif');
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `ciumento_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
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
            registrarErro(erroMidia, 'ciumento.gif');
            try {
                await sock.sendMessage(from, {
                    video: { url: arquivoGif },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                }, { quoted: msg });
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'ciumento.gif.fallback');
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

function extrairAlvo(msg, remetente) {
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

    return remetente;
}

module.exports = {
    nome: ['ciumento', 'ciumes', 'ciúmes'],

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
            if (
                textoLimpo !== `${prefixo}ciumento` &&
                textoLimpo !== `${prefixo}ciumes` &&
                textoLimpo !== `${prefixo}ciúmes`
            ) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const alvo = extrairAlvo(msg, remetente);
            const tagAlvo = `@${alvo.replace(/[^0-9]/g, '')}`;

            const porcentagem = Math.floor(Math.random() * 101);
            const blocos = Math.round(porcentagem / 10);
            const barra = `[${'🌶️'.repeat(blocos)}${'⬜'.repeat(10 - blocos)}] ${porcentagem}%`;

            let diagnostico = 'Ciúme controlado: repara, mas não faz escândalo.';
            if (porcentagem >= 85) {
                diagnostico = 'Nível radar de avião! Se piscar perto, já vira investigação.';
            } else if (porcentagem >= 60) {
                diagnostico = 'Bem ciumento: o "tá tudo bem" esconde o surto.';
            } else if (porcentagem >= 30) {
                diagnostico = 'Ciúme moderado, só dá aquela olhada torta de vez em quando.';
            } else {
                diagnostico = 'Zero ciúme! Vive na paz absoluta.';
            }

            const resposta = `😤 *MEDIDOR DE CIÚMES — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Alvo:* ${tagAlvo}\n` +
                             `📊 *Nível:* ${barra}\n` +
                             `💬 *Diagnóstico:* ${diagnostico}`;

            await enviarMidiaCiumento(sock, from, msg, resposta, [alvo]);
        } catch (erro) {
            console.error('Erro no comando ciumento:', erro);
            registrarErro(erro, 'ciumento');
        }
    }
};