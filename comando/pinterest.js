const axios = require('axios');
const cheerio = require('cheerio');
const dadosPrefixo = require('../configure/dono/prefixo.js');

module.exports = async (sock, msg) => {
    const from = msg.key?.remoteJid;
    if (!from || !msg.message) return;

    try {
        const body = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixo = dadosPrefixo.prefixo;

        if (body.startsWith(`${prefixo}pin`) || body.startsWith(`${prefixo}pinterest`)) {
            const args = body.split(' ').slice(1);
            const termoBusca = args.join(' ').trim();

            if (!termoBusca) {
                return await sock.sendMessage(from, { 
                    text: `⚠️ *Uso incorreto!*\n\nDigite o comando seguido do tema.\nExemplo: \`${prefixo}pin Goku Ultra Instinct\`` 
                }, { quoted: msg });
            }

            await sock.sendMessage(from, { text: `🔍 *Buscando "${termoBusca}" no Pinterest...*` }, { quoted: msg });

            // Scraping via Bing Images
            const searchUrl = `https://www.bing.com/images/search?q=site:pinterest.com+${encodeURIComponent(termoBusca)}`;
            const { data } = await axios.get(searchUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });

            const $ = cheerio.load(data);
            const imagens = [];

            $('.iusc').each((i, el) => {
                try {
                    const mData = JSON.parse($(el).attr('m') || '{}');
                    // Garante que só aceitaremos imagens hospedadas nos servidores oficiais do Pinterest
                    if (mData.murl && (mData.murl.includes('pinimg.com') || mData.murl.includes('pinterest.com'))) {
                        imagens.push(mData.murl);
                    }
                } catch (e) {}
            });

            if (imagens.length === 0) {
                return await sock.sendMessage(from, { text: '❌ Nenhuma imagem válida do Pinterest foi encontrada.' }, { quoted: msg });
            }

            // Seleciona uma imagem aleatória
            const imagemEscolhida = imagens[Math.floor(Math.random() * Math.min(imagens.length, 15))];

            await sock.sendMessage(from, {
                image: { url: imagemEscolhida },
                caption: `📌 *Resultado do Pinterest:*\n\`${termoBusca}\``
            }, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro no comando pinterest:", erro);
        await sock.sendMessage(from, { text: '❌ Ocorreu um erro ao buscar no Pinterest.' }, { quoted: msg });
    }
};