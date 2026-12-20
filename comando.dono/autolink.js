// comando/autolink.js
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// Sistemas de controle e configurações do seu bot
const { estaAtivo, definirStatus } = require('../configure/gerenciadorSistemas.js');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Caminhos dos binários principais na raiz do bot
const caminhoYtDlp = path.join(__dirname, '..', 'bin', 'yt-dlp.exe');
const caminhoFFmpeg = path.join(__dirname, '..', 'bin', 'ffmpeg.exe');
const caminhoCookies = path.join(__dirname, '..', 'configure', 'cookies.txt');

module.exports = {
    nome: ['autolink'],

    async exec(sock, msg) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const sender = msg.key.participant || from;
            const type = Object.keys(msg.message)[0];
            if (!type) return;

            const body = (type === 'conversation') ? msg.message.conversation : 
                         (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text : 
                         (type === 'imageMessage') ? msg.message.imageMessage?.caption : 
                         (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

            const textoSeguro = body ? body.toString() : '';
            const prefixo = dadosPrefixo.prefixo;
            const textoLimpo = textoSeguro.trim();

            // 1. COMANDO DE CONFIGURAÇÃO (Ligar/Desligar restrito ao DONO)
            if (textoLimpo.startsWith(prefixo)) {
                const [comando, opcao] = textoLimpo.slice(prefixo.length).trim().split(/ +/);
                
                if (comando.toLowerCase() === 'autolink') {
                    const idDonoConfig = dadosDono.idDono ? dadosDono.idDono.replace(/\D/g, '') : '';
                    const senderCompletoLimpo = sender.replace(/\D/g, '');
                    const ehDono = idDonoConfig && senderCompletoLimpo.includes(idDonoConfig);

                    if (!ehDono) {
                        return await sock.sendMessage(from, { text: '❌ *Apenas o dono do bot* pode ligar ou desligar este recurso!' }, { quoted: msg });
                    }

                    if (opcao === '1') {
                        definirStatus(from, 'autolink', 1);
                        return await sock.sendMessage(from, { text: '🟢 *AutoLink ativado* com sucesso neste chat pelo Dono!' }, { quoted: msg });
                    } else if (opcao === '0') {
                        definirStatus(from, 'autolink', 0);
                        return await sock.sendMessage(from, { text: '🔴 *AutoLink desativado* com sucesso neste chat pelo Dono!' }, { quoted: msg });
                    } else {
                        const status = estaAtivo(from, 'autolink') ? '🟢 ATIVADO (1)' : '🔴 DESATIVADO (0)';
                        return await sock.sendMessage(from, { 
                            text: `⚙️ *Status do AutoLink:* ${status}\n\n*Uso (Apenas Dono):*\n• *${prefixo}autolink 1* (Ligar)\n• *${prefixo}autolink 0* (Desligar)` 
                        }, { quoted: msg });
                    }
                }
            }

            // 2. VERIFICA SE O AUTOLINK ESTÁ ATIVO NESTE CHAT/GRUPO
            if (!estaAtivo(from, 'autolink')) return;

            // 3. DETETA LINKS SUPORTADOS NA MENSAGEM
            const regexLinks = /(https?:\/\/[^\s]+)/g;
            const encontrados = textoLimpo.match(regexLinks);
            if (!encontrados) return;

            const url = encontrados[0];

            const plataformasPermitidas = [
                'instagram.com', 
                'tiktok.com', 
                'twitter.com', 
                'x.com', 
                'facebook.com', 
                'fb.watch', 
                'youtube.com/shorts', 
                'youtu.be'
            ];

            const eSuportado = plataformasPermitidas.some(plataforma => url.includes(plataforma));
            if (!eSuportado) return;

            // Envia mensagem inicial de progresso com blocos roxos 🟪
            const msgProgresso = await sock.sendMessage(from, { 
                text: '📥 *A descarregar vídeo...*\n⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛ 0%' 
            }, { quoted: msg });

            const nomeUnico = `video_${Date.now()}`;
            const arquivoSaidaTemplate = path.join(__dirname, `${nomeUnico}.%(ext)s`);
            const arquivoSaidaReal = path.join(__dirname, `${nomeUnico}.mp4`);

            const filtroWhatsapp = `-f "bv*+ba/b" --merge-output-format mp4 --postprocessor-args "ffmpeg:-c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart"`;

            let comandoYtDlp = `"${caminhoYtDlp}" --ffmpeg-location "${caminhoFFmpeg}" --user-agent "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" --no-check-certificates ${filtroWhatsapp} --no-playlist -o "${arquivoSaidaTemplate}" "${url}"`;

            if (fs.existsSync(caminhoCookies)) {
                comandoYtDlp = `"${caminhoYtDlp}" --ffmpeg-location "${caminhoFFmpeg}" --cookies "${caminhoCookies}" --user-agent "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" --no-check-certificates ${filtroWhatsapp} --no-playlist -o "${arquivoSaidaTemplate}" "${url}"`;
            }

            const processo = exec(comandoYtDlp);

            let ultimaPorcentagem = 0;

            // Lê a saída do yt-dlp em tempo real para extrair a percentagem
            processo.stdout.on('data', async (dados) => {
                const saida = dados.toString();
                const match = saida.match(/(\d{1,3}\.\d)%/);
                if (match) {
                    const porcentagem = Math.floor(parseFloat(match[1]));
                    
                    // Atualiza a cada 15% para evitar bloqueio de edição no WhatsApp
                    if (porcentagem >= ultimaPorcentagem + 15 && porcentagem < 100) {
                        ultimaPorcentagem = porcentagem;
                        const blocosPreenchidos = Math.floor(porcentagem / 10);
                        const barra = '🟪'.repeat(blocosPreenchidos) + '⬛'.repeat(10 - blocosPreenchidos);

                        try {
                            await sock.sendMessage(from, { 
                                text: `📥 *A descarregar vídeo...*\n${barra} *${porcentagem}%*`,
                                edit: msgProgresso.key 
                            });
                        } catch (e) {}
                    }
                }
            });

            processo.on('close', async (codigo) => {
                let arquivoFinalEncontrado = '';
                if (fs.existsSync(arquivoSaidaReal)) {
                    arquivoFinalEncontrado = arquivoSaidaReal;
                } else {
                    const ficheiros = fs.readdirSync(__dirname);
                    const gerado = ficheiros.find(f => f.startsWith(nomeUnico));
                    if (gerado) arquivoFinalEncontrado = path.join(__dirname, gerado);
                }

                if (codigo !== 0 || !arquivoFinalEncontrado || !fs.existsSync(arquivoFinalEncontrado)) {
                    try {
                        await sock.sendMessage(from, { text: '❌ *Erro ao descarregar o vídeo.*', edit: msgProgresso.key });
                    } catch (e) {}
                    return;
                }

                try {
                    // Apaga a mensagem de progresso antes de enviar o vídeo final
                    try { await sock.sendMessage(from, { delete: msgProgresso.key }); } catch (e) {}

                    const bufferVideo = fs.readFileSync(arquivoFinalEncontrado);
                    const legendaVideo = `🎬 *GOKU-BOT V3 LINK*\n\n📌 *Status:* Baixado com Sucesso\n🔗 *Link:* ${url}`;

                    await sock.sendMessage(from, { 
                        video: bufferVideo, 
                        mimetype: 'video/mp4',
                        caption: legendaVideo
                    }, { quoted: msg });

                } catch (erroEnvio) {
                    console.error('[Erro AutoLink Envio]:', erroEnvio.message);
                } finally {
                    try {
                        const ficheiros = fs.readdirSync(__dirname);
                        ficheiros.forEach(f => {
                            if (f.startsWith(nomeUnico)) {
                                fs.unlinkSync(path.join(__dirname, f));
                            }
                        });
                    } catch (e) {}
                }
            });

        } catch (erroGlobal) {
            console.error('Erro global no AutoLink:', erroGlobal.message);
        }
    }
};