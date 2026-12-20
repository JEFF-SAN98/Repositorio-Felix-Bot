// comando/gay.js
const path = require('path');
const fs = require('fs');
const Jimp = require('jimp-legacy');
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Caminho para buscar fotos de backup se o alvo não tiver foto pública
const pastaFotos = path.join(process.cwd(), 'caminho', 'fotos');

function obterFotoLocalBackup() {
    if (!fs.existsSync(pastaFotos)) {
        fs.mkdirSync(pastaFotos, { recursive: true });
    }
    
    const extensoes = ['gay.png', 'gay.jpg', 'padrao.png', 'padrao.jpg', 'padrao.jpeg', 'padrao.webp'];
    for (const ext of extensoes) {
        const caminhoFoto = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoFoto)) {
            return caminhoFoto;
        }
    }

    const arquivos = fs.readdirSync(pastaFotos);
    const fotoEncontrada = arquivos.find(file => /\.(png|jpe?g|webp)$/i.test(file));
    if (fotoEncontrada) {
        return path.join(pastaFotos, fotoEncontrada);
    }

    return null;
}

function obterPorcentagemAleatoria() {
    return Math.floor(Math.random() * 100) + 1;
}

// 🌈 FUNÇÃO QUE APLICA AS FAIXAS HORIZONTAIS DE ARCO-ÍRIS IDÊNTICO À REFERÊNCIA
async function aplicarEfeitoArcoiris(bufferOuUrl) {
    try {
        const imagem = await Jimp.read(bufferOuUrl);
        imagem.resize(500, 500); // Padroniza o tamanho para quadrado

        const largura = 500;
        const altura = 500;

        // Cores clássicas do arco-íris em faixas horizontais
        const cores = [
            { r: 255, g: 0, b: 0, a: 110 },       // Vermelho
            { r: 255, g: 127, b: 0, a: 110 },     // Laranja
            { r: 255, g: 255, b: 0, a: 110 },     // Amarelo
            { r: 0, g: 255, b: 0, a: 110 },       // Verde
            { r: 0, g: 0, b: 255, a: 110 },       // Azul
            { r: 139, g: 0, b: 255, a: 110 }      // Roxo/Violeta
        ];

        const alturaFaixa = Math.ceil(altura / cores.length);

        // Varre pixel por pixel aplicando as faixas horizontais com transparência ideal
        imagem.scan(0, 0, largura, altura, function (x, y, idx) {
            const indexCor = Math.floor(y / alturaFaixa);
            const cor = cores[indexCor < cores.length ? indexCor : cores.length - 1];
            
            // Mescla a cor da faixa horizontal com a foto de fundo (mantendo o rosto visível, mas com as cores bem marcadas)
            const alpha = 0.45; // Força do efeito
            this.bitmap.data[idx + 0] = Math.round(this.bitmap.data[idx + 0] * (1 - alpha) + cor.r * alpha);
            this.bitmap.data[idx + 1] = Math.round(this.bitmap.data[idx + 1] * (1 - alpha) + cor.g * alpha);
            this.bitmap.data[idx + 2] = Math.round(this.bitmap.data[idx + 2] * (1 - alpha) + cor.b * alpha);
        });

        return await imagem.getBufferAsync(Jimp.MIME_PNG);
    } catch (e) {
        console.error("Erro ao aplicar efeito arco-íris:", e);
        return null;
    }
}

// Lista de diagnósticos do Gayômetro
const FRASES_GAY = {
    nivelBaixo: [
        "Hetero top de sapatênis... por enquanto!",
        "Um toque suave de vaidade, nada demais.",
        "Apenas escuta pop escondido no fone.",
        "100% hétero no papel, mas chora vendo filme dramático."
    ],
    nivelMedio: [
        "Gosta de um brilho e de ser o centro das atenções!",
        "O gayômetro apitou de leve, mas disfarçou bem.",
        "Conhece todas as divas pop de cor!",
        "Já tem a playlist secreta no Spotify."
    ],
    nivelAlto: [
        "O arco-íris já brilha forte por onde passa!",
        "Nível purpurina ativado com sucesso! 🌈",
        "A gayzice exala a 100 metros de distância!",
        "Presença VIP em todas as festas de respeito!"
    ],
    nivelMaximo: [
        "SUPREMO GAY KING! 👑🌈 Brilha mais que o sol!",
        "100% purpurinado! Ícone supremo da comunidade!",
        "Lorde do Arco-Íris! Nenhum filtro consegue segurar esse brilho!",
        "Passou do nível máximo, criou uma nova escala de gayzice!"
    ]
};

function gerarDiagnosticoGay(porcentagem) {
    let listaBase;
    if (porcentagem <= 25) listaBase = FRASES_GAY.nivelBaixo;
    else if (porcentagem <= 50) listaBase = FRASES_GAY.nivelMedio;
    else if (porcentagem <= 85) listaBase = FRASES_GAY.nivelAlto;
    else listaBase = FRASES_GAY.nivelMaximo;

    return listaBase[Math.floor(Math.random() * listaBase.length)];
}

async function processarGay(sock, msg) {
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

        if (comando === 'gay') {
            // 1. Prioridade do Alvo: Resposta > Menção (@) > Autor
            let alvo = msg.key.participant || msg.participant || msg.key.remoteJid;
            
            const respostaContexto = msg.message.extendedTextMessage?.contextInfo;
            if (respostaContexto?.participant) {
                alvo = respostaContexto.participant;
            }

            const mencionados = respostaContexto?.mentionedJid;
            if (mencionados && mencionados.length > 0) {
                alvo = mencionados[0];
            }

            // 2. Puxa a foto real de perfil do WhatsApp do alvo; se não tiver, pega o backup local
            let imagemBruta = null;
            try {
                const urlFoto = await sock.profilePictureUrl(alvo, 'image');
                imagemBruta = urlFoto;
            } catch (e) {
                const fotoLocal = obterFotoLocalBackup();
                if (fotoLocal) {
                    imagemBruta = fotoLocal;
                }
            }

            // 3. Aplica o efeito de faixas horizontais de arco-íris sobre a foto
            let imagemParaEnviar = null;
            if (imagemBruta) {
                imagemParaEnviar = await aplicarEfeitoArcoiris(imagemBruta);
            }

            // 4. Calcula porcentagem e pega a frase
            const porcentagem = obterPorcentagemAleatoria();
            const diagnostico = gerarDiagnosticoGay(porcentagem);

            // 5. Monta a legenda
            const legenda = `🌈 MEDIDOR GAY 🌈\n` +
                            `👤 Alvo: @${alvo.split('@')[0]}\n` +
                            `📊 Porcentagem: ${porcentagem}%\n` +
                            `💬 Diagnóstico: ${diagnostico}`;

            // 6. Envia a foto processada + legenda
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
        }

    } catch (erro) {
        console.error("Erro no comando gay:", erro);
    }
}

module.exports = { processarGay };