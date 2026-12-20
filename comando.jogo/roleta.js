// comando.jogo/roleta.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function normalizarNumero(valor) {
    return (valor || '').toString().split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
}

function ehDono(jidRemetente) {
    const numRemetente = normalizarNumero(jidRemetente);
    const numDono = normalizarNumero(dadosDono?.idDono || '');
    return Boolean(numRemetente && numDono && numRemetente === numDono);
}

function extrairAlvo(msg) {
    const ext = msg?.message?.extendedTextMessage;
    if (ext?.contextInfo?.mentionedJid?.[0]) {
        return ext.contextInfo.mentionedJid[0];
    }
    if (ext?.contextInfo?.quotedMessage && ext?.contextInfo?.participant) {
        return ext.contextInfo.participant;
    }

    const m = msg?.message || {};
    const contextInfo =
        m.imageMessage?.contextInfo ||
        m.videoMessage?.contextInfo ||
        m.documentMessage?.contextInfo ||
        null;

    if (contextInfo?.mentionedJid?.[0]) {
        return contextInfo.mentionedJid[0];
    }
    if (contextInfo?.quotedMessage && contextInfo?.participant) {
        return contextInfo.participant;
    }

    return null;
}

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

async function enviarMidiaRoleta(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia.gifs;
    const arquivoGif = path.join(pastaMidia, 'roleta.gif');
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `roleta_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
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
            registrarErro(erroMidia, 'roleta.gif');
            try {
                await sock.sendMessage(from, {
                    video: { url: arquivoGif },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                }, { quoted: msg });
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'roleta.gif.fallback');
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

async function processarComandos(sock, msg, comandoRecebido) {
    try {
        if (!msg || !msg.message) return;

        const from = msg.key.remoteJid;
        if (!from || msg.key.fromMe || from === 'status@broadcast') return;

        const prefixoBot = dadosPrefixo.prefixo || '/';

        let comando = '';
        if (comandoRecebido) {
            comando = comandoRecebido.toString().replace(prefixoBot, '').trim().toLowerCase().split(/ +/)[0];
        } else {
            const tipoMensagem = Object.keys(msg.message)[0];
            const textoRecebido = msg.message.conversation ||
                                  msg.message.extendedTextMessage?.text ||
                                  msg.message[tipoMensagem]?.text ||
                                  msg.message[tipoMensagem]?.caption || '';

            if (!textoRecebido.startsWith(prefixoBot)) return;
            const corpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
            comando = (corpoComando.shift() || '').toLowerCase();
        }

        if (comando !== 'roleta') return;

        const isGrupo = from.endsWith('@g.us');
        const remetente = isGrupo ? (msg.key.participant || from) : from;
        const donoChamou = ehDono(remetente);
        const alvoMarcado = extrairAlvo(msg);

        const tiroGarantidoPeloDono = Boolean(isGrupo && donoChamou && alvoMarcado && alvoMarcado !== '@s.whatsapp.net');
        const alvoFinal = tiroGarantidoPeloDono ? alvoMarcado : remetente;

        const botNum = normalizarNumero(sock?.user?.id || '');
        const alvoNum = normalizarNumero(alvoFinal);
        const tagJogador = `@${alvoNum}`;
        const jidMencao = isGrupo && alvoNum ? `${alvoNum}@s.whatsapp.net` : alvoFinal;

        const camara = tiroGarantidoPeloDono ? 1 : (Math.floor(Math.random() * 6) + 1);

        if (camara === 1) {
            let statusRemocao = '';

            if (isGrupo) {
                if (botNum && alvoNum && botNum === alvoNum) {
                    statusRemocao = `\n❌ Eu não posso me remover do grupo!`;
                } else {
                    try {
                        await sock.groupParticipantsUpdate(from, [alvoFinal], 'remove');
                        statusRemocao = `\n🚪 ${tagJogador} rodou feio e foi removido do grupo!`;
                    } catch (erroKick) {
                        console.error('Erro ao remover jogador na roleta:', erroKick);
                        registrarErro(erroKick, 'roleta.kick');
                        statusRemocao = `\n❌ Não foi possível remover ${tagJogador}. Confira se o bot é ADM do grupo ou se o alvo não é o criador do grupo.`;
                    }
                }
            } else {
                statusRemocao = `\nℹ️ No PV não há grupo para remover, mas na zoeira já era!`;
            }

            const avisoTesteDono = tiroGarantidoPeloDono ? `\n🎯 *Modo teste do dono:* 100% tiro em ${tagJogador}!` : '';
            const respostaFalha = `💥 *ROLETA RUSSA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                  `🔫 ${tagJogador} puxou o gatilho na câmara *#1*...\n` +
                                  `💀 *POW!* A bala estava lá! Sobrou só o pó do guerreiro na zoeira.` +
                                  avisoTesteDono +
                                  statusRemocao;

            await enviarMidiaRoleta(sock, from, msg, respostaFalha, [jidMencao]);
        } else {
            const respostaSalvo = `🔫 *ROLETA RUSSA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                  `😅 ${tagJogador} girou o tambor e testou a câmara *#${camara}*...\n` +
                                  `✅ *CLIQUE!* O tambor tava vazio. A sorte passou raspando!`;

            await enviarMidiaRoleta(sock, from, msg, respostaSalvo, [jidMencao]);
        }
    } catch (erro) {
        console.error('Erro no comando roleta:', erro);
        registrarErro(erro, 'roleta');
    }
}

module.exports = { processarComandos };