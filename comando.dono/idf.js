// idf.js
function normalizarParaHex(valor) {
    if (!valor) return '';
    if (typeof valor === 'string') {
        const limpo = valor.trim().toLowerCase();
        if (/^[0-9a-f]{64}$/i.test(limpo)) return limpo;
        try {
            const buf = Buffer.from(limpo, 'base64');
            if (buf.length > 0) return buf.toString('hex').toLowerCase();
        } catch (_) {}
        return limpo;
    }
    if (valor instanceof Uint8Array || Buffer.isBuffer(valor)) {
        return valor.length ? Buffer.from(valor).toString('hex').toLowerCase() : '';
    }
    if (typeof valor === 'object') {
        if (valor.type === 'Buffer' && Array.isArray(valor.data)) {
            return Buffer.from(valor.data).toString('hex').toLowerCase();
        }
        const bytes = Object.values(valor).filter((v) => typeof v === 'number');
        return bytes.length ? Buffer.from(bytes).toString('hex').toLowerCase() : '';
    }
    return '';
}

function extrairDadosMidiaRecursivo(msgObj) {
    const sha256List = new Set();
    const encSha256List = new Set();
    const tiposDetectados = new Set();
    const visitados = new WeakSet();

    const caminhar = (obj, caminho = 'msg') => {
        if (!obj || typeof obj !== 'object') return;
        if (visitados.has(obj)) return;
        visitados.add(obj);

        if (obj.stickerMessage) {
            tiposDetectados.add(obj.stickerMessage.isAnimated ? 'sticker/animado' : 'sticker');
            const h = normalizarParaHex(obj.stickerMessage.fileSha256);
            const eh = normalizarParaHex(obj.stickerMessage.fileEncSha256);
            if (h) sha256List.add(h);
            if (eh) encSha256List.add(eh);
        }

        if (obj.audioMessage) {
            tiposDetectados.add(obj.audioMessage.ptt ? 'ptt/audio' : 'audio');
            const h = normalizarParaHex(obj.audioMessage.fileSha256);
            const eh = normalizarParaHex(obj.audioMessage.fileEncSha256);
            if (h) sha256List.add(h);
            if (eh) encSha256List.add(eh);
        }

        if (obj.fileSha256) {
            const h = normalizarParaHex(obj.fileSha256);
            if (h) sha256List.add(h);
        }

        if (obj.fileEncSha256) {
            const eh = normalizarParaHex(obj.fileEncSha256);
            if (eh) encSha256List.add(eh);
        }

        for (const chave of Object.keys(obj)) {
            const val = obj[chave];
            if (val && typeof val === 'object') {
                caminhar(val, `${caminho}.${chave}`);
            }
        }
    };

    caminhar(msgObj);

    return {
        sha256: [...sha256List],
        encSha256: [...encSha256List],
        tipos: [...tiposDetectados]
    };
}

function obterAlvoDaMensagem(msg) {
    if (!msg?.message) return null;

    const contextInfo =
        msg.message?.extendedTextMessage?.contextInfo ||
        msg.message?.stickerMessage?.contextInfo ||
        msg.message?.audioMessage?.contextInfo ||
        msg.message?.imageMessage?.contextInfo ||
        msg.message?.videoMessage?.contextInfo ||
        msg.message?.messageContextInfo ||
        null;

    if (contextInfo?.quotedMessage) {
        return contextInfo.quotedMessage;
    }

    return msg.message;
}

async function comandoIdf(sock, msg, comandoFinal) {
    try {
        if (!msg?.message) return;

        const from = msg.key.remoteJid;
        const texto = (comandoFinal || '').trim().toLowerCase();
        if (texto !== '/idf' && texto !== 'idf') return;

        const alvo = obterAlvoDaMensagem(msg);
        const resultado = extrairDadosMidiaRecursivo(alvo);

        console.log('[IDF Resultado Completo]:', JSON.stringify(resultado, null, 2));

        if (!resultado.sha256.length && !resultado.encSha256.length) {
            await sock.sendMessage(
                from,
                { text: '⚠️ Não encontrei `fileSha256` nessa mensagem ou figurinha citada.' },
                { quoted: msg }
            );
            return;
        }

        const linhasSha = resultado.sha256.length
            ? resultado.sha256.map((h) => `• \`${h}\``).join('\n')
            : '• _Nenhum fileSha256 direto encontrado_';

        const linhasEnc = resultado.encSha256.length
            ? `\n\n🔐 *FileEncSHA256:*\n` + resultado.encSha256.map((h) => `• \`${h}\``).join('\n')
            : '';

        const tiposStr = resultado.tipos.length ? resultado.tipos.join(', ') : 'mídia';

        const resposta =
            `🆔 *ID GATILHO (${tiposStr})*\n\n` +
            `📦 *Sticker / Mídia SHA256:*\n${linhasSha}` +
            linhasEnc;

        await sock.sendMessage(from, { text: resposta }, { quoted: msg });
    } catch (err) {
        console.error('Erro no comando /idf:', err);
    }
}

module.exports = {
    comandoIdf,
    extrairDadosMidiaRecursivo
};