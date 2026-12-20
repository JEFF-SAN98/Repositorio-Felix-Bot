// comando.jogo/chance.js
const fs = require('fs');
const path = require('path');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

function obterPastaFotos() {
    if (caminhosMidia.fotos) return caminhosMidia.fotos;
    if (caminhosMidia.imagens) return caminhosMidia.imagens;
    if (caminhosMidia.gifs) return path.join(path.dirname(caminhosMidia.gifs), 'fotos');
    return path.join(process.cwd(), 'midia', 'fotos');
}

function encontrarFotoChance() {
    const pastaFotos = obterPastaFotos();
    const extensoes = ['.jpg', '.jpeg', '.png', '.webp'];

    for (const ext of extensoes) {
        const candidato = path.join(pastaFotos, `chance${ext}`);
        if (fs.existsSync(candidato)) {
            return candidato;
        }
    }

    return null;
}

async function enviarMidiaChance(sock, from, msg, texto) {
    const caminhoFoto = encontrarFotoChance();

    if (caminhoFoto) {
        try {
            await sock.sendMessage(from, {
                image: fs.readFileSync(caminhoFoto),
                caption: texto
            }, { quoted: msg });
            return;
        } catch (erroFoto) {
            console.error('Erro ao enviar foto do comando chance:', erroFoto);
            registrarErro(erroFoto, 'chance.foto');
        }
    }

    await sock.sendMessage(from, { text: texto }, { quoted: msg });
}

module.exports = {
    nome: ['chance'],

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

            if (!textoLower.startsWith(`${prefixo}chance`)) return;

            const pergunta = texto.slice(`${prefixo}chance`.length).trim();
            if (!pergunta) {
                return await sock.sendMessage(from, {
                    text: `❌ Digite o que você quer testar!\nExemplo: *${prefixo}chance eu ficar milionário ainda hoje*`
                }, { quoted: msg });
            }

            const porcentagem = Math.floor(Math.random() * 101);
            const blocos = Math.round(porcentagem / 10);
            const barra = `[${'🔥'.repeat(blocos)}${'⬜'.repeat(10 - blocos)}] ${porcentagem}%`;

            let veredito = 'Tá meio fraco, mas vai que cola...';
            if (porcentagem >= 80) {
                veredito = 'Quase certeza absoluta! Só vai!';
            } else if (porcentagem >= 50) {
                veredito = 'Tem jogo! A sorte tá dando uma moral.';
            } else if (porcentagem >= 25) {
                veredito = 'Difícil, mas milagres acontecem.';
            } else {
                veredito = 'Esquece isso, irmão... o universo disse não.';
            }

            const resposta = `🎲 *MEDIDOR DE CHANCE — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `📌 *Pergunta:* ${pergunta}\n` +
                             `📊 *Probabilidade:* ${barra}\n` +
                             `💬 *Veredito:* ${veredito}`;

            await enviarMidiaChance(sock, from, msg, resposta);
        } catch (erro) {
            console.error('Erro no comando chance:', erro);
            registrarErro(erro, 'chance');
        }
    }
};