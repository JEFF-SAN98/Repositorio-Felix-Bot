// comando/play1.js - Central de Áudio do GOKU-BOT (Spawn, Barra Roxa e Tratamento Blindado)
const path = require('path');
const fs = require('fs');
const { spawn, exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js'); 
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoYtdlp = path.join(process.cwd(), 'bin', 'yt-dlp.exe');
const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const caminhoCookies = path.join(process.cwd(), 'bin', 'cookies.txt');
const pastaTemp = path.join(process.cwd(), 'temp');
const pastaBin = path.join(process.cwd(), 'bin');

const OPCOES_EXEC = { maxBuffer: 1024 * 1024 * 50 };

function limparNome(nome) {
    return nome ? nome.replace(/[\\/:*?"<>|]/g, '-') : `audio_${Date.now()}`;
}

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
        linkTratado = linkTratado.replace('music.youtube.com', 'www.youtube.com');
    }

    let vID = null;
    try {
        const urlObj = new URL(linkTratado.startsWith('http') ? linkTratado : `https://${linkTratado}`);
        if (urlObj.hostname.includes('youtu.be')) {
            vID = urlObj.pathname.slice(1).split('/')[0];
        } else {
            vID = urlObj.searchParams.get('v');
        }
    } catch (e) {}

    if (!vID && linkTratado.length === 11 && !linkTratado.includes(' ')) {
        vID = linkTratado;
    }

    return vID ? `https://www.youtube.com/watch?v=${vID}` : linkTratado;
}

function executarYtdlpExec(comandoArgs) {
    return new Promise((resolve, reject) => {
        const cmdCompleto = `"${caminhoYtdlp}" ${comandoArgs}`;
        exec(cmdCompleto, { cwd: pastaTemp, ...OPCOES_EXEC }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(`yt-dlp falhou: ${stderr || error.message}`));
            } else {
                resolve(stdout);
            }
        });
    });
}

function baixarComProgresso(comandoArgs, aoProgredir) {
    return new Promise((resolve, reject) => {
        const processo = spawn(caminhoYtdlp, comandoArgs, { cwd: pastaTemp });
        let ultimoPercentual = -1;

        processo.stdout.on('data', (data) => {
            const texto = data.toString();
            const match = texto.match(/(\d{1,3}\.\d)%/);
            if (match && match[1]) {
                const percentual = Math.floor(parseFloat(match[1]));
                if (percentual !== ultimoPercentual && percentual <= 100) {
                    ultimoPercentual = percentual;
                    aoProgredir(percentual);
                }
            }
        });

        processo.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`yt-dlp encerrou com código ${code}`));
        });

        processo.on('error', (err) => reject(err));
    });
}

async function processarPlay1(sock, msg, comandoRecebido) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const prefixoBot = dadosPrefixo.prefixo;

        let comando = '';
        let busca = '';

        if (comandoRecebido) {
            const partes = comandoRecebido.trim().split(/ +/);
            comando = partes[0].replace(prefixoBot, '').toLowerCase();
            busca = partes.slice(1).join(' ');
        } else {
            const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
            if (!textoRecebido.startsWith(prefixoBot)) return;
            const [cmd, ...args] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
            comando = cmd.toLowerCase();
            busca = args.join(' ');
        }

        if (comando !== 'play1') return;

        if (!busca) return await sock.sendMessage(deQuem, { text: `❌ Digite o nome ou link da música.\nExemplo: ${prefixoBot}play1 Eternal Youth` }, { quoted: msg });

        if (!fs.existsSync(pastaTemp)) {
            fs.mkdirSync(pastaTemp, { recursive: true });
        }

        await sock.sendMessage(deQuem, { react: { text: '🔎', key: msg.key } });

        const msgProgresso = await sock.sendMessage(deQuem, { 
            text: `🔎 *A pesquisar áudio...*\n\n${formatarBarraRoxa(0)}` 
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

        let argsBusca = `"${query}" --dump-json --no-warnings --extractor-args "youtube:player_client=android,web" --js-runtimes node`;
        if (fs.existsSync(caminhoCookies)) argsBusca += ` --cookies "${caminhoCookies}"`;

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
                registrarErro(e, 'play1');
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
                const argsBuscaAlt = `"ytsearch1:${termoLimpo} oficial audio" --dump-json --no-warnings --extractor-args "youtube:player_client=android,web" --js-runtimes node ${fs.existsSync(caminhoCookies) ? `--cookies "${caminhoCookies}"` : ''}`;
                
                try {
                    const stdoutAlt = await executarYtdlpExec(argsBuscaAlt);
                    if (stdoutAlt.trim()) {
                        const infoAlt = JSON.parse(stdoutAlt.trim().split('\n')[0]);
                        if (infoAlt && infoAlt.id) info = infoAlt;
                    }
                } catch (errAlt) {
                    registrarErro(errAlt, 'play1');
                }
            }

            const urlVideo = info.id ? `https://www.youtube.com/watch?v=${info.id}` : (info.webpage_url || busca);
            const tituloLimpo = limparNome(info.title);
            const caminhoSaida = path.join(pastaTemp, `${tituloLimpo}.opus`);
            const caminhoThumbPronta = path.join(pastaTemp, `${tituloLimpo}_ready.jpg`);

            let ultAtualizacao = 0;
            const atualizarBarraRoxa = async (porcentagem) => {
                const agora = Date.now();
                if (agora - ultAtualizacao > 1200 || porcentagem === 100) {
                    ultAtualizacao = agora;
                    try {
                        await sock.sendMessage(deQuem, {
                            text: `⏳ *A descarregar áudio (Play1)...*\n\n${formatarBarraRoxa(porcentagem)}`,
                            edit: msgProgresso.key
                        });
                    } catch (e) {}
                }
            };

            await atualizarBarraRoxa(10);

            const baseArgs = ['--extractor-args', 'youtube:player_client=android,web', '--js-runtimes', 'node', '--newline'];
            if (fs.existsSync(caminhoCookies)) baseArgs.push('--cookies', caminhoCookies);

            let argsYtdlp = [
                ...baseArgs,
                '-x', '--audio-format', 'opus',
                '--ffmpeg-location', pastaBin,
                '-o', caminhoSaida,
                urlVideo
            ];

            try {
                await baixarComProgresso(argsYtdlp, (pct) => {
                    const pctGlobal = 10 + Math.floor((pct / 100) * 85);
                    atualizarBarraRoxa(pctGlobal);
                });
                await atualizarBarraRoxa(100);
            } catch (erro) {
                registrarErro(erro, 'play1');
                try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                return await sock.sendMessage(deQuem, { text: '❌ Erro ao processar o download do áudio.' });
            }

            let argsThumb = `--skip-download --write-thumbnail -o "${path.join(pastaTemp, `${tituloLimpo}_raw`)}" "${urlVideo}" --no-warnings --extractor-args "youtube:player_client=android,web" --js-runtimes node`;
            if (fs.existsSync(caminhoCookies)) argsThumb += ` --cookies "${caminhoCookies}"`;

            await executarYtdlpExec(argsThumb);

            const arquivosNaTemp = fs.readdirSync(pastaTemp);
            const arquivoThumbBaixado = arquivosNaTemp.find(arq => arq.startsWith(`${tituloLimpo}_raw.`));

            let fotoParaEnviar = 'https://placehold.co/600x400.jpg';
            if (arquivoThumbBaixado) {
                const caminhoCompletoBaixado = path.join(pastaTemp, arquivoThumbBaixado);
                const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${caminhoCompletoBaixado}" -vframes 1 "${caminhoThumbPronta}"`;
                
                await new Promise((res) => exec(comandoFFmpeg, OPCOES_EXEC, res));
                if (fs.existsSync(caminhoThumbPronta)) fotoParaEnviar = caminhoThumbPronta;
                try { fs.unlinkSync(caminhoCompletoBaixado); } catch(e){}
            }

            const nomeUsuario = msg.pushName || 'Guerreiro';
            const nomeBot = dadosDono?.nomeBot || 'GOKU-BOT';
            
            const legenda = `🎧 *${nomeBot.toUpperCase()} - PLAY1 MUSIC*\n\n📌 *Título:* ${info.title || '---'}\n👤 *Pedido por:* ${nomeUsuario}\n📺 *Canal:* ${info.uploader || 'Desconhecido'}\n👍 *GOSTEI:* ${formatarNumero(info.like_count)}\n👁️ *Visualizações:* ${formatarNumero(info.view_count)}\n⏱️ *Duração:* ${info.duration_string || '---'}\n🔗 *Link:* ${urlVideo}`;

            try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch (e) {}

            await sock.sendMessage(deQuem, { react: { text: '🎼', key: msg.key } });

            await sock.sendMessage(deQuem, {
                image: { url: fotoParaEnviar },
                caption: legenda
            }, { quoted: msg });

            await sock.sendMessage(deQuem, {
                audio: { url: caminhoSaida },
                mimetype: 'audio/ogg; codecs=opus',
                ptt: true
            });

            setTimeout(() => {
                try { if (fs.existsSync(caminhoSaida)) fs.unlinkSync(caminhoSaida); } catch(e){}
                try { if (fs.existsSync(caminhoThumbPronta)) fs.unlinkSync(caminhoThumbPronta); } catch(e){}
            }, 10000);

        } catch (erroBusca) {
            console.error("Erro na busca do play1:", erroBusca);
            registrarErro(erroBusca, 'play1');
            try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
            await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
            return await sock.sendMessage(deQuem, { text: '❌ Erro ao processar a busca do áudio.' });
        }
    } catch (erro) { 
        console.error("Erro no comando play1:", erro); 
        registrarErro(erro, 'play1');
    }
}

module.exports = { processarPlay1 };