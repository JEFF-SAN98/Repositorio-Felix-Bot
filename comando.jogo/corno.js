// comando/corno.js
const path = require('path');
const fs = require('fs');
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Caminho do áudio configurado na pasta
const caminhoAudioCorno = path.join(process.cwd(), 'caminho', 'audios', 'corno.ogg');

// Caminho para buscar fotos de backup se o alvo não tiver foto pública
const pastaFotos = path.join(process.cwd(), 'caminho', 'fotos');

function obterFotoLocalBackup() {
    if (!fs.existsSync(pastaFotos)) {
        fs.mkdirSync(pastaFotos, { recursive: true });
    }
    
    // Procura prioritariamente pela imagem de nome 'corno'
    const extensoesCorno = ['corno.png', 'corno.jpg', 'corno.jpeg', 'corno.webp'];
    for (const ext of extensoesCorno) {
        const caminhoCorno = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoCorno)) {
            return caminhoCorno;
        }
    }

    // Se não encontrar 'corno', tenta os nomes secundários padrão
    const extensoesPadrao = ['padrao.png', 'padrao.jpg', 'padrao.jpeg', 'padrao.webp'];
    for (const ext of extensoesPadrao) {
        const caminhoPadrao = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoPadrao)) {
            return caminhoPadrao;
        }
    }

    // Como última opção, busca o primeiro arquivo de imagem presente na pasta
    const arquivos = fs.readdirSync(pastaFotos);
    const fotoEncontrada = arquivos.find(file => /\.(png|jpe?g|webp)$/i.test(file));
    if (fotoEncontrada) {
        return path.join(pastaFotos, fotoEncontrada);
    }

    return null;
}

// Gera uma porcentagem totalmente aleatória de 1% a 100% a cada uso
function obterPorcentagemAleatoria() {
    return Math.floor(Math.random() * 100) + 1;
}

// Lista com frases e diagnósticos variados
const FRASES_CORNO = {
    nivel0: [
        "Fiel até debaixo d'água! Uma raridade na espécie humana.",
        "Zero chance de chifre. O relacionamento é blindado pela NASA.",
        "Anjo puro sem nenhum arranhão na testa.",
        "Totalmente limpo! A cabeça tá leve como uma pena.",
        "Santo protetor da fidelidade. Merece um troféu!",
        "Confiança 100%! O amor de vocês é de novela.",
        "A testa está tão lisa que nem mosquito consegue pousar.",
        "Fidelidade blindada. Não passa nem pensamento errado.",
        "Pode dormir tranquilo, não há ameaças no radar.",
        "Relacionamento exemplar. Os parabéns da comunidade!"
    ],
    nivelBaixo: [ // 1% a 25%
        "Quase nada, mas mantenha o olho bem aberto...",
        "Um leve zumbido no ar, mas ainda sem motivos para pânico.",
        "Tem uma pulga atrás da orelha, mas pode ser só paranóia.",
        "Pequenas suspeitas, nada que uma conversa não resolva.",
        "Tá suave ainda, mas não vai dormir na curva não!",
        "Chifre em fase de gestação indetectável.",
        "O sinal está verde, mas o amarelo tá querendo piscar.",
        "Uma leve desconfiança de quinta-feira à noite.",
        "Nada comprovado, segue o jogo com cautela.",
        "Apenas um boato bobo na vizinhança."
    ],
    nivelMedio: [ // 26% a 50%
        "Hum... tem uma história mal contada aí nesse meio!",
        "O celular virado para baixo na mesa já é um forte indício.",
        "A coceira na testa começou, melhor passar uma pomada.",
        "Mensagem apagada de 'número desconhecido'? Abra o olho!",
        "Demora pra responder no WhatsApp e diz que 'tava dormindo'...",
        "A senha do celular mudou de repente? Hummm...",
        "O chifre tá querendo dar as caras, cuidado com o teto!",
        "Quem procura acha, mas quem não procura toma assim mesmo.",
        "A viagem de trabalho no fim de semana tá meio suspeita.",
        "Aquele 'amigo do trabalho' conversa até demais, hein?"
    ],
    nivelAlto: [ // 51% a 85%
        "O chifre já tá crescendo! Cuidado ao passar nas portas!",
        "Nível crítico! O peso da cabeça já tá dando dor nas costas!",
        "O touro do bairro mandou abraços pra você!",
        "A caminhonete do vizinho tá parando na sua porta direto.",
        "Já dá pra arranhar o gesso da sala com essa testa aí.",
        "Sua testa tá virando antena de captar sinal de TV digital.",
        "Você já é sócio honorário da fazenda do grupo!",
        "Tá na hora de comprar um capacete reforçado pra evitar acidentes.",
        "O berrante já tá tocando ao fundo quando você passa.",
        "A cabeça tá pesando tanto que a postura já tá curvada."
    ],
    nivelMaximo: [ // 86% a 100%
        "100% CORNO CONFIRMADO! O rei do gado supremo do grupo! 👑🐂",
        "Lorde Chifre de Ouro! Sua presença ilumina a noite dos cornos!",
        "Você não é apenas corno, é o presidente do Sindicato dos Cornos!",
        "Se o chifre fosse ouro, você já estaria rico e morando em Paris!",
        "A boiada passa e você vai na frente liderando com orgulho!",
        "Nem a fita métrica consegue medir o tamanho dessa envergadura!",
        "Seu capacete precisa ter furo para as duas antenas saírem!",
        "Musa inspiradora das músicas do Gusttavo Lima e Marília Mendonça!",
        "Lenda viva da cornaagem nacional! O troféu é todo seu!",
        "Corno de elite! Parabéns pelo empenho e dedicação ao gado!"
    ]
};

function gerarDiagnosticoVariado(porcentagem) {
    let listaBase;
    if (porcentagem === 0) listaBase = FRASES_CORNO.nivel0;
    else if (porcentagem <= 25) listaBase = FRASES_CORNO.nivelBaixo;
    else if (porcentagem <= 50) listaBase = FRASES_CORNO.nivelMedio;
    else if (porcentagem <= 85) listaBase = FRASES_CORNO.nivelAlto;
    else listaBase = FRASES_CORNO.nivelMaximo;

    return listaBase[Math.floor(Math.random() * listaBase.length)];
}

async function processarCorno(sock, msg) {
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

        if (comando === 'corno') {
            // 1. Identifica o JID correto do participante/alvo
            let alvo = msg.key.participant || msg.participant || msg.key.remoteJid;
            
            const respostaContexto = msg.message.extendedTextMessage?.contextInfo;
            if (respostaContexto?.participant) {
                alvo = respostaContexto.participant;
            }

            const mencionados = respostaContexto?.mentionedJid;
            if (mencionados && mencionados.length > 0) {
                alvo = mencionados[0];
            }

            // 2. Busca foto do WhatsApp do alvo; se não houver foto pública, utiliza a imagem 'corno' da pasta
            let imagemParaEnviar = null;
            try {
                const urlFoto = await sock.profilePictureUrl(alvo, 'image');
                imagemParaEnviar = { url: urlFoto };
            } catch (e) {
                const fotoLocal = obterFotoLocalBackup();
                if (fotoLocal) {
                    imagemParaEnviar = fs.readFileSync(fotoLocal);
                }
            }

            // 3. Calcula a porcentagem aleatória e o diagnóstico
            const porcentagem = obterPorcentagemAleatoria();
            const diagnostico = gerarDiagnosticoVariado(porcentagem);

            // 4. Monta a legenda
            const legenda = `🐂 MEDIDOR DE CORNO 🐂\n` +
                            `👤 Alvo: @${alvo.split('@')[0]}\n` +
                            `📊 porcetagem: ${porcentagem}%\n` +
                            `💬 Diagnóstico: ${diagnostico}`;

            // 5. Envia a imagem e a legenda
            if (imagemParaEnviar) {
                await sock.sendMessage(deQuem, { 
                    image: imagemParaEnviar,
                    caption: legenda,
                    mentions: [alvo] 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { 
                    text: legenda, 
                    mentions: [alvo] 
                }, { quoted: msg });
            }

            // 6. Envia o áudio configurado
            if (fs.existsSync(caminhoAudioCorno)) {
                await sock.sendMessage(deQuem, {
                    audio: fs.readFileSync(caminhoAudioCorno),
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true
                }, { quoted: msg });
            }
        }

    } catch (erro) {
        console.error("Erro no comando corno:", erro);
    }
}

module.exports = { processarCorno };