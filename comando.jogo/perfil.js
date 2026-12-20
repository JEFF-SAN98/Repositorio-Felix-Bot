// comando/perfil.js
const path = require('path');
const fs = require('fs');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

const caminhoFrases = path.join(__dirname, '..', 'configure', 'frases_perfil.json');
const caminhoHistorico = path.join(__dirname, '..', 'configure', 'historico_frases.json');
const caminhoRank = path.join(__dirname, '..', 'configure', 'rank_mensagens.json');

// Memória local de frases já enviadas
let historicoFrases = {};

if (fs.existsSync(caminhoHistorico)) {
    try {
        historicoFrases = JSON.parse(fs.readFileSync(caminhoHistorico, 'utf-8'));
    } catch (e) {
        historicoFrases = {};
    }
}

function salvarHistorico() {
    try {
        fs.writeFileSync(caminhoHistorico, JSON.stringify(historicoFrases, null, 2), 'utf-8');
    } catch (e) {
        console.error("Erro ao salvar histórico de frases:", e);
    }
}

function obterFraseSemRepetir(plataforma, idUsuario) {
    if (!fs.existsSync(caminhoFrases)) {
        return "Dispositivo detectado com sucesso!";
    }

    try {
        const conteudo = fs.readFileSync(caminhoFrases, 'utf-8');
        const dadosFrases = JSON.parse(conteudo);
        const listaTotal = dadosFrases[plataforma] || dadosFrases['android'];

        if (!listaTotal || listaTotal.length === 0) {
            return "Dispositivo identificado!";
        }

        const chaveUsuario = `${idUsuario}_${plataforma}`;
        if (!historicoFrases[chaveUsuario]) {
            historicoFrases[chaveUsuario] = [];
        }

        let frasesDisponiveis = listaTotal.filter(frase => !historicoFrases[chaveUsuario].includes(frase));

        if (frasesDisponiveis.length === 0) {
            historicoFrases[chaveUsuario] = [];
            frasesDisponiveis = listaTotal;
        }

        const indiceSorteado = Math.floor(Math.random() * frasesDisponiveis.length);
        const fraseEscolhida = frasesDisponiveis[indiceSorteado];

        historicoFrases[chaveUsuario].push(fraseEscolhida);
        salvarHistorico();

        return fraseEscolhida;
    } catch (e) {
        console.error("Erro ao ler arquivo de frases:", e);
        return "Dispositivo identificado!";
    }
}

function obterPosicaoRank(idUsuario) {
    if (!fs.existsSync(caminhoRank)) return { posicao: 'Não ranqueado ❌', msgs: 0 };

    try {
        const dadosRank = JSON.parse(fs.readFileSync(caminhoRank, 'utf-8'));
        
        const usuariosOrdenados = Object.entries(dadosRank)
            .map(([id, info]) => ({ id, mensagens: info.mensagens || 0 }))
            .sort((a, b) => b.mensagens - a.mensagens);

        const index = usuariosOrdenados.findIndex(user => user.id === idUsuario);
        
        if (index === -1) {
            return { posicao: 'Não ranqueado ❌', msgs: 0 };
        }

        const posicaoReal = index + 1;
        const totalMsgs = usuariosOrdenados[index].mensagens;

        let iconePosicao = `_${posicaoReal}º lugar_ 🏆`;
        if (posicaoReal === 1) iconePosicao = '1º lugar 🥇';
        else if (posicaoReal === 2) iconePosicao = '2º lugar 🥈';
        else if (posicaoReal === 3) iconePosicao = '3º lugar 🥉';

        return { posicao: iconePosicao, msgs: totalMsgs };
    } catch (e) {
        return { posicao: 'Não ranqueado ❌', msgs: 0 };
    }
}

function obterFotoLocalBackup() {
    const pastaFotos = caminhosMidia.fotos;
    if (!fs.existsSync(pastaFotos)) {
        fs.mkdirSync(pastaFotos, { recursive: true });
    }

    const extensoesPerfil = ['perfil.png', 'perfil.jpg', 'perfil.jpeg', 'perfil.webp', 'tapa.jpg', 'padrao.jpg'];
    for (const ext of extensoesPerfil) {
        const caminhoTestado = path.join(pastaFotos, ext);
        if (fs.existsSync(caminhoTestado)) {
            return caminhoTestado;
        }
    }

    const arquivos = fs.readdirSync(pastaFotos);
    const fotoEncontrada = arquivos.find(file => /\.(png|jpe?g|webp)$/i.test(file));
    if (fotoEncontrada) {
        return path.join(pastaFotos, fotoEncontrada);
    }

    return null;
}

async function processarPerfil(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;

       if (deQuem === 'status@broadcast') return;

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        const textoLimpo = textoRecebido.trim();

        if (!textoLimpo.startsWith(prefixoBot)) return;

        const corpoComando = textoLimpo.slice(prefixoBot.length).trim().split(/ +/);
        const comando = corpoComando.shift().toLowerCase();

        if (['perfil', 'profile', 'pfp'].includes(comando)) {
            
            await sock.sendMessage(deQuem, { react: { text: '👤', key: msg.key } });

            const quemMandou = msg.key.participant || msg.participant || msg.key.remoteJid;

            let alvo = quemMandou;
            const respostaContexto = msg.message[tipoMensagem]?.contextInfo || msg.message.extendedTextMessage?.contextInfo;

            if (respostaContexto?.participant) {
                alvo = respostaContexto.participant;
            }

            const mencionados = respostaContexto?.mentionedJid;
            if (mencionados && mencionados.length > 0) {
                alvo = mencionados[0];
            }

            let plataforma = 'android';
            const idMensagem = msg.key.id || '';
            
            const isWebOficial = (idMensagem.startsWith('3EB0') && idMensagem.length === 18) || idMensagem.startsWith('BAE5');
            const isIosOficial = idMensagem.startsWith('3A') && idMensagem.length === 20;

            if (isIosOficial) {
                plataforma = 'ios';
            } else if (isWebOficial) {
                plataforma = 'web';
            } else {
                plataforma = 'android';
            }

            let nomePlataformaExibicao = 'Android 📱';
            if (plataforma === 'ios') nomePlataformaExibicao = 'iPhone (iOS) 🍎';
            if (plataforma === 'web') nomePlataformaExibicao = 'Computador / Web 💻';

            const zoeira = obterFraseSemRepetir(plataforma, alvo);
            const dadosRankUsuario = obterPosicaoRank(alvo);

            const legenda = `👤 *PERFIL DO USUÁRIO*\n\n` +
                            `🏷️ *Nome:* @${alvo.split('@')[0]}\n` +
                            `📱 *Dispositivo:* ${nomePlataformaExibicao}\n` +
                            `💬 *Zoeira:* ${zoeira}\n` +
                            `🏆 *Rank:* ${dadosRankUsuario.posicao} (*${dadosRankUsuario.msgs}* msgs)`;

            const listaMencoes = [alvo];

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

            if (imagemParaEnviar) {
                await sock.sendMessage(deQuem, { 
                    image: imagemParaEnviar,
                    caption: legenda,
                    mentions: listaMencoes 
                }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { 
                    text: legenda, 
                    mentions: listaMencoes 
                }, { quoted: msg });
            }
        }

    } catch (erro) {
        console.error("Erro no comando perfil:", erro);
    }
}

module.exports = { processarPerfil };