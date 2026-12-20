const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { proto, prepareWAMessageMedia, generateWAMessageFromContent } = require('@whiskeysockets/baileys');

const PORTA_CLIENTE = Number(process.env.FIGAUDIO_CLIENT_PORT || 3847);
const MODO_SIDECAR = String(process.env.FIGAUDIO_SIDECAR_MODE || 'none').toLowerCase();
const LIMITE_SEGUNDOS_PADRAO = Number(process.env.FIGAUDIO_MAX_SECONDS ?? 12);
const CAMINHO_FFMPEG = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

let ultimoPacoteCache = null;
let intervaloWorker = null;

function obterBinFfmpeg() {
    return fs.existsSync(CAMINHO_FFMPEG) ? CAMINHO_FFMPEG : 'ffmpeg';
}

function rodarFfmpeg(args, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
        execFile(obterBinFfmpeg(), args, { timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
            if (err) {
                return reject(new Error(stderr || err.message));
            }
            resolve({ stdout, stderr });
        });
    });
}

function requisicaoJsonCliente(caminhoUrl) {
    return new Promise((resolve, reject) => {
        const req = http.get(
            {
                hostname: '127.0.0.1',
                port: PORTA_CLIENTE,
                path: caminhoUrl,
                timeout: 2500
            },
            (res) => {
                let data = '';
                res.on('data', (chunk) => {
                    data += chunk.toString('utf8');
                });
                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);
                        if (res.statusCode >= 400 || !json.ok) {
                            reject(new Error(json.erro || `HTTP ${res.statusCode}`));
                            return;
                        }
                        resolve(json);
                    } catch (err) {
                        reject(err);
                    }
                });
            }
        );
        req.on('error', (err) => reject(err));
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Tempo esgotado ao conectar no cliente FigAudio.'));
        });
    });
}

function notificarClienteLocal(payload) {
    return new Promise((resolve) => {
        try {
            const corpo = JSON.stringify(payload);
            const req = http.request(
                {
                    hostname: '127.0.0.1',
                    port: PORTA_CLIENTE,
                    path: '/api/push',
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Content-Length': Buffer.byteLength(corpo)
                    },
                    timeout: 1500
                },
                (res) => {
                    res.resume();
                    resolve(true);
                }
            );
            req.on('error', () => resolve(false));
            req.on('timeout', () => {
                req.destroy();
                resolve(false);
            });
            req.write(corpo);
            req.end();
        } catch {
            resolve(false);
        }
    });
}

async function buscarPacoteNoCliente(idOpcional = null) {
    if (idOpcional) {
        const resp = await requisicaoJsonCliente(`/api/pacotes/${encodeURIComponent(idOpcional)}`);
        return resp.item;
    }

    try {
        const resp = await requisicaoJsonCliente('/api/pacotes');
        if (resp.ultimo) return resp.ultimo;
    } catch (_) {}

    return ultimoPacoteCache;
}

function detectarWebpAnimado(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 24) return false;
    const riff = buf.subarray(0, 4).toString('ascii') === 'RIFF';
    const webp = buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!riff || !webp) return false;

    if (buf.includes(Buffer.from('ANMF')) || buf.includes(Buffer.from('ANIM'))) {
        return true;
    }

    const chunkType = buf.subarray(12, 16).toString('ascii');
    if (chunkType === 'VP8X' && buf.length > 20) {
        const flags = buf[20];
        return Boolean(flags & 0x02);
    }

    return false;
}

function ehWebp(buf, caminhoMidia) {
    if (Buffer.isBuffer(buf) && buf.length >= 12) {
        if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
            return true;
        }
    }
    return path.extname(String(caminhoMidia || '')).toLowerCase() === '.webp';
}

function pareceMidiaAnimada(caminhoMidia, opcoes = {}, bufEntrada = null) {
    if (opcoes.isAnimated === true) return true;
    if (opcoes.isAnimated === false) return false;
    if (opcoes.tipoMidia === 'videoMessage') return true;
    if (opcoes.tipoMidia === 'imageMessage') return false;
    if (bufEntrada && detectarWebpAnimado(bufEntrada)) return true;

    const ext = path.extname(String(caminhoMidia || '')).toLowerCase();
    return ['.mp4', '.gif', '.webm', '.mov', '.avi', '.mkv'].includes(ext);
}

async function gerarStickerWebpLocal(caminhoMidia, opcoes = {}) {
    const bufEntrada = fs.readFileSync(caminhoMidia);
    const animada = pareceMidiaAnimada(caminhoMidia, opcoes, bufEntrada);

    // Se já é um .webp animado (ex.: figurinha animada marcada no /sa), usa direto sem passar no ffmpeg
    if (ehWebp(bufEntrada, caminhoMidia) && detectarWebpAnimado(bufEntrada)) {
        return { buffer: bufEntrada, isAnimated: true, caminhoTemp: null };
    }

    const idTemp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const arqSaida = path.join(os.tmpdir(), `figaudio_sticker_${idTemp}.webp`);

    try {
        if (animada) {
            await rodarFfmpeg([
                '-y',
                '-ss',
                '00:00:00',
                '-t',
                '6',
                '-i',
                caminhoMidia,
                '-vf',
                'fps=12,scale=400:400:force_original_aspect_ratio=increase,crop=400:400,setsar=1,format=rgba',
                '-c:v',
                'libwebp',
                '-quality',
                '60',
                '-compression_level',
                '4',
                '-loop',
                '0',
                '-preset',
                'default',
                '-an',
                arqSaida
            ]);
        } else {
            await rodarFfmpeg([
                '-y',
                '-i',
                caminhoMidia,
                '-vf',
                'scale=400:400:force_original_aspect_ratio=increase,crop=400:400,setsar=1,format=rgba',
                '-c:v',
                'libwebp',
                '-quality',
                '75',
                '-compression_level',
                '4',
                '-loop',
                '0',
                arqSaida
            ]);
        }

        if (!fs.existsSync(arqSaida)) {
            throw new Error('FFmpeg não gerou o sticker .webp.');
        }

        const buffer = fs.readFileSync(arqSaida);
        if (!buffer || buffer.length < 100) {
            throw new Error('Buffer do sticker .webp ficou vazio.');
        }

        const isAnimated = detectarWebpAnimado(buffer) || animada;
        return { buffer, isAnimated, caminhoTemp: arqSaida };
    } catch (err) {
        try { if (fs.existsSync(arqSaida)) fs.unlinkSync(arqSaida); } catch (_) {}
        if (ehWebp(bufEntrada, caminhoMidia)) {
            return { buffer: bufEntrada, isAnimated: detectarWebpAnimado(bufEntrada) || animada, caminhoTemp: null };
        }
        throw err;
    }
}

async function prepararAudioOpusLocal(entradaAudio, maxSegundos = LIMITE_SEGUNDOS_PADRAO) {
    const limite = Number(maxSegundos);
    const idTemp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const arqSaida = path.join(os.tmpdir(), `figaudio_audio_${idTemp}.ogg`);
    let arqEntradaTemp = null;

    try {
        let caminhoEntrada = entradaAudio;
        if (Buffer.isBuffer(entradaAudio)) {
            arqEntradaTemp = path.join(os.tmpdir(), `figaudio_in_${idTemp}.bin`);
            fs.writeFileSync(arqEntradaTemp, entradaAudio);
            caminhoEntrada = arqEntradaTemp;
        }

        const args = ['-y', '-i', caminhoEntrada];
        if (Number.isFinite(limite) && limite > 0) {
            args.push('-t', String(limite));
        }
        args.push('-c:a', 'libopus', '-b:a', '64k', '-f', 'ogg', arqSaida);

        await rodarFfmpeg(args);

        if (!fs.existsSync(arqSaida)) {
            throw new Error('FFmpeg não gerou o áudio .ogg.');
        }

        const buffer = fs.readFileSync(arqSaida);
        if (!buffer || buffer.length < 50) {
            throw new Error('Buffer do áudio .ogg ficou vazio.');
        }

        return buffer;
    } finally {
        if (arqEntradaTemp) {
            try { if (fs.existsSync(arqEntradaTemp)) fs.unlinkSync(arqEntradaTemp); } catch (_) {}
        }
        try { if (fs.existsSync(arqSaida)) fs.unlinkSync(arqSaida); } catch (_) {}
    }
}

async function criarPacoteFigAudioApi(caminhoMidia, caminhoAudio, opcoes = {}) {
    if (!caminhoMidia || !fs.existsSync(caminhoMidia)) {
        throw new Error('Arquivo de mídia visual não encontrado para a API.');
    }
    if (!caminhoAudio || !fs.existsSync(caminhoAudio)) {
        throw new Error('Arquivo de áudio não encontrado para a API.');
    }

    const stickerGerado = await gerarStickerWebpLocal(caminhoMidia, opcoes);
    const audioBuffer = await prepararAudioOpusLocal(
        caminhoAudio,
        opcoes.maxSeconds ?? LIMITE_SEGUNDOS_PADRAO
    );
    const stickerBuffer = stickerGerado.buffer;

    if (stickerGerado.caminhoTemp && fs.existsSync(stickerGerado.caminhoTemp)) {
        try { fs.unlinkSync(stickerGerado.caminhoTemp); } catch (_) {}
    }

    const pacote = {
        ok: true,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        criadoEm: new Date().toISOString(),
        chatJid: opcoes.chatJid || null,
        isAnimated: stickerGerado.isAnimated,
        caminhoMidiaOriginal: caminhoMidia,
        manifest: {
            gerador: 'ffmpeg-local',
            isAnimated: stickerGerado.isAnimated
        },
        stickerBuffer,
        audioBuffer,
        stickerBase64: stickerBuffer.toString('base64'),
        audioBase64: audioBuffer.toString('base64'),
        caminhos: {
            zip: null,
            pastaExtracao: null,
            sticker: null,
            sound: null,
            manifest: null
        },
        limpar: () => {}
    };

    ultimoPacoteCache = {
        id: pacote.id,
        criadoEm: pacote.criadoEm,
        chatJid: pacote.chatJid,
        isAnimated: pacote.isAnimated,
        caminhoMidiaOriginal: pacote.caminhoMidiaOriginal,
        manifest: pacote.manifest,
        stickerBase64: pacote.stickerBase64,
        audioBase64: pacote.audioBase64
    };

    await notificarClienteLocal(ultimoPacoteCache);
    return pacote;
}

function obterUltimoPacoteCliente() {
    return ultimoPacoteCache;
}

// ======================================================
// ENCODER PROTOBUF CUSTOMIZADO (134 -> 1 -> 26 -> 26)
// ======================================================
function converterParaBigInt(val) {
    if (val === undefined || val === null) return null;
    if (typeof val === 'bigint') return val >= 0n ? val : 0n;
    if (typeof val === 'boolean') return val ? 1n : 0n;
    if (typeof val === 'number') {
        if (!Number.isFinite(val) || val < 0) return 0n;
        return BigInt(Math.trunc(val));
    }
    if (typeof val === 'object' && 'low' in val && 'high' in val) {
        const lowBig = BigInt(val.low >>> 0);
        const highBig = BigInt(val.high >>> 0);
        const combinado = (highBig << 32n) | lowBig;
        return combinado >= 0n ? combinado : 0n;
    }
    const parsed = BigInt(String(val));
    return parsed >= 0n ? parsed : 0n;
}

function escreverVarint(valor) {
    const bytes = [];
    let num = converterParaBigInt(valor);
    if (num === null) num = 0n;
    while (num >= 0x80n) {
        bytes.push(Number((num & 0x7fn) | 0x80n));
        num >>= 7n;
    }
    bytes.push(Number(num));
    return Buffer.from(bytes);
}

function campoBytes(numeroCampo, bufferDados) {
    if (!bufferDados || !bufferDados.length) return Buffer.alloc(0);
    const tag = escreverVarint((BigInt(numeroCampo) << 3n) | 2n);
    const len = escreverVarint(bufferDados.length);
    return Buffer.concat([tag, len, Buffer.from(bufferDados)]);
}

function campoString(numeroCampo, str) {
    if (!str) return Buffer.alloc(0);
    return campoBytes(numeroCampo, Buffer.from(String(str), 'utf8'));
}

function campoVarint(numeroCampo, val) {
    const convertido = converterParaBigInt(val);
    if (convertido === null) return Buffer.alloc(0);
    const tag = escreverVarint((BigInt(numeroCampo) << 3n) | 0n);
    return Buffer.concat([tag, escreverVarint(convertido)]);
}

function serializarAudioMessage(audioMsg) {
    if (!audioMsg) return Buffer.alloc(0);
    const partes = [
        campoString(1, audioMsg.url),
        campoString(2, audioMsg.mimetype || 'audio/ogg; codecs=opus'),
        campoBytes(3, audioMsg.fileSha256),
        campoVarint(4, audioMsg.fileLength),
        campoVarint(5, audioMsg.seconds || 5),
        campoVarint(6, Boolean(audioMsg.ptt)),
        campoBytes(7, audioMsg.mediaKey),
        campoBytes(8, audioMsg.fileEncSha256),
        campoString(9, audioMsg.directPath),
        campoVarint(10, audioMsg.mediaKeyTimestamp),
        campoBytes(18, audioMsg.streamingSidecar)
    ];
    return Buffer.concat(partes.filter((p) => p.length > 0));
}

function serializarStickerMessage(stickerMsg, audioMsg) {
    if (!stickerMsg) return Buffer.alloc(0);
    const isAnim = Boolean(stickerMsg.isAnimated);
    const partes = [
        campoString(1, stickerMsg.url),
        campoBytes(2, stickerMsg.fileSha256),
        campoBytes(3, stickerMsg.fileEncSha256),
        campoBytes(4, stickerMsg.mediaKey),
        campoString(5, stickerMsg.mimetype || 'image/webp'),
        campoVarint(6, stickerMsg.height || 512),
        campoVarint(7, stickerMsg.width || 512),
        campoString(8, stickerMsg.directPath),
        campoVarint(9, stickerMsg.fileLength),
        campoVarint(10, stickerMsg.mediaKeyTimestamp),
        campoVarint(11, stickerMsg.firstFrameLength || 0),
        campoBytes(12, stickerMsg.firstFrameSidecar),
        campoVarint(13, isAnim),
        campoBytes(16, stickerMsg.pngThumbnail),
        campoBytes(26, serializarAudioMessage(audioMsg))
    ];
    return Buffer.concat(partes.filter((p) => p.length > 0));
}

function montarPayloadSoundSticker(stickerMsg, audioMsg) {
    const innerMessage = campoBytes(26, serializarStickerMessage(stickerMsg, audioMsg));
    const futureProof = campoBytes(1, innerMessage);
    return campoBytes(134, futureProof);
}

function calcularStreamingSidecar(audioBuffer, mediaKey, modo = MODO_SIDECAR) {
    if (modo === 'none') {
        return undefined;
    }

    try {
        if (!audioBuffer || !mediaKey) return undefined;

        let chaveHmac;
        if (modo === 'hmac_raw') {
            chaveHmac = Buffer.from(mediaKey);
        } else {
            const info = Buffer.from('WhatsApp Audio Sidecar', 'utf8');
            chaveHmac = Buffer.from(
                crypto.hkdfSync('sha256', Buffer.from(mediaKey), Buffer.alloc(0), info, 32)
            );
        }

        const tamanhoBloco = 65536; // 64 KiB
        const pedacos = [];
        for (let offset = 0; offset < audioBuffer.length; offset += tamanhoBloco) {
            const bloco = audioBuffer.subarray(offset, offset + tamanhoBloco);
            const hmac = crypto.createHmac('sha256', chaveHmac).update(bloco).digest();
            pedacos.push(hmac.subarray(0, 10));
        }
        return pedacos.length ? Buffer.concat(pedacos) : undefined;
    } catch (err) {
        console.log('[FIGAUDIO DEBUG] Erro ao calcular streamingSidecar:', err.message);
        return undefined;
    }
}

async function enviarSoundStickerProtocolo(sock, chatJid, stickerBuf, audioBuf, opcoes = {}) {
    const maxSegundos = opcoes.maxSeconds ?? LIMITE_SEGUNDOS_PADRAO;
    const audioPronto = await prepararAudioOpusLocal(audioBuf, maxSegundos);

    let stickerPronto = stickerBuf;
    let isAnimatedFinal = Boolean(opcoes.isAnimated || detectarWebpAnimado(stickerBuf));

    if (!detectarWebpAnimado(stickerBuf) && opcoes.caminhoMidiaOriginal && pareceMidiaAnimada(opcoes.caminhoMidiaOriginal, opcoes)) {
        const gerado = await gerarStickerWebpLocal(opcoes.caminhoMidiaOriginal, { ...opcoes, isAnimated: true });
        stickerPronto = gerado.buffer;
        isAnimatedFinal = true;
        if (gerado.caminhoTemp && fs.existsSync(gerado.caminhoTemp)) {
            try { fs.unlinkSync(gerado.caminhoTemp); } catch (_) {}
        }
    }

    const uploadFn = sock?.waUploadToServer;
    if (typeof uploadFn !== 'function') {
        throw new Error('sock.waUploadToServer indisponível para upload separado.');
    }

    const mediaSticker = await prepareWAMessageMedia(
        {
            sticker: stickerPronto,
            ...(isAnimatedFinal ? { isAnimated: true } : {})
        },
        { upload: uploadFn }
    );
    const mediaAudio = await prepareWAMessageMedia(
        { audio: audioPronto, mimetype: 'audio/ogg; codecs=opus', ptt: true },
        { upload: uploadFn }
    );

    const stickerMsg = mediaSticker.stickerMessage;
    const audioMsg = mediaAudio.audioMessage;

    if (!stickerMsg || !audioMsg) {
        throw new Error('Falha ao subir sticker ou áudio separadamente.');
    }

    if (isAnimatedFinal) {
        stickerMsg.isAnimated = true;
    }

    audioMsg.ptt = true;

    if (audioMsg.mediaKey) {
        const sidecar = calcularStreamingSidecar(audioPronto, audioMsg.mediaKey, MODO_SIDECAR);
        if (sidecar) {
            audioMsg.streamingSidecar = sidecar;
        }
    }

    const customBytes = montarPayloadSoundSticker(stickerMsg, audioMsg);

    const msgMarcada = generateWAMessageFromContent(
        chatJid,
        {
            stickerMessage: {
                ...stickerMsg,
                ...(opcoes.quoted?.key
                    ? {
                          contextInfo: {
                              stanzaId: opcoes.quoted.key.id,
                              participant: opcoes.quoted.key.participant || opcoes.quoted.key.remoteJid,
                              quotedMessage: opcoes.quoted.message
                          }
                      }
                    : {})
            }
        },
        {
            userJid: sock.user?.id || chatJid,
            quoted: opcoes.quoted
        }
    );

    const originalEncode = proto.Message.encode;

    proto.Message.encode = function patchedEncode(message, writer) {
        if (message === msgMarcada.message) {
            if (writer && typeof writer.bytes === 'function') {
                writer.bytes(customBytes);
                return writer;
            }
            return {
                finish: () => customBytes
            };
        }
        return originalEncode.call(this, message, writer);
    };

    try {
        const resultado = await sock.relayMessage(chatJid, msgMarcada.message, {
            messageId: msgMarcada.key.id
        });
        return resultado;
    } finally {
        proto.Message.encode = originalEncode;
    }
}

async function enviarPacoteFigAudioApi(sock, chatJid, pacote, opcoes = {}) {
    if (!sock || !chatJid || !pacote) {
        throw new Error('Parâmetros inválidos para enviarPacoteFigAudioApi.');
    }

    const stickerBuf =
        pacote.stickerBuffer ||
        (pacote.stickerBase64 ? Buffer.from(pacote.stickerBase64, 'base64') : null);
    const audioBuf =
        pacote.audioBuffer ||
        (pacote.audioBase64 ? Buffer.from(pacote.audioBase64, 'base64') : null);

    const quoted = opcoes.quoted || undefined;
    const ptt = Boolean(opcoes.ptt);
    const mensagensEnviadas = [];

    if (stickerBuf && audioBuf) {
        try {
            const resCombinado = await enviarSoundStickerProtocolo(sock, chatJid, stickerBuf, audioBuf, {
                quoted,
                maxSeconds: opcoes.maxSeconds,
                isAnimated: opcoes.isAnimated ?? pacote.isAnimated,
                tipoMidia: opcoes.tipoMidia,
                caminhoMidiaOriginal: pacote.caminhoMidiaOriginal || opcoes.caminhoMidiaOriginal
            });
            mensagensEnviadas.push(resCombinado);
            return mensagensEnviadas;
        } catch (errProto) {
            console.warn(
                '⚠️ [FIGAUDIO DEBUG] Falha no envio combinado de figurinha+som, usando fallback padrão:',
                errProto
            );
        }
    }

    if (stickerBuf) {
        const resSticker = await sock.sendMessage(
            chatJid,
            { sticker: stickerBuf },
            quoted ? { quoted } : undefined
        );
        mensagensEnviadas.push(resSticker);
    }

    if (audioBuf) {
        const audioParaFallback = await prepararAudioOpusLocal(audioBuf, opcoes.maxSeconds);
        const resAudio = await sock.sendMessage(
            chatJid,
            {
                audio: audioParaFallback,
                mimetype: 'audio/ogg; codecs=opus',
                ptt
            },
            quoted ? { quoted } : undefined
        );
        mensagensEnviadas.push(resAudio);
    }

    return mensagensEnviadas;
}

async function enviarFigurinhaDoCliente(sock, chatJid, opcoes = {}) {
    const item = await buscarPacoteNoCliente(opcoes.id || null);
    if (!item || (!item.stickerBase64 && !item.audioBase64)) {
        throw new Error('Nenhuma figurinha disponível no cliente local para enviar.');
    }
    return enviarPacoteFigAudioApi(sock, chatJid, item, {
        quoted: opcoes.quoted,
        ptt: Boolean(opcoes.ptt),
        contextInfo: opcoes.contextInfo,
        maxSeconds: opcoes.maxSeconds,
        isAnimated: opcoes.isAnimated ?? item.isAnimated,
        tipoMidia: opcoes.tipoMidia,
        caminhoMidiaOriginal: item.caminhoMidiaOriginal || opcoes.caminhoMidiaOriginal
    });
}

function iniciarWorkerFilaCliente(sock) {
    if (intervaloWorker) {
        clearInterval(intervaloWorker);
    }

    intervaloWorker = setInterval(async () => {
        try {
            const resp = await requisicaoJsonCliente('/api/fila-envio');
            const tarefas = Array.isArray(resp.tarefas) ? resp.tarefas : [];
            for (const tarefa of tarefas) {
                if (!tarefa?.chatJid || !tarefa?.item) continue;
                await enviarPacoteFigAudioApi(sock, tarefa.chatJid, tarefa.item, {
                    ptt: false
                });
            }
        } catch (_) {}
    }, 1500);
}

module.exports = {
    criarPacoteFigAudioApi,
    enviarPacoteFigAudioApi,
    buscarPacoteNoCliente,
    enviarFigurinhaDoCliente,
    obterUltimoPacoteCliente,
    iniciarWorkerFilaCliente
};