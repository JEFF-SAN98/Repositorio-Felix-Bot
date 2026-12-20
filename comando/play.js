// comando/play.js - Central de Mídia Definitiva do GOKU-BOT (Gestão Limpa na Pasta Temp)
const path = require('path');
const fs = require('fs');
const { spawn, exec, execFile } = require('child_process');
const { Button } = require('../caminho/MessageButtons.cjs');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js'); 
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoYtdlp = path.join(process.cwd(), 'bin', 'yt-dlp.exe');
const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const caminhoCookies = path.join(process.cwd(), 'bin', 'cookies.txt');

const pastaBaixar = path.join(process.cwd(), 'baixar');
const pastaTemp = path.join(process.cwd(), 'temp');

const OPCOES_EXEC = { maxBuffer: 1024 * 1024 * 50 };
const sessoesMidia = new Map();

function formatarBarraRoxa(porcentagem) {
    const totalBlocos = 10;
    const concluidos = Math.min(10, Math.max(0, Math.round((porcentagem / 100) * totalBlocos)));
    const restantes = 10 - concluidos;
    return `[${'🟪'.repeat(concluidos)}${'⬜'.repeat(restantes)}] ${porcentagem}%`;
}

function formatarNumero(num) {
    if (!num) return '---';
    return Number(num).toLocaleString('pt-BR');
}

function tratarLinkMidia(url) {
    if (!url) return url;
    let linkTratado = url.trim();
    linkTratado = linkTratado.replace(/^[\[<]+|[\]>]+$|['"]+/g, '').trim();

    if (linkTratado.includes('music.youtube.com')) {
        try {
            const urlObj = new URL(linkTratado.startsWith('http') ? linkTratado : `https://${linkTratado}`);
            const vID = urlObj.searchParams.get('v');
            if (vID) {
                return `https://www.youtube.com/watch?v=${vID}`;
            }
        } catch (e) {}
        linkTratado = linkTratado.replace('music.youtube.com', 'www.youtube.com');
    }

    let vID = null;
    if (linkTratado.includes('youtu.be/')) {
        try {
            const urlObj = new URL(linkTratado.startsWith('http') ? linkTratado : `https://${linkTratado}`);
            const partes = urlObj.pathname.slice(1);
            if (partes) vID = partes.split('/')[0];
        } catch (e) {}
    } 
    else if (linkTratado.includes('watch?v=')) {
        try {
            const urlObj = new URL(linkTratado.startsWith('http') ? linkTratado : `https://${linkTratado}`);
            vID = urlObj.searchParams.get('v');
        } catch (e) {}
    }
    else if (linkTratado.length === 11 && !linkTratado.includes(' ')) {
        vID = linkTratado;
    }

    return vID ? `https://www.youtube.com/watch?v=${vID}` : linkTratado;
}

function executarYtdlpExec(comandoArgs) {
    return new Promise((resolve, reject) => {
        execFile(caminhoYtdlp, comandoArgs, { cwd: pastaTemp, ...OPCOES_EXEC }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(`yt-dlp falhou: ${stderr || error.message}`));
            } else {
                resolve(stdout);
            }
        });
    });
}

function executarYtdlpSpawnComProgresso(argsArray, onProgresso) {
    return new Promise((resolve, reject) => {
        const processo = spawn(caminhoYtdlp, argsArray, { cwd: pastaTemp });

        processo.stdout.on('data', (data) => {
            const saida = data.toString();
            const matchProgresso = saida.match(/(\d{1,3}\.\d)%/);
            if (matchProgresso && matchProgresso[1]) {
                const pct = Math.floor(parseFloat(matchProgresso[1]));
                if (onProgresso) onProgresso(pct);
            }
        });

        processo.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`yt-dlp finalizou com código de erro ${code}`));
        });

        processo.on('error', (err) => reject(err));
    });
}

async function processarPlay(sock, msg, comandoRecebido) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const prefixoBot = dadosPrefixo.prefixo;

        let textoRecebido = '';
        if (comandoRecebido) {
            textoRecebido = comandoRecebido;
        } else {
            const tipoMensagem = Object.keys(msg.message)[0];
            textoRecebido = msg.message.conversation || 
                            msg.message[tipoMensagem]?.text || 
                            msg.message[tipoMensagem]?.caption || '';
        }

        textoRecebido = textoRecebido.trim();
        let comando = '';
        let busca = '';

        if (textoRecebido === '1' || textoRecebido === `${prefixoBot}1` || textoRecebido === '/1' || textoRecebido === `${prefixoBot}baixaraudio`) {
            const sessao = sessoesMidia.get(deQuem);
            if (!sessao || !fs.existsSync(sessao.caminhoAudio)) {
                return await sock.sendMessage(deQuem, { text: `❌ O áudio expirou ou nenhuma busca recente foi feita. Envie *${prefixoBot}play <nome ou link>* novamente.` }, { quoted: msg });
            }
            return await enviarAudioPronto(sock, msg, sessao);
        } 
        else if (textoRecebido === '2' || textoRecebido === `${prefixoBot}2` || textoRecebido === '/2' || textoRecebido === `${prefixoBot}baixarvideo`) {
            const sessao = sessoesMidia.get(deQuem);
            if (!sessao || !fs.existsSync(sessao.caminhoVideo)) {
                return await sock.sendMessage(deQuem, { text: `❌ O vídeo expirou ou nenhuma busca recente foi feita. Envie *${prefixoBot}play <nome ou link>* novamente.` }, { quoted: msg });
            }
            return await enviarVideoPronto(sock, msg, sessao);
        } 
        else {
            if (!textoRecebido.startsWith(prefixoBot)) return;

            const espacoIdx = textoRecebido.indexOf(' ');
            if (espacoIdx !== -1) {
                comando = textoRecebido.slice(prefixoBot.length, espacoIdx).toLowerCase();
                busca = textoRecebido.slice(espacoIdx + 1).trim();
            } else {
                comando = textoRecebido.slice(prefixoBot.length).trim().toLowerCase();
                busca = '';
            }
        }

        if (!fs.existsSync(pastaBaixar)) fs.mkdirSync(pastaBaixar, { recursive: true });
        if (!fs.existsSync(pastaTemp)) fs.mkdirSync(pastaTemp, { recursive: true });

        if (comando === 'play') {
            if (!busca) return await sock.sendMessage(deQuem, { text: `❌ Digite o nome ou link da música/vídeo.\nExemplo: ${prefixoBot}play Eternal Youth` }, { quoted: msg });

            await sock.sendMessage(deQuem, { react: { text: '🔎', key: msg.key } });

            const msgProgresso = await sock.sendMessage(deQuem, { 
                text: `🔎 *A pesquisar mídia...*\n\n${formatarBarraRoxa(0)}` 
            }, { quoted: msg });

            const linkTratado = tratarLinkMidia(busca);
            const eLink = linkTratado.includes('http');
            
            let query = linkTratado;
            if (eLink) {
                const matchId = linkTratado.match(/v=([a-zA-Z0-9_-]{11})/);
                if (matchId && matchId[1]) {
                    query = `ytsearch1:${matchId[1]}`;
                }
            } else {
                query = `ytsearch1:${busca} oficial`;
            }

            const argsBusca = ['--dump-json', '--no-warnings', '--js-runtimes', 'node'];
            if (fs.existsSync(caminhoCookies)) argsBusca.push('--cookies', caminhoCookies);
            argsBusca.push('--', query);

            try {
                const stdout = await executarYtdlpExec(argsBusca);
                if (!stdout.trim()) {
                    try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                    await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                    return await sock.sendMessage(deQuem, { text: '❌ Nenhum resultado encontrado ou link inválido.' });
                }

                let info = null;
                try {
                    info = JSON.parse(stdout.trim().split('\n')[0]);
                } catch (e) {
                    registrarErro(e, 'play');
                    try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                    return await sock.sendMessage(deQuem, { text: '❌ Erro ao ler os dados do vídeo.' });
                }

                if (!info) {
                    try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                    return await sock.sendMessage(deQuem, { text: '❌ Nenhum resultado válido encontrado.' });
                }

                const tituloLower = (info.title || '').toLowerCase();
                const canalLower = (info.uploader || '').toLowerCase();
                const termosProibidos = ['react', 'reage', 'reagindo', 'gacha', 'paródia', 'cover', 'reaction', 'live', 'analisando'];

                const ehConteudoProibido = termosProibidos.some(termo => tituloLower.includes(termo) || canalLower.includes(termo));

                if (ehConteudoProibido) {
                    const termoLimpo = info.title.replace(/react|reage|reagindo|gacha|paródia|cover|reaction|live/gi, '').trim();
                    const argsBuscaAlt = ['--dump-json', '--no-warnings', '--js-runtimes', 'node'];
                    if (fs.existsSync(caminhoCookies)) argsBuscaAlt.push('--cookies', caminhoCookies);
                    argsBuscaAlt.push('--', `ytsearch1:${termoLimpo} oficial audio`);
                    
                    try {
                        const stdoutAlt = await executarYtdlpExec(argsBuscaAlt);
                        if (stdoutAlt.trim()) {
                            const infoAlt = JSON.parse(stdoutAlt.trim().split('\n')[0]);
                            if (infoAlt && infoAlt.id) info = infoAlt;
                        }
                    } catch (errAlt) {
                        registrarErro(errAlt, 'play');
                        try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                        await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                        return await sock.sendMessage(deQuem, { text: '❌ Este link redirecionou para React/Gacha e não foi possível obter o áudio original.' });
                    }
                }

                const urlVideo = info.id ? `https://www.youtube.com/watch?v=${info.id}` : (info.webpage_url || busca);
                const timestamp = Date.now();
                const nomeSeguro = `goku_${timestamp}`;
                const nomeSaidaRelativo = path.join(pastaTemp, `${nomeSeguro}.%(ext)s`);
                const caminhoThumbPronta = path.join(pastaTemp, `${nomeSeguro}_ready.jpg`);

                let ultimaPctAtualizada = -1;
                let ultimoEditTimestamp = 0;

                const atualizarBarraWhatsApp = async (porcentagem, etapaTexto) => {
                    const agora = Date.now();
                    if (porcentagem !== ultimaPctAtualizada && (porcentagem - ultimaPctAtualizada >= 10 || agora - ultimoEditTimestamp > 1500 || porcentagem === 100)) {
                        ultimaPctAtualizada = porcentagem;
                        ultimoEditTimestamp = agora;
                        try {
                            await sock.sendMessage(deQuem, { 
                                text: `${etapaTexto}\n\n${formatarBarraRoxa(porcentagem)}`,
                                edit: msgProgresso.key 
                            });
                        } catch (e) {}
                    }
                };

                await atualizarBarraWhatsApp(10, '⏳ *A preparar download...*');

                const baseArgs = ['--js-runtimes', 'node', '--newline'];
                if (fs.existsSync(caminhoCookies)) baseArgs.push('--cookies', caminhoCookies);

                const argsAudioSpawn = [
                    ...baseArgs,
                    '-x', '--audio-format', 'opus',
                    '--ffmpeg-location', caminhoCFFmpeg,
                    '-o', nomeSaidaRelativo,
                    urlVideo
                ];

                await executarYtdlpSpawnComProgresso(argsAudioSpawn, (pct) => {
                    const pctGlobal = 10 + Math.floor((pct / 100) * 40);
                    atualizarBarraWhatsApp(pctGlobal, '🎧 *A descarregar áudio...*');
                });

                const argsVideoSpawn = [
                    ...baseArgs,
                    '-f', 'bv*[height<=480][ext=mp4]+ba[ext=m4a]/b[height<=480][ext=mp4]/b',
                    '-S', 'vcodec:h264,acodec:m4a',
                    '--merge-output-format', 'mp4',
                    '--ffmpeg-location', caminhoCFFmpeg,
                    '-o', nomeSaidaRelativo,
                    urlVideo
                ];

                await executarYtdlpSpawnComProgresso(argsVideoSpawn, (pct) => {
                    const pctGlobal = 50 + Math.floor((pct / 100) * 40);
                    atualizarBarraWhatsApp(pctGlobal, '🎥 *A descarregar vídeo...*');
                });

                await atualizarBarraWhatsApp(95, '🖼️ *A finalizar capa e painel...*');

                const arquivosTemp = fs.readdirSync(pastaTemp);
                const arquivoAudioGerado = arquivosTemp.find(arq => arq.startsWith(nomeSeguro) && (arq.endsWith('.opus') || arq.endsWith('.m4a') || arq.endsWith('.mp3')));
                const arquivoVideoGerado = arquivosTemp.find(arq => arq.startsWith(nomeSeguro) && arq.endsWith('.mp4'));

                if (!arquivoAudioGerado || !arquivoVideoGerado) {
                    registrarErro(new Error('Ficheiros de áudio ou vídeo não gerados no play.'), 'play');
                    try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                    return await sock.sendMessage(deQuem, { text: '❌ Erro: Ficheiros não gerados.' });
                }

                const caminhoAudio = path.join(pastaTemp, arquivoAudioGerado);
                const caminhoVideo = path.join(pastaTemp, arquivoVideoGerado);

                const nomeThumbRelativo = path.join(pastaTemp, `${nomeSeguro}_raw`);
                const argsThumb = ['--skip-download', '--write-thumbnail', '-o', nomeThumbRelativo, '--no-warnings', '--js-runtimes', 'node'];
                if (fs.existsSync(caminhoCookies)) argsThumb.push('--cookies', caminhoCookies);
                argsThumb.push('--', urlVideo);

                await executarYtdlpExec(argsThumb);

                const arquivosNaTemp = fs.readdirSync(pastaTemp);
                const arquivoThumbBaixado = arquivosNaTemp.find(arq => arq.startsWith(`${nomeSeguro}_raw`));

                let fotoParaEnviar = 'https://placehold.co/600x400.jpg';
                if (arquivoThumbBaixado) {
                    const caminhoCompletoBaixado = path.join(pastaTemp, arquivoThumbBaixado);
                    const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${caminhoCompletoBaixado}" -vframes 1 "${caminhoThumbPronta}"`;
                    await new Promise((res) => exec(comandoFFmpeg, OPCOES_EXEC, res));
                    if (fs.existsSync(caminhoThumbPronta)) fotoParaEnviar = caminhoThumbPronta;
                    try { fs.unlinkSync(caminhoCompletoBaixado); } catch(e){}
                }

                sessoesMidia.set(deQuem, {
                    info,
                    urlVideo,
                    caminhoAudio,
                    caminhoVideo,
                    caminhoThumbPronta: fotoParaEnviar
                });

                try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch (e) {}

                const nomeUsuario = msg.pushName || 'Guerreiro';
                const textoPainel = `✨ Olá, ${nomeUsuario}!

📌 **Título:** ${info.title || '---'}
👤 **Pedido por:** ${nomeUsuario}
📺 **Canal:** ${info.uploader || 'Desconhecido'}
👍 **GOSTEI:** ${formatarNumero(info.like_count)}
👁️ **Visualizações:** ${formatarNumero(info.view_count)}
⏱️ **Duração:** ${info.duration_string || '---'}
🔗 **Link:** ${urlVideo}

👇 *Mídias prontas! Escolha o formato abaixo:*`;

                const painelBotoes = new Button(sock)
                    .setTitle(`🏮 ${dadosDono.nomeBot || 'GOKU-BOT'} - MÍDIA PRONTA`)
                    .setSubtitle('Central de Download')
                    .setBody(textoPainel)
                    .setFooter('Dragon Ball Bot - Sistema Modular')
                    .setImage(fotoParaEnviar)
                    .addReply('🎧 Baixar Áudio', `${prefixoBot}baixaraudio`)
                    .addReply('🎥 Baixar Vídeo', `${prefixoBot}baixarvideo`);

                await painelBotoes.send(deQuem, { quoted: msg });
                await sock.sendMessage(deQuem, { react: { text: '✅', key: msg.key } });

                setTimeout(() => {
                    const sessaoAtual = sessoesMidia.get(deQuem);
                    if (sessaoAtual) {
                        try { if (fs.existsSync(caminhoAudio)) fs.unlinkSync(caminhoAudio); } catch(e){}
                        try { if (fs.existsSync(caminhoVideo)) fs.unlinkSync(caminhoVideo); } catch(e){}
                        try { if (fs.existsSync(caminhoThumbPronta)) fs.unlinkSync(caminhoThumbPronta); } catch(e){}
                        sessoesMidia.delete(deQuem);
                    }
                }, 180000);

            } catch (erroBusca) {
                console.error("Erro na busca segura:", erroBusca);
                registrarErro(erroBusca, 'play');
                try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                try { await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } }); } catch(e){}
                return await sock.sendMessage(deQuem, { text: '❌ Erro ao processar mídia.' });
            }
        }
    } catch (erro) {
        console.error("Erro no módulo central de play:", erro);
        registrarErro(erro, 'play');
    }
}

async function enviarAudioPronto(sock, msg, sessao) {
    try {
        const deQuem = msg.key.remoteJid;
        await sock.sendMessage(deQuem, { react: { text: '🎼', key: msg.key } });

        const nomeUsuario = msg.pushName || 'Guerreiro';
        const legenda = `🎧 *GOKU-BOT - PLAY AUDIO*\n\n📌 **Título:** ${sessao.info.title}\n👤 **Pedido por:** ${nomeUsuario}\n📺 **Canal:** ${sessao.info.uploader || 'Desconhecido'}\n👍 **GOSTEI:** ${formatarNumero(sessao.info.like_count)}\n👁️ **Visualizações:** ${formatarNumero(sessao.info.view_count)}\n⏱️ **Duração:** ${sessao.info.duration_string || '---'}\n🔗 **Link:** ${sessao.urlVideo}`;

        await sock.sendMessage(deQuem, {
            image: { url: sessao.caminhoThumbPronta },
            caption: legenda
        }, { quoted: msg });

        await sock.sendMessage(deQuem, {
            audio: { url: sessao.caminhoAudio },
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true
        });

        setTimeout(() => {
            try { if (fs.existsSync(sessao.caminhoAudio)) fs.unlinkSync(sessao.caminhoAudio); } catch(e){}
        }, 5000);
    } catch (erroAudio) {
        registrarErro(erroAudio, 'play');
        console.error("Erro ao enviar áudio do play:", erroAudio);
    }
}

async function enviarVideoPronto(sock, msg, sessao) {
    try {
        const deQuem = msg.key.remoteJid;
        await sock.sendMessage(deQuem, { react: { text: '🎬', key: msg.key } });

        const nomeUsuario = msg.pushName || 'Guerreiro';
        const legenda = `🎥 *GOKU-BOT - PLAY VÍDEO*\n\n📌 **Título:** ${sessao.info.title}\n👤 **Pedido por:** ${nomeUsuario}\n📺 **Canal:** ${sessao.info.uploader || 'Desconhecido'}\n👍 **GOSTEI:** ${formatarNumero(sessao.info.like_count)}\n👁️ **Visualizações:** ${formatarNumero(sessao.info.view_count)}\n⏱️ **Duração:** ${sessao.info.duration_string || '---'}\n🔗 **Link:** ${sessao.urlVideo}`;

        await sock.sendMessage(deQuem, {
            image: { url: sessao.caminhoThumbPronta },
            caption: legenda
        }, { quoted: msg });

        await sock.sendMessage(deQuem, {
            video: { url: sessao.caminhoVideo },
            mimetype: 'video/mp4',
            gifPlayback: false
        });

        setTimeout(() => {
            try { if (fs.existsSync(sessao.caminhoVideo)) fs.unlinkSync(sessao.caminhoVideo); } catch(e){}
            try { if (fs.existsSync(sessao.caminhoThumbPronta)) fs.unlinkSync(sessao.caminhoThumbPronta); } catch(e){}
            sessoesMidia.delete(deQuem);
        }, 5000);
    } catch (erroVideo) {
        registrarErro(erroVideo, 'play');
        console.error("Erro ao enviar vídeo do play:", erroVideo);
    }
}

module.exports = { processarPlay };
