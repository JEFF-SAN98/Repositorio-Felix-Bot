const makeWASocket = require('@whiskeysockets/baileys').default;
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');

const { configTerminal, gerenciarMenuInicial, tratarConexao, tratarCodigoEmparelhamento, exibirLogMensagem } = require('./configure/terminau/terminau.js');
const dadosPrefixo = require('./configure/dono/prefixo.js');
const dadosDono = require('./configure/dono/dono.js');
const { estaAtivo } = require('./configure/gerenciadorSistemas.js');
const { registrarErro } = require('./configure/gerenciadorErros.js');
const { iniciarWorkerFilaCliente } = require('./api/figaudioApi.js');

const sistemasDeComando = [];
const pastaAuth = 'GOKU-BLACK_QR';

let tentativasFalhaConsecutivas = 0;
let timerReinicio = null;
let socketAtivo = null;

process.on('uncaughtException', (err) => {
    registrarErro(err, 'index');
    console.error('🚨 [uncaughtException]:', err);
});

process.on('unhandledRejection', (reason) => {
    registrarErro(reason, 'index');
    console.error('🚨 [unhandledRejection]:', reason);
});

function temMidiaFigurinhaOuAudio(msg) {
    if (!msg?.message || typeof msg.message !== 'object') return false;

    const visitar = (obj, profundidade = 0) => {
        if (!obj || typeof obj !== 'object' || profundidade > 6) return false;
        if (obj.stickerMessage || obj.audioMessage) return true;
        for (const chave of Object.keys(obj)) {
            if (visitar(obj[chave], profundidade + 1)) return true;
        }
        return false;
    };

    return visitar(msg.message);
}

async function atualizarPresencaSegura(sock, jid, status, contextoErro) {
    try {
        if (!sock || !jid) return;
        const wsState = sock?.ws?.readyState;
        if (wsState !== undefined && wsState !== 1) return;
        await sock.sendPresenceUpdate(status, jid);
    } catch (ePresence) {
        const msgErro = ePresence?.message || '';
        if (!msgErro.includes('Connection Closed')) {
            registrarErro(ePresence, 'presenca');
            console.error(`🚨 ${contextoErro}:`, ePresence);
        }
    }
}

function carregarComandos() {
    sistemasDeComando.length = 0;

    const diretoriosRaiz = ['comando', 'cases', 'comando.adm', 'comando.dono', 'comando.jogo', 'comando.18'];

    for (const dir of diretoriosRaiz) {
        const caminhoPasta = path.join(__dirname, dir);
        if (!fs.existsSync(caminhoPasta)) continue;

        function lerDiretorioRecursivo(diretorioAtual) {
            const itens = fs.readdirSync(diretorioAtual, { withFileTypes: true });

            for (const item of itens) {
                const caminhoCompleto = path.join(diretorioAtual, item.name);

                if (item.isDirectory()) {
                    lerDiretorioRecursivo(caminhoCompleto);
                } else if (item.isFile() && item.name.endsWith('.js')) {
                    try {
                        delete require.cache[require.resolve(caminhoCompleto)];
                        const modulo = require(caminhoCompleto);
                        if (modulo) {
                            sistemasDeComando.push(modulo);
                        }
                    } catch (erro) {
                        registrarErro(erro, item.name);
                        console.error(`🚨 [ERRO AO CARREGAR ${item.name}]:`, erro);
                    }
                }
            }
        }

        lerDiretorioRecursivo(caminhoPasta);
    }
}

function agendarReinicioSeguro(statusCode, acao) {
    if (timerReinicio) {
        clearTimeout(timerReinicio);
        timerReinicio = null;
    }

    if (acao === 'parar' || statusCode === DisconnectReason.loggedOut || statusCode === 401) {
        console.log('🛑 Sessão encerrada/inválida (401/loggedOut). Reconexão automática pausada.');
        return;
    }

    tentativasFalhaConsecutivas += 1;

    // Em código 405, aguarda mais tempo para evitar bloqueio temporário por repetição rápida
    const delayBase = statusCode === 405 ? 30000 : 5000;
    const delayMs = Math.min(
        delayBase * Math.pow(2, tentativasFalhaConsecutivas - 1),
        120000
    );

    if (tentativasFalhaConsecutivas > 4) {
        console.log(
            `🛑 Muitas falhas consecutivas (${tentativasFalhaConsecutivas}, código ${statusCode || 'desconhecido'}). Loop pausado para evitar bloqueio.`
        );
        console.log('💡 Verifique a pasta de sessão, aguarde alguns minutos se for 405 e rode "npm start" novamente.');
        return;
    }

    if (acao === 'reiniciar' || statusCode === 405) {
        console.log(`🔄 Reiniciando em ${Math.round(delayMs / 1000)}s (tentativa ${tentativasFalhaConsecutivas}/4)...`);
        timerReinicio = setTimeout(() => {
            timerReinicio = null;
            iniciarGokuBot();
        }, delayMs);
    }
}

async function obterVersaoConexao() {
    if (typeof fetchLatestBaileysVersion !== 'function') {
        return undefined;
    }

    try {
        const { version, isLatest } = await fetchLatestBaileysVersion();
        console.log(`🌐 Versão do protocolo WhatsApp carregada: ${version.join('.')} (atualizada: ${isLatest})`);
        return version;
    } catch (errVersao) {
        console.log('⚠️ Não foi possível consultar a versão mais recente agora; usando padrão da biblioteca.');
        return undefined;
    }
}

async function iniciarGokuBot() {
    carregarComandos();

    const socketAnterior = socketAtivo;
    socketAtivo = null;

    if (socketAnterior?.ws) {
        try {
            socketAnterior.ws.close();
        } catch (_) { }
    }

    const { metodoConexao, numeroTelefone } = await gerenciarMenuInicial(pastaAuth);
    const { state, saveCreds } = await useMultiFileAuthState(pastaAuth);
    const versaoAtual = await obterVersaoConexao();

    const opcoesSocket = {
        ...configTerminal.configConexao,
        ...(versaoAtual ? { version: versaoAtual } : {}),
        auth: state,
        printQRInTerminal: false
    };

    const sock = makeWASocket(opcoesSocket);
    let timerEstabilidade = null;

    socketAtivo = sock;
    iniciarWorkerFilaCliente(sock);

    sock.ws.on('error', (err) => {
        if (err?.message?.includes('MessageCounterError')) {
            console.log('⚠️ [Sessão] Erro de chave detectado e ignorado temporariamente.');
        } else {
            registrarErro(err, 'websocket');
            console.error('🚨 [ERRO NO WEBSOCKET]:', err);
        }
    });

    sock.ev.on('creds.update', saveCreds);

    if (metodoConexao === 'codigo' && numeroTelefone) {
        tratarCodigoEmparelhamento(sock, numeroTelefone);
    }

    sock.ev.on('connection.update', async (update) => {
        if (socketAtivo !== sock) return;
        const { connection, lastDisconnect, qr } = update;

        if (connection === 'open') {
            clearTimeout(timerEstabilidade);

            timerEstabilidade = setTimeout(() => {
                if (socketAtivo !== sock) return;

                tentativasFalhaConsecutivas = 0;
                console.log('✅ [CONEXÃO] Estável há 60 segundos.');
            }, 60000);

            setTimeout(() => {
                if (socketAtivo !== sock) return;

                if (sock.ev.isBuffering?.()) {
                    console.log('[BUFFER] Liberando eventos retidos...');
                    sock.ev.flush();
                    console.log('[BUFFER]', sock.ev.isBuffering());
                }
            }, 30000);
        }
        if (qr && metodoConexao === 'qr') {
            console.log('\n🌟 ESCANEIE O QR CODE ABAIXO PARA LIGAR O BOT:');
            qrcode.generate(qr, { small: true });
        }

        const acao = tratarConexao(connection, lastDisconnect);

        if (connection === 'close') {
            clearTimeout(timerEstabilidade);
            timerEstabilidade = null;
            const statusCode = lastDisconnect?.error?.output?.statusCode ||
                lastDisconnect?.error?.receivedError?.output?.statusCode || 0;

            if (metodoConexao === 'codigo' && !fs.existsSync(path.join(pastaAuth, 'creds.json'))) {
                if (statusCode === 515 || statusCode === 408 || statusCode === DisconnectReason.restartRequired) {
                    return;
                }
            }

            agendarReinicioSeguro(statusCode, acao);
        }
    });
    const inicioRecepcao = Math.floor(Date.now() / 1000);
    sock.ev.on('messages.upsert', async (m) => {



        try {
            for (const msg of m.messages) {
                const timestamp = Number(msg.messageTimestamp);
                if (!Number.isFinite(timestamp) || timestamp < inicioRecepcao) continue;
                console.log('[EVENTO]', m.type); for (const modulo of sistemasDeComando) {
                    if (typeof modulo === 'object' && modulo !== null && typeof modulo.registrarMensagem === 'function') {
                        try {
                            modulo.registrarMensagem(msg);
                        } catch (eRank) {
                            registrarErro(eRank, 'rank');
                            console.error('🚨 Erro ao registrar mensagem no rank:', eRank);
                        }
                    }
                }

                if (!msg.message) continue;

                const from = msg.key.remoteJid;
                const type = Object.keys(msg.message)[0];
                if (!type) continue;

                const idBotaoBruto = msg.message?.buttonsResponseMessage?.selectedButtonId ||
                    msg.message?.templateButtonReplyMessage?.selectedId ||
                    msg.message?.listResponseMessage?.singleSelectReply?.selectedRowId ||
                    msg.message?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;

                let idBotaoFormatado = null;
                if (idBotaoBruto) {
                    if (typeof idBotaoBruto === 'string') {
                        if (idBotaoBruto.startsWith('{')) {
                            try {
                                const jsonParsed = JSON.parse(idBotaoBruto);
                                idBotaoFormatado = jsonParsed.id || jsonParsed.selectedButtonId || jsonParsed.rowId;
                            } catch {
                                idBotaoFormatado = idBotaoBruto;
                            }
                        } else {
                            idBotaoFormatado = idBotaoBruto;
                        }
                    }
                }

                if (idBotaoFormatado) {
                    try {
                        const caminhoPrefixo = path.join(__dirname, 'configure', 'dono', 'prefixo.js');
                        delete require.cache[require.resolve(caminhoPrefixo)];
                        const prefixoDinamico = require(caminhoPrefixo).prefixo || '/';

                        if (!idBotaoFormatado.startsWith(prefixoDinamico) && !idBotaoFormatado.startsWith('/')) {
                            idBotaoFormatado = prefixoDinamico + idBotaoFormatado;
                        }
                    } catch (ePrefixo) {
                        registrarErro(ePrefixo, 'prefixo');
                        console.error('🚨 Erro ao carregar prefixo dinâmico nos bastidores:', ePrefixo);
                    }
                }

                const textoMensagem = (type === 'conversation') ? msg.message.conversation :
                    (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text :
                        (type === 'imageMessage') ? msg.message.imageMessage?.caption :
                            (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

                const textoBruto = idBotaoFormatado || textoMensagem || '';
                
const _t = textoBruto.toString().trim();
const _p = _t.split(' ');
_p[0] = _p[0].toLowerCase();
const comandoFinal = _p.join(' ');

                const prefixo = dadosPrefixo.prefixo;

                if (msg.key.fromMe) {
                    if (!comandoFinal.startsWith(prefixo) && !comandoFinal.startsWith('/')) continue;
                } else {
                    try {
                        await sock.readMessages([msg.key]);
                    } catch (_) { }
                }
                const ehFigurinhaGatilho = temMidiaFigurinhaOuAudio(msg);
                const ehComando = Boolean(
                    idBotaoFormatado ||
                    comandoFinal.startsWith(prefixo) ||
                    comandoFinal === 'prefixo' ||
                    comandoFinal.startsWith('/') ||
                    ehFigurinhaGatilho
                );

                try {
                    const isGrupo = from.endsWith('@g.us');
                    let localStr = 'PV';

                    if (isGrupo) {
                        try {
                            const metadata = await sock.groupMetadata(from);
                            const nomeGrupo = metadata?.subject || 'Grupo';
                            localStr = `GRUPO: ${nomeGrupo}`;
                        } catch {
                            localStr = 'GRUPO';
                        }
                    }

                    const remetenteJid = isGrupo ? (msg.key.participant || from) : from;
                    const numeroStr = remetenteJid.replace(/[^0-9]/g, '');
                    const nomeStr = msg.pushName || numeroStr;
                    const idStr = from;

                    let conteudoStr = textoBruto;

                    const imageMsg = msg.message.imageMessage;
                    const videoMsg = msg.message.videoMessage;
                    const stickerMsg = msg.message.stickerMessage;
                    const documentMsg = msg.message.documentMessage;
                    const audioMsg = msg.message.audioMessage;

                    if (imageMsg) {
                        conteudoStr = imageMsg.viewOnce ? 'VISAO UNICA' : 'foto';
                    } else if (videoMsg) {
                        conteudoStr = videoMsg.viewOnce ? 'VISAO UNICA' : 'video';
                    } else if (stickerMsg) {
                        conteudoStr = stickerMsg.isAnimated ? 'stiker/animado' : 'stiker';
                    } else if (audioMsg) {
                        conteudoStr = 'audio';
                    } else if (documentMsg) {
                        conteudoStr = 'documento';
                    } else if (textoBruto && (textoBruto.includes('http://') || textoBruto.includes('https://'))) {
                        conteudoStr = 'link';
                    } else if (!textoBruto) {
                        conteudoStr = '[Mídia / Outro]';
                    }

                    const agora = new Date();
                    const horaStr = agora.toLocaleTimeString('pt-BR');
                    const dataStr = agora.toLocaleDateString('pt-BR');

                    exibirLogMensagem({
                        local: localStr,
                        nome: nomeStr,
                        numero: numeroStr,
                        id: idStr,
                        conteudo: conteudoStr,
                        hora: horaStr,
                        data: dataStr
                    });
                } catch (errLog) {
                    registrarErro(errLog, 'log_terminal');
                    console.error('🚨 Erro ao gerar log no terminal:', errLog);
                }

                if (ehComando) {
                    const isGrupoAtual = from.endsWith('@g.us');
                    const remetenteAtual = isGrupoAtual ? (msg.key.participant || from) : from;
                    const idDonoLimpo = dadosDono.idDono ? dadosDono.idDono.replace(/\D/g, '') : '';
                    const senderLimpo = remetenteAtual.replace(/\D/g, '');
                    const ehDono = Boolean(idDonoLimpo && senderLimpo.includes(idDonoLimpo));

                    const botLigadoNoChat = estaAtivo(from, 'bot');
                    if (botLigadoNoChat === false && !ehDono) {
                        continue;
                    }
                }

                if (ehComando) {
                    await atualizarPresencaSegura(sock, from, 'composing', 'Erro ao enviar status de digitação');
                }

                for (const modulo of sistemasDeComando) {
                    try {
                        if (typeof modulo === 'function') {
                            await modulo(sock, msg, comandoFinal);
                        } else if (typeof modulo === 'object' && modulo !== null) {
                            const funcoes = Object.values(modulo);
                            for (const fn of funcoes) {
                                if (typeof fn === 'function' && fn.name !== 'registrarMensagem') {
                                    await fn(sock, msg, comandoFinal);
                                }
                            }
                        }
                    } catch (erro) {
                        registrarErro(erro, modulo?.nome?.[0] || 'modulo');
                        console.error(`🚨 Erro no comando:`, erro);
                    }
                }

                if (ehComando) {
                    await atualizarPresencaSegura(sock, from, 'paused', 'Erro a desligar status de digitação');
                }
            }
        } catch (erroGlobal) {
            registrarErro(erroGlobal, 'index');
            console.error("🚨 Erro no processamento do laço de mensagens:", erroGlobal);
        }
    });
}

iniciarGokuBot();