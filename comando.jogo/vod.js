// comando.jogo/vod.js
const fs = require('fs');
const path = require('path');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const VERDADES = [
    'Qual foi a coisa mais vergonhosa que você já fez na frente de alguém do grupo?',
    'Qual é a última mensagem que você apagou antes de alguém ver?',
    'Se você tivesse que namorar alguém deste grupo na zoeira, quem seria e por quê?',
    'Qual foi a maior mentira que você contou essa semana?',
    'Qual é o seu maior medo ou fobia secreta?',
    'Qual foi o pior mico que você já passou na escola, trabalho ou rua?',
    'Você já stalkeou alguém por mais de uma hora seguida? Quem?'
];

const DESAFIOS = [
    'Mande uma mensagem no grupo declarando amor eterno ao próximo membro que falar.',
    'Troque a foto do perfil ou o recado (bio) por 15 minutos por algo escolhido pelo grupo.',
    'Mande um áudio imitando uma voz de anime ou narrador de futebol por 5 segundos.',
    'Escreva uma frase elogiando o dono do bot sem usar a letra "A".',
    'Mande a última figurinha salva da sua galeria sem dar contexto.',
    'Faça uma rima de 4 linhas zoando o próprio azar no jogo.',
    'Responda às próximas 3 mensagens que mandarem no grupo como se fosse um robô.'
];

function obterPastaFotos() {
    if (caminhosMidia.fotos) return caminhosMidia.fotos;
    if (caminhosMidia.imagens) return caminhosMidia.imagens;
    if (caminhosMidia.gifs) return path.join(path.dirname(caminhosMidia.gifs), 'fotos');
    return path.join(process.cwd(), 'midia', 'fotos');
}

function encontrarFotoVod() {
    const pastaFotos = obterPastaFotos();
    const extensoes = ['.jpg', '.jpeg', '.png', '.webp'];

    for (const ext of extensoes) {
        const candidato = path.join(pastaFotos, `vod${ext}`);
        if (fs.existsSync(candidato)) {
            return candidato;
        }
    }

    return null;
}

async function enviarMidiaVod(sock, from, msg, texto, mentions) {
    const caminhoFoto = encontrarFotoVod();

    if (caminhoFoto) {
        try {
            await sock.sendMessage(from, {
                image: fs.readFileSync(caminhoFoto),
                caption: texto,
                mentions
            }, { quoted: msg });
            return;
        } catch (erroFoto) {
            console.error('Erro ao enviar foto do comando vod:', erroFoto);
            registrarErro(erroFoto, 'vod.foto');
        }
    }

    await sock.sendMessage(from, {
        text: texto,
        mentions
    }, { quoted: msg });
}

module.exports = {
    nome: ['verdadeoudesafio', 'vod'],

    async exec(sock, msg, comandoRecebido) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const prefixo = dadosPrefixo.prefixo || '/';

            const tipoMsg = Object.keys(msg.message)[0];
            const textoBruto = comandoRecebido ||
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text ||
                msg.message[tipoMsg]?.text ||
                msg.message[tipoMsg]?.caption || '';

            const texto = textoBruto.toString().trim();
            const textoLower = texto.toLowerCase();

            const cmdVod = `${prefixo}vod`;
            const cmdCompleto = `${prefixo}verdadeoudesafio`;

            let usado = null;
            if (textoLower.startsWith(cmdCompleto)) usado = cmdCompleto;
            else if (textoLower.startsWith(cmdVod)) usado = cmdVod;
            if (!usado) return;

            const argumento = texto.slice(usado.length).trim().toLowerCase();

            let modo = 'verdade';
            if (argumento === 'desafio' || argumento === 'd') {
                modo = 'desafio';
            } else if (argumento === 'verdade' || argumento === 'v') {
                modo = 'verdade';
            } else {
                modo = Math.random() < 0.5 ? 'verdade' : 'desafio';
            }

            const lista = modo === 'verdade' ? VERDADES : DESAFIOS;
            const sorteada = lista[Math.floor(Math.random() * lista.length)];

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const tagJogador = `@${remetente.replace(/[^0-9]/g, '')}`;

            const tituloModo = modo === 'verdade' ? '🗣️ VERDADE' : '🔥 DESAFIO';
            const resposta = `🎯 *VERDADE OU DESAFIO — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Jogador:* ${tagJogador}\n` +
                             `📌 *Modo:* *${tituloModo}*\n` +
                             `💬 *Prompt:* ${sorteada}\n\n` +
                             `_Dica: Use *${usado} verdade* ou *${usado} desafio* para escolher o modo._`;

            await enviarMidiaVod(sock, from, msg, resposta, [remetente]);
        } catch (erro) {
            console.error('Erro no comando vod:', erro);
            registrarErro(erro, 'vod');
        }
    }
};