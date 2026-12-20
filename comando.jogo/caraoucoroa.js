// comando.jogo/caraoucoroa.js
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

async function enviarMidiaCaraOuCoroa(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia.gifs;
    const arquivoGif = path.join(pastaMidia, 'caraoucoroa.gif');
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `caraoucoroa_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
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
            registrarErro(erroMidia, 'caraoucoroa.gif');
            try {
                await sock.sendMessage(from, {
                    video: { url: arquivoGif },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                }, { quoted: msg });
                return;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'caraoucoroa.gif.fallback');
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

module.exports = {
    nome: ['caraoucoroa', 'moeda'],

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

            const texto = textoBruto.toString().trim();
            const textoLower = texto.toLowerCase();

            const prefixoComComando = `${prefixo}caraoucoroa`;
            const prefixoAtalho = `${prefixo}moeda`;

            let usado = null;
            if (textoLower.startsWith(prefixoComComando)) usado = prefixoComComando;
            else if (textoLower.startsWith(prefixoAtalho)) usado = prefixoAtalho;
            if (!usado) return;

            const escolhaUsuario = texto.slice(usado.length).trim().toLowerCase();
            const ladoSorteado = Math.random() < 0.5 ? 'cara' : 'coroa';
            const emojiLado = ladoSorteado === 'cara' ? '🪙' : '👑';
            const nomeLadoFormatado = ladoSorteado === 'cara' ? 'CARA' : 'COROA';

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const tagJogador = `@${remetente.replace(/[^0-9]/g, '')}`;

            let linhaPalpite = '';
            if (escolhaUsuario === 'cara' || escolhaUsuario === 'coroa') {
                const acertou = escolhaUsuario === ladoSorteado;
                linhaPalpite = acertou
                    ? `🎯 Você escolheu *${escolhaUsuario.toUpperCase()}* e **ACERTOU**!`
                    : `❌ Você escolheu *${escolhaUsuario.toUpperCase()}* e **ERROU**!`;
            }

            const resposta = `${emojiLado} *CARA OU COROA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Jogador:* ${tagJogador}\n` +
                             `🎲 *Resultado:* **${nomeLadoFormatado}**\n` +
                             (linhaPalpite ? `${linhaPalpite}\n` : `\n*Dica:* Use *${usado} cara* ou *${usado} coroa* para apostar no palpite.`);

            await enviarMidiaCaraOuCoroa(sock, from, msg, resposta.trim(), [remetente]);
        } catch (erro) {
            console.error('Erro no comando caraoucoroa:', erro);
            registrarErro(erro, 'caraoucoroa');
        }
    }
};