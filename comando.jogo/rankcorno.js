// comando/rankcorno.js
const path = require('path');
const fs = require('fs');
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Caminho do áudio rankcorno.ogg
const caminhoAudioRank = path.join(process.cwd(), 'caminho', 'audios', 'rankcorno.ogg');

// Caminho da pasta de fotos
const pastaFotos = path.join(process.cwd(), 'caminho', 'fotos');

// Puxa obrigatoriamente a foto chamada 'rankcorno' presente na pasta fotos
function obterFotoRankCorno() {
    if (!fs.existsSync(pastaFotos)) {
        fs.mkdirSync(pastaFotos, { recursive: true });
    }
    
    const extensoesRank = ['rankcorno.png', 'rankcorno.jpg', 'rankcorno.jpeg', 'rankcorno.webp'];
    for (const ext of extensoesRank) {
        const caminhoRank = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoRank)) {
            return caminhoRank;
        }
    }

    return null;
}

function obterPorcentagemAleatoria() {
    return Math.floor(Math.random() * 100) + 1;
}

// Elementos para combinar e gerar frases dinâmicas
const ACOES = [
    "tá deixando o celular virado pra baixo", "esconde a senha da galeria", "vai no banheiro com o celular",
    "atende ligação sussurrando", "apaga o histórico do WhatsApp", "recebe pix de 'desconhecido'",
    "visita o 'amigo de infância' todo fim de semana", "sai pra comprar cigarro e demora 3 horas",
    "muda o nome do contato pra 'Mecânico'", "deixa o GPS desligado por segurança", "faz academia às 23h",
    "vai pra reunião de trabalho no domingo", "trocou a foto de perfil do nada", "desliga o Wi-Fi quando recebe mensagem",
    "fica sorrindo olhando pra tela do celular", "muda de assunto quando você chega perto", "deixou a marca de batom na gola"
];

const DETALHES = [
    "e diz que é só paranoia sua", "mas jura que é 100% fiel", "enquanto o vizinho troca a lâmpada",
    "com a caminhonete do personal parada na porta", "e o berrante já tá tocando ao fundo",
    "enquanto o gesso da sala tá todo arranhado", "mas diz que te ama mais que tudo",
    "e a cabeça já tá pesando toneladas", "e o grupo do WhatsApp já tá sabendo faz tempo",
    "com the capacete reforçado na mochila", "enquanto passa raspando no batente da porta",
    "mas jura que era reunião do trabalho", "e o touro do bairro mandou um abraço", "e a antena de TV já pega 4K"
];

function gerarFraseRandomica() {
    const acao = ACOES[Math.floor(Math.random() * ACOES.length)];
    const detalhe = DETALHES[Math.floor(Math.random() * DETALHES.length)];
    return `${acao} ${detalhe}`;
}

async function processarRankCorno(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || 
                              msg.message.extendedTextMessage?.text || 
                              msg.message.imageMessage?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        const textoLimpo = textoRecebido.trim();

        if (!textoLimpo.startsWith(prefixoBot)) return;

        const args = textoLimpo.slice(prefixoBot.length).trim().split(/ +/);
        const comando = args.shift().toLowerCase();

        if (comando === 'rankcorno') {
            let participantes = [];

            // Extrai somente o número puro do bot para evitar divergência de servidor (@s.whatsapp.net, :1@s.whatsapp.net, etc)
            const idBrutoBot = sock.user?.id || sock.user?.jid || '';
            const numBot = idBrutoBot.replace(/:\d+/, '').split('@')[0];

            // 1. Obtém os participantes do grupo e remove o próprio bot
            if (deQuem.endsWith('@g.us')) {
                const grupoMetadata = await sock.groupMetadata(deQuem);
                participantes = grupoMetadata.participants
                    .map(p => p.id)
                    .filter(jid => {
                        const numParticipante = jid.split('@')[0];
                        return numParticipante !== numBot;
                    });
            } else {
                participantes = [msg.key.participant || msg.key.remoteJid];
            }

            // 2. Embaralha e seleciona EXATAMENTE 5 pessoas
            participantes = participantes.sort(() => 0.5 - Math.random()).slice(0, 5);

            // 3. Gera porcentagem e ordena do maior para o menor
            const listaRank = participantes.map(jid => {
                return {
                    jid: jid,
                    porcentagem: obterPorcentagemAleatoria(),
                    frase: gerarFraseRandomica()
                };
            }).sort((a, b) => b.porcentagem - a.porcentagem);

            // 4. Monta o texto do ranking
            let textoRanking = `🏆 *RANKING DOS CORNOS* 🏆\n\n`;
            const mencoes = [];
            const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

            listaRank.forEach((item, index) => {
                const icone = medalhas[index] || '🐂';
                textoRanking += `${icone} @${item.jid.split('@')[0]} %${item.porcentagem} - _${item.frase}_\n\n`;
                mencoes.push(item.jid);
            });

            textoRanking += `👑 *O maior corno lidera o topo!* 🐂`;

            // 5. Puxa obrigatoriamente a foto local chamada 'rankcorno'
            const caminhoFotoLocal = obterFotoRankCorno();
            let imagemParaEnviar = null;

            if (caminhoFotoLocal) {
                imagemParaEnviar = fs.readFileSync(caminhoFotoLocal);
            }

            // 6. Envia a foto 'rankcorno' com a legenda e marcações
            if (imagemParaEnviar) {
                await sock.sendMessage(deQuem, { 
                    image: imagemParaEnviar,
                    caption: textoRanking,
                    mentions: mencoes 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { 
                    text: textoRanking, 
                    mentions: mencoes 
                }, { quoted: msg });
            }

            // 7. Envia o áudio rankcorno.ogg
            if (fs.existsSync(caminhoAudioRank)) {
                await sock.sendMessage(deQuem, {
                    audio: fs.readFileSync(caminhoAudioRank),
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true
                }, { quoted: msg });
            }
        }

    } catch (erro) {
        console.error("Erro no comando rankcorno:", erro);
    }
}

module.exports = { processarRankCorno };