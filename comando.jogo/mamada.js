// comando.jogo/mamada.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

const FRASES_MAMADA = [
    '🔥 Foi com tanta força que estourou a fimose!',
    '💀 Deu uma engasgada tão feia que quase foi de arrasta pra cima.',
    '🚀 Entrou num ritmo tão frenético que saiu fumaça.',
    '🏆 Técnica proibida pela ONU, deixou o alvo sem chão.',
    '😳 Começou tímido, mas engoliu o orgulho e o resto junto.',
    '🌪️ Virou um liquidificador sem tampa, ninguém ficou inteiro.',
    '⚡ Foi tão rápido que nem deu tempo de avisar.',
    '🧊 Deu uma travada no meio e quase quebrou a mandíbula.',
    '🎯 Miragem pura: parecia profissional, mas só fez cócegas.',
    '💥 A pressão foi tanta que o teto do grupo tremeu.',
    '🫠 Derreteu no foco e entregou um desempenho histórico.',
    '🐢 Devagar e sempre, mas quando acelerou assustou geral.',
    '🚨 Chamou o SAMU no meio da ação por falta de fôlego.',
    '👑 Ganhou medalha de honra ao mérito na categoria +18.',
    '🤡 Prometeu o mundo, entregou 2% e ainda pediu bis.',
    '🔊 O barulho ecoou até na vizinhança inteira.',
    '🧨 Foi uma explosão sem aviso prévio, nível desastre.',
    '🫡 Respeito máximo pela resistência da mandíbula.'
];

function converterGifParaMp4Temp(caminhoGif, caminhoMp4Temp) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(caminhoFFmpegExe)) {
            return reject(new Error('ffmpeg.exe não encontrado em bin/ffmpeg.exe'));
        }

        const comandoFFmpeg = `"${caminhoFFmpegExe}" -y -i "${caminhoGif}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${caminhoMp4Temp}"`;

        exec(comandoFFmpeg, (err) => {
            if (err) {
                console.error('[FFmpeg GIF Mamada Erro]:', err.message);
                return reject(err);
            }
            resolve(caminhoMp4Temp);
        });
    });
}

async function enviarMidiaMamada(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia?.gifs;
    const arquivoGif = pastaMidia ? path.join(pastaMidia, 'mamada.gif') : null;
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `mamada_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
    );

    if (arquivoGif && fs.existsSync(arquivoGif)) {
        try {
            await converterGifParaMp4Temp(arquivoGif, arquivoMp4Temp);
            await sock.sendMessage(
                from,
                {
                    video: { url: arquivoMp4Temp },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                },
                { quoted: msg }
            );
            return;
        } catch (erroMidia) {
            registrarErro(erroMidia, 'mamada.gif');
            try {
                await sock.sendMessage(
                    from,
                    {
                        video: { url: arquivoGif },
                        gifPlayback: true,
                        caption: texto,
                        mentions
                    },
                    { quoted: msg }
                );
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'mamada.gif.fallback');
            }
        } finally {
            setTimeout(() => {
                try {
                    if (fs.existsSync(arquivoMp4Temp)) fs.unlinkSync(arquivoMp4Temp);
                } catch (_) {}
            }, 2000);
        }
    }

    await sock.sendMessage(
        from,
        {
            text: texto,
            mentions
        },
        { quoted: msg }
    );
}

async function comandoMamada(sock, msg, comandoFinal) {
    try {
        if (!msg || !msg.message || msg.key?.fromMe) return;

        const deQuem = msg.key.remoteJid;
        const prefixo = (dadosPrefixo.prefixo || '/').toLowerCase();

        const ehComando =
            comandoFinal === `${prefixo}mamada` ||
            comandoFinal.startsWith(`${prefixo}mamada `) ||
            comandoFinal === '/mamada' ||
            comandoFinal.startsWith('/mamada ');

        if (!ehComando) return;

        const isGrupo = deQuem.endsWith('@g.us');
        const remetente = isGrupo ? (msg.key.participant || deQuem) : deQuem;

        const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
        const mencionados = contextInfo?.mentionedJid || [];
        const citado = contextInfo?.participant;

        const alvo = mencionados[0] || citado || null;

        if (!alvo) {
            return await sock.sendMessage(
                deQuem,
                {
                    text: `❗ Marca alguém com *@* ou responde a mensagem da pessoa para usar o comando!\n\nExemplo: *${prefixo}mamada @usuario*`
                },
                { quoted: msg }
            );
        }

        const porcentagem = Math.floor(Math.random() * 101);
        const fraseAleatoria = FRASES_MAMADA[Math.floor(Math.random() * FRASES_MAMADA.length)];

        const tagRemetente = `@${remetente.split('@')[0]}`;
        const tagAlvo = `@${alvo.split('@')[0]}`;

        const textoResposta =
            `🍆 *TESTE DE MAMADA* 💦\n\n` +
            `👤 *Quem deu:* ${tagRemetente}\n` +
            `🎯 *Quem recebeu:* ${tagAlvo}\n` +
            `📊 *Qualidade:* *${porcentagem}%*\n\n` +
            `💬 *Veredito:* ${fraseAleatoria}`;

        await enviarMidiaMamada(sock, deQuem, msg, textoResposta, [remetente, alvo]);
    } catch (erro) {
        console.error('🚨 Erro no comando mamada:', erro);
        registrarErro(erro, 'mamada');
    }
}

module.exports = { comandoMamada };