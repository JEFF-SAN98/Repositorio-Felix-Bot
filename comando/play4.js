// comando/play4.js - Central de Vídeo do GOKU-BOT (Extração Cirúrgica do ID do Link)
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

const OPCOES_EXEC = { maxBuffer: 1024 * 1024 * 50 };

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

function formatarData(dataStr) {
    if (!dataStr || dataStr.length !== 8) return '---';
    const ano = dataStr.substring(0, 4);
    const mes = dataStr.substring(4, 6);
    const dia = dataStr.substring(6, 8);
    return `${dia}/${mes}/${ano}`;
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

async function processarPlay4(sock, msg, comandoRecebido) {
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

        if (!textoRecebido.startsWith(prefixoBot)) return;

        const espacoIdx = textoRecebido.indexOf(' ');
        if (espacoIdx !== -1) {
            comando = textoRecebido.slice(prefixoBot.length, espacoIdx).toLowerCase();
            busca = textoRecebido.slice(espacoIdx + 1).trim();
        } else {
            comando = textoRecebido.slice(prefixoBot.length).trim().toLowerCase();
            busca = '';
        }

        if (comando !== 'play4') return;

        if (!fs.existsSync(pastaTemp)) fs.mkdirSync(pastaTemp, { recursive: true });

        if (!busca) return await sock.sendMessage(deQuem, { text: `❌ Digite o nome ou link do vídeo.\nExemplo: ${prefixoBot}play4 Dragon Ball` }, { quoted: msg });

        await sock.sendMessage(deQuem, { react: { text: '🔎', key: msg.key } });

        const msgProgresso = await sock.sendMessage(deQuem, { 
            text: `🔎 *A pesquisar vídeo...*\n\n${formatarBarraRoxa(0)}` 
        }, { quoted: msg });

        const linkTratado = tratarLinkMidia(busca);
        const eLink = linkTratado.includes('http');
        
        let query = linkTratado;
        if (!eLink) {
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
                registrarErro(e, 'play4');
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

            const ehConteudoProibido = !eLink && termosProibidos.some(termo => tituloLower.includes(termo) || canalLower.includes(termo));

            if (ehConteudoProibido) {
                const termoLimpo = info.title.replace(/react|reage|reagindo|gacha|paródia|cover|reaction|live|analisando/gi, '').trim();
                const argsBuscaAlt = `"ytsearch1:${termoLimpo} oficial" --dump-json --no-warnings --extractor-args "youtube:player_client=android,web" --js-runtimes node ${fs.existsSync(caminhoCookies) ? `--cookies "${caminhoCookies}"` : ''}`;
                
                try {
                    const stdoutAlt = await executarYtdlpExec(argsBuscaAlt);
                    if (stdoutAlt.trim()) {
                        const infoAlt = JSON.parse(stdoutAlt.trim().split('\n')[0]);
                        if (infoAlt && infoAlt.id) info = infoAlt;
                    }
                } catch (errAlt) {
                    registrarErro(errAlt, 'play4');
                }
            }

            const urlVideo = info.id ? `https://www.youtube.com/watch?v=${info.id}` : (info.webpage_url || busca);
            const timestamp = Date.now();
            const nomeSeguro = `goku_v4_${timestamp}`;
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

            await atualizarBarraWhatsApp(10, '⏳ *A preparar download do vídeo...*');

            const baseArgs = ['--extractor-args', 'youtube:player_client=android,web', '--js-runtimes', 'node', '--newline'];
            if (fs.existsSync(caminhoCookies)) baseArgs.push('--cookies', caminhoCookies);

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
                const pctGlobal = 15 + Math.floor((pct / 100) * 75);
                atualizarBarraWhatsApp(pctGlobal, '🎥 *A descarregar vídeo (Play4)...*');
            });

            await atualizarBarraWhatsApp(95, '🖼️ *A finalizar capa e envio...*');

            const arquivosTemp = fs.readdirSync(pastaTemp);
            const arquivoVideoGerado = arquivosTemp.find(arq => arq.startsWith(nomeSeguro) && arq.endsWith('.mp4'));

            if (!arquivoVideoGerado) {
                registrarErro(new Error('Ficheiro de vídeo não gerado no play4.'), 'play4');
                try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
                return await sock.sendMessage(deQuem, { text: '❌ Erro: Ficheiro de vídeo não gerado.' });
            }

            const caminhoVideo = path.join(pastaTemp, arquivoVideoGerado);

            const nomeThumbRelativo = path.join(pastaTemp, `${nomeSeguro}_raw`);
            let argsThumb = `--skip-download --write-thumbnail -o "${nomeThumbRelativo}" "${urlVideo}" --no-warnings --extractor-args "youtube:player_client=android,web" --js-runtimes node`;
            if (fs.existsSync(caminhoCookies)) argsThumb += ` --cookies "${caminhoCookies}"`;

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

            try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch (e) {}

            const nomeUsuario = msg.pushName || 'Guerreiro';
            const nomeBot = dadosDono?.nomeBot || 'GOKU-BOT';
            
            const legenda = `🎥 *${nomeBot.toUpperCase()} - PLAY VÍDEO*\n\n📌 *Título:* ${info.title || '---'}\n👤 *Pedido por:* ${nomeUsuario}\n📺 *Canal:* ${info.uploader || 'Desconhecido'}\n👍 *GOSTEI:* ${formatarNumero(info.like_count)}\n👁️ *Visualizações:* ${formatarNumero(info.view_count)}\n⏱️ *Duração:* ${info.duration_string || '---'}\n📆 *Postado:* ${formatarData(info.upload_date)}\n🔗 *Link:* ${urlVideo}`;

            await sock.sendMessage(deQuem, { react: { text: '🎬', key: msg.key } });

            await sock.sendMessage(deQuem, {
                image: { url: fotoParaEnviar },
                caption: legenda
            }, { quoted: msg });

            await sock.sendMessage(deQuem, {
                video: { url: caminhoVideo },
                mimetype: 'video/mp4',
                gifPlayback: false
            });

            setTimeout(() => {
                try { if (fs.existsSync(caminhoVideo)) fs.unlinkSync(caminhoVideo); } catch(e){}
                try { if (fs.existsSync(caminhoThumbPronta)) fs.unlinkSync(caminhoThumbPronta); } catch(e){}
            }, 10000);

        } catch (erroBusca) {
            console.error("Erro na busca do play4:", erroBusca);
            registrarErro(erroBusca, 'play4');
            try { await sock.sendMessage(deQuem, { delete: msgProgresso.key }); } catch(e){}
            try { await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } }); } catch(e){}
            return await sock.sendMessage(deQuem, { text: '❌ Erro ao processar o vídeo.' });
        }
    } catch (erro) {
        console.error("Erro no módulo play4:", erro);
        registrarErro(erro, 'play4');
    }
}

module.exports = { processarPlay4 };