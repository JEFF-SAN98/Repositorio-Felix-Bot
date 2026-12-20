const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const {
    criarPacoteFigAudioApi,
    enviarPacoteFigAudioApi,
    enviarFigurinhaDoCliente
} = require('../api/figaudioApi.js');

const execAsync = util.promisify(exec);
const pastaTmp = path.join(process.cwd(), 'temp');

const caminhoFfmpegBin = path.join(process.cwd(), 'bin', 'ffmpeg.exe');
const comandoFfmpegBase = fs.existsSync(caminhoFfmpegBin)
    ? `"${caminhoFfmpegBin}"`
    : 'ffmpeg';

const COMANDOS_VALIDOS = new Set([
    'figaudio',
    'figuaudio',
    'sa',
    'fa',
    'figsom',
    'stickeraudio',
    'audiosticker'
]);

const COMANDOS_PUXAR_CLIENTE = new Set([
    'mandarfig',
    'enviarfig',
    'puxarfig'
]);

const aguardandoAudio = new Map();

function garantirPastaTmp() {
    if (!fs.existsSync(pastaTmp)) {
        fs.mkdirSync(pastaTmp, { recursive: true });
    }
}

function limparArquivos(lista) {
    setTimeout(() => {
        for (const arq of lista) {
            try {
                if (arq && fs.existsSync(arq)) fs.unlinkSync(arq);
            } catch (_) {}
        }
    }, 8000);
}

function desembrulharCamadas(obj) {
    if (!obj || typeof obj !== 'object') return null;

    const camadas = [
        obj.ephemeralMessage?.message,
        obj.viewOnceMessageV2?.message,
        obj.viewOnceMessageV2Extension?.message,
        obj.viewOnceMessage?.message,
        obj.documentWithCaptionMessage?.message,
        obj.editedMessage?.message,
        obj
    ].filter(Boolean);

    for (const camada of camadas) {
        if (camada.stickerMessage) return { tipo: 'sticker', dados: camada.stickerMessage };
        if (camada.imageMessage) return { tipo: 'image', dados: camada.imageMessage };
        if (camada.videoMessage) return { tipo: 'video', dados: camada.videoMessage };
        if (camada.audioMessage) return { tipo: 'audio', dados: camada.audioMessage };
    }

    return null;
}

async function baixarBuffer(dados, tipoDownload) {
    const stream = await downloadContentFromMessage(dados, tipoDownload);
    let buffer = Buffer.alloc(0);
    for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk]);
    }
    return buffer;
}

async function prepararMidiaEntrada(midiaVisual, arquivos) {
    const buf = await baixarBuffer(midiaVisual.dados, midiaVisual.tipo);
    const ext = midiaVisual.tipo === 'sticker' ? 'webp' : midiaVisual.tipo === 'image' ? 'jpg' : 'mp4';
    const arqMidia = path.join(pastaTmp, `in_midia_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`);
    fs.writeFileSync(arqMidia, buf);
    arquivos.push(arqMidia);
    return arqMidia;
}

async function prepararAudioEntrada(midiaAudio, arquivos) {
    const bufAudio = await baixarBuffer(midiaAudio.dados, 'audio');
    const arqAudio = path.join(pastaTmp, `in_audio_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.ogg`);
    fs.writeFileSync(arqAudio, bufAudio);
    arquivos.push(arqAudio);
    return arqAudio;
}

async function extrairAudioDeVideo(caminhoVideo, arquivos) {
    const arqAudio = path.join(pastaTmp, `vid_aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.mp3`);
    await execAsync(`${comandoFfmpegBase} -y -i "${caminhoVideo}" -t 10 -vn -acodec libmp3lame -ab 128k -ar 44100 "${arqAudio}"`);
    arquivos.push(arqAudio);
    return arqAudio;
}

async function executarApiFigAudio(sock, chatJid, msgCitada, caminhoMidia, caminhoAudio, arquivos) {
    let pacote = null;
    try {
        pacote = await criarPacoteFigAudioApi(caminhoMidia, caminhoAudio, {
            manterJanelaAberta: false
        });
        await enviarPacoteFigAudioApi(sock, chatJid, pacote, {
            quoted: msgCitada,
            ptt: false
        });
    } finally {
        if (pacote && typeof pacote.limpar === 'function') {
            pacote.limpar();
        }
        limparArquivos(arquivos);
    }
}

async function processarFigAudio(sock, msg) {
    if (!msg?.message) return;

    const chatJid = msg.key.remoteJid;
    const autorJid = msg.key.participant || msg.key.remoteJid;
    const chaveFila = `${chatJid}:${autorJid}`;

    const texto =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        msg.message.videoMessage?.caption ||
        '';

    const atualMidia = desembrulharCamadas(msg.message);
    const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const citadaMidia = desembrulharCamadas(quotedMsg);

    if (aguardandoAudio.has(chaveFila) && atualMidia?.tipo === 'audio') {
        const pendente = aguardandoAudio.get(chaveFila);
        clearTimeout(pendente.timer);
        aguardandoAudio.delete(chaveFila);

        const arquivos = [];
        try {
            garantirPastaTmp();
            await sock.sendMessage(chatJid, { react: { text: '🔊', key: msg.key } });

            const caminhoMidia = await prepararMidiaEntrada(pendente.midiaBase, arquivos);
            const caminhoAudio = await prepararAudioEntrada(atualMidia, arquivos);

            await executarApiFigAudio(sock, chatJid, msg, caminhoMidia, caminhoAudio, arquivos);
            return;
        } catch (err) {
            limparArquivos(arquivos);
            console.error('Erro ao concluir áudio pendente:', err);
            await sock.sendMessage(chatJid, { text: '❌ Não deu pra montar com esse áudio.' }, { quoted: msg });
            return;
        }
    }

    const prefixos = Array.from(new Set([dadosPrefixo.prefixo, '/'].filter(Boolean)));
    const prefixoUsado = prefixos.find((p) => texto.trim().startsWith(p));
    if (!prefixoUsado) return;

    const semPrefixo = texto.trim().slice(prefixoUsado.length).trim();
    const partes = semPrefixo.split(/\s+/);
    const nomeCmd = (partes[0] || '').toLowerCase();
    const argId = partes[1] || null;

    if (COMANDOS_PUXAR_CLIENTE.has(nomeCmd)) {
        try {
            await sock.sendMessage(chatJid, { react: { text: '📤', key: msg.key } });
            await enviarFigurinhaDoCliente(sock, chatJid, {
                id: argId,
                quoted: msg,
                ptt: false
            });
        } catch (err) {
            console.error('Erro ao enviar figurinha do cliente:', err);
            await sock.sendMessage(
                chatJid,
                { text: '❌ Não achei figurinha no cliente local (`http://127.0.0.1:3847`).' },
                { quoted: msg }
            );
        }
        return;
    }

    if (!COMANDOS_VALIDOS.has(nomeCmd)) return;

    const arquivos = [];

    try {
        garantirPastaTmp();

        const midiaVisual =
            [atualMidia, citadaMidia].find((m) => m && ['video', 'sticker', 'image'].includes(m.tipo)) || null;
        const midiaAudio =
            [atualMidia, citadaMidia].find((m) => m && m.tipo === 'audio') || null;

        if (midiaVisual?.tipo === 'video') {
            await sock.sendMessage(chatJid, { react: { text: '🎬', key: msg.key } });

            const caminhoMidia = await prepararMidiaEntrada(midiaVisual, arquivos);
            const caminhoAudio = midiaAudio
                ? await prepararAudioEntrada(midiaAudio, arquivos)
                : await extrairAudioDeVideo(caminhoMidia, arquivos);

            await executarApiFigAudio(sock, chatJid, msg, caminhoMidia, caminhoAudio, arquivos);
            return;
        }

        if (midiaVisual && ['sticker', 'image'].includes(midiaVisual.tipo)) {
            if (midiaAudio) {
                await sock.sendMessage(chatJid, { react: { text: '🔊', key: msg.key } });

                const caminhoMidia = await prepararMidiaEntrada(midiaVisual, arquivos);
                const caminhoAudio = await prepararAudioEntrada(midiaAudio, arquivos);

                await executarApiFigAudio(sock, chatJid, msg, caminhoMidia, caminhoAudio, arquivos);
                return;
            }

            const timer = setTimeout(() => {
                aguardandoAudio.delete(chaveFila);
            }, 60000);

            aguardandoAudio.set(chaveFila, {
                midiaBase: midiaVisual,
                timer
            });

            await sock.sendMessage(
                chatJid,
                { text: 'agora manda o áudio que deseja botar na figurinha' },
                { quoted: msg }
            );
            return;
        }

        await sock.sendMessage(
            chatJid,
            {
                text:
                    `Use *${prefixoUsado}${nomeCmd}*:\n` +
                    `• Enviando ou respondendo a um *vídeo* (gera figurinha + áudio)\n` +
                    `• Ou respondendo a uma *figurinha/foto* e mandando o *áudio* em seguida\n` +
                    `• Ou *${prefixoUsado}mandarfig* para puxar a figurinha do cliente local e mandar no chat`
            },
            { quoted: msg }
        );
    } catch (erro) {
        limparArquivos(arquivos);
        console.error('Erro em processarFigAudio:', erro);
        await sock.sendMessage(
            chatJid,
            { text: '❌ Deu erro ao processar isso. Confere o Playwright e o `ffmpeg`.' },
            { quoted: msg }
        );
    }
}

module.exports = { processarFigAudio };