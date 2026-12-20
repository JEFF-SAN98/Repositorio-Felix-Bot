// comando/play4.js (ou comando/filme.js)
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');

const caminhoYtdlp = path.join(process.cwd(), 'bin', 'yt-dlp.exe');
const caminhoCFFmpeg = path.join(process.cwd(), 'bin', 'ffmpeg.exe'); 
const caminhoCookies = path.join(process.cwd(), 'cookies.txt');
const pastaTmp = path.join(process.cwd(), 'temp');
const pastaBin = path.join(process.cwd(), 'bin');

const OPCOES_EXEC = { maxBuffer: 1024 * 1024 * 150 }; // Buffer de 150MB para filmes longos

function limparNome(nome) {
    return nome ? nome.replace(/[\\/:*?"<>|]/g, '-') : `filme_${Date.now()}`;
}

function formatarData(dataStr) {
    if (!dataStr || dataStr.length !== 8) return '---';
    const ano = dataStr.substring(0, 4);
    const mes = dataStr.substring(4, 6);
    const dia = dataStr.substring(6, 8);
    return `${dia}/${mes}/${ano}`;
}

async function processarFilme(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const cuerpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const comando = cuerpoComando.shift().toLowerCase();
        const busca = cuerpoComando.join(' ');

        if (['filme', 'filmes', 'playdoc'].includes(comando)) {
            if (!busca) return await sock.sendMessage(deQuem, { text: `❌ Digite o nome do filme ou o link do vídeo.` }, { quoted: msg });

            if (!fs.existsSync(pastaTmp)) {
                fs.mkdirSync(pastaTmp, { recursive: true });
            }

            await sock.sendMessage(deQuem, { react: { text: '⌛', key: msg.key } });

            const eLink = busca.includes('http') || busca.includes('youtu');
            const query = eLink ? busca : `ytsearch10:${busca}`;

            let comandoBusca = `"${caminhoYtdlp}" "${query}" --dump-json --flat-playlist --no-warnings`;
            if (fs.existsSync(caminhoCookies)) comandoBusca += ` --cookies "${caminhoCookies}"`;

            exec(comandoBusca, OPCOES_EXEC, async (erroBusca, stdout) => {
                if (erroBusca || !stdout.trim()) {
                    await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                    return await sock.sendMessage(deQuem, { text: '❌ Não encontrei nenhum filme para sua busca.' }, { quoted: msg });
                }

                const linhas = stdout.trim().split('\n');
                let candidatos = [];

                for (const linha of linhas) {
                    try {
                        const videoDados = JSON.parse(linha);
                        const titulo = videoDados.title ? videoDados.title.toLowerCase() : '';

                        if (!eLink && (titulo.includes('react') || titulo.includes('gacha'))) {
                            console.log(`[Filtro Filme] Pulando react/gacha: ${videoDados.title}`);
                            continue;
                        }

                        candidatos.push(videoDados);
                    } catch (e) {
                        continue;
                    }
                }

                if (candidatos.length === 0) {
                    await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                    return await sock.sendMessage(deQuem, { text: '❌ Todos os resultados continham conteúdo irrelevante (react/gacha).' }, { quoted: msg });
                }

                // Itera sobre a lista de candidatos até achar um vídeo que esteja acessível
                let info = null;
                let urlVideo = '';

                for (const cand of candidatos) {
                    const targetUrl = cand.url || cand.webpage_url || `https://www.youtube.com/watch?v=${cand.id}`;
                    let comandoCheck = `"${caminhoYtdlp}" "${targetUrl}" --dump-json --skip-download --no-warnings`;
                    if (fs.existsSync(caminhoCookies)) comandoCheck += ` --cookies "${caminhoCookies}"`;

                    const testResult = await new Promise((resolve) => {
                        exec(comandoCheck, OPCOES_EXEC, (err, out) => {
                            if (!err && out.trim()) {
                                try {
                                    resolve(JSON.parse(out));
                                } catch (e) {
                                    resolve(null);
                                }
                            } else {
                                resolve(null);
                            }
                        });
                    });

                    if (testResult) {
                        info = testResult;
                        urlVideo = targetUrl;
                        break;
                    } else {
                        console.log(`[Filme] Vídeo indisponível (privado/derrubado): ${targetUrl}. Testando próximo item...`);
                    }
                }

                if (!info) {
                    await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                    return await sock.sendMessage(deQuem, { text: '❌ Nenhum dos vídeos encontrados está disponível no momento (vídeos privados ou removidos).' }, { quoted: msg });
                }

                const tituloLimpo = limparNome(info.title);
                const caminhoSaida = path.join(pastaTmp, `${tituloLimpo}.mp4`);
                const caminhoThumbPronta = path.join(pastaTmp, `${tituloLimpo}_ready.jpg`);

                // Formato com fallback progressivo: tenta 720p-1080p e depois qualquer MP4 válido
                let comandoYtdlp = `"${caminhoYtdlp}" --no-progress --no-warnings -f "bv*[height>=720][height<=1080][ext=mp4]+ba[ext=m4a]/b[height>=720][height<=1080][ext=mp4]/bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" -S "vcodec:h264,acodec:m4a" --merge-output-format mp4 --ffmpeg-location "${pastaBin}" -o "${caminhoSaida}" "${urlVideo}"`;
                if (fs.existsSync(caminhoCookies)) comandoYtdlp += ` --cookies "${caminhoCookies}"`;

                exec(comandoYtdlp, OPCOES_EXEC, async (erro) => {
                    if (erro || !fs.existsSync(caminhoSaida)) {
                        console.error("[Erro Download Filme HD]:", erro ? erro.message : 'Arquivo não gerado');
                        await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                        return await sock.sendMessage(deQuem, { text: '❌ Erro ao baixar o arquivo deste filme.' }, { quoted: msg });
                    }

                    let comandoThumb = `"${caminhoYtdlp}" --skip-download --write-thumbnail -o "${pastaTmp}/${tituloLimpo}_raw" "${urlVideo}" --no-warnings`;
                    if (fs.existsSync(caminhoCookies)) comandoThumb += ` --cookies "${caminhoCookies}"`;

                    exec(comandoThumb, OPCOES_EXEC, async () => {
                        const arquivosNaTemp = fs.readdirSync(pastaTmp);
                        const arquivoThumbBaixado = arquivosNaTemp.find(arq => arq.startsWith(`${tituloLimpo}_raw.`));

                        if (arquivoThumbBaixado) {
                            const caminhoCompletoBaixado = path.join(pastaTmp, arquivoThumbBaixado);
                            const comandoFFmpeg = `"${caminhoCFFmpeg}" -y -i "${caminhoCompletoBaixado}" -vframes 1 "${caminhoThumbPronta}"`;
                            
                            exec(comandoFFmpeg, OPCOES_EXEC, async () => {
                                enviarComMidia(caminhoThumbPronta);
                                try { fs.unlinkSync(caminhoCompletoBaixado); } catch(e){}
                            });
                        } else {
                            enviarComMidia('https://placehold.co/600x400.jpg');
                        }
                    });

                    async function enviarComMidia(fotoParaEnviar) {
                        const nomeUsuario = msg.pushName || msg.key.participant?.split('@')[0] || deQuem.split('@')[0];
                        const nomeBot = dadosDono?.nomeBot || 'GOKU-BOT';
                        
                        const legenda = `🎬 *${nomeBot.toUpperCase()} - FILME (720p - 1080p)*\n\n📌 *Título:* ${info.title}\n👤 *Pedido por:* ${nomeUsuario}\n📺 *Canal:* ${info.uploader || 'Desconhecido'}\n👍 *Gostei:* ${info.like_count ? info.like_count.toLocaleString() : '---'}\n👁️ *Visualizações:* ${info.view_count ? info.view_count.toLocaleString() : '---'}\n⏱️ *Duração:* ${info.duration_string || '---'}\n📆 *Postado:* ${formatarData(info.upload_date)}\n🔗 *Link:* ${urlVideo}\n\n📦 *Status:* Enviando arquivo do filme em formato de documento...`;

                        await sock.sendMessage(deQuem, { react: { text: '🍿', key: msg.key } });

                        // Envia a capa/thumbnail com as informações do filme
                        await sock.sendMessage(deQuem, {
                            image: { url: fotoParaEnviar },
                            caption: legenda
                        }, { quoted: msg });

                        // Envia o filme em formato de Documento
                        await sock.sendMessage(deQuem, {
                            document: { url: caminhoSaida },
                            mimetype: 'video/mp4',
                            fileName: `${info.title}.mp4`,
                            caption: `🎥 *${info.title}*`
                        }, { quoted: msg });

                        // Limpeza com delay
                        setTimeout(() => {
                            try { if (fs.existsSync(caminhoSaida)) fs.unlinkSync(caminhoSaida); } catch(e){}
                            try { if (fs.existsSync(caminhoThumbPronta)) fs.unlinkSync(caminhoThumbPronta); } catch(e){}
                        }, 60000);
                    }
                });
            });
        }
    } catch (erro) {
        console.error("Erro no comando filme:", erro);
    }
}

module.exports = { 
    processarFilme, 
    processarPlay4: processarFilme 
};