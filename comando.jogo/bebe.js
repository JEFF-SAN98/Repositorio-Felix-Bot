// comando.jogo/bebe.js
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

function encontrarFotoBebe() {
    const pastaFotos = obterPastaFotos();
    const extensoes = ['.jpg', '.jpeg', '.png', '.webp'];

    for (const ext of extensoes) {
        const candidato = path.join(pastaFotos, `bebe${ext}`);
        if (fs.existsSync(candidato)) {
            return candidato;
        }
    }

    return null;
}

async function enviarMidiaBebe(sock, from, msg, texto, mentions) {
    const caminhoFoto = encontrarFotoBebe();

    if (caminhoFoto) {
        try {
            await sock.sendMessage(from, {
                image: fs.readFileSync(caminhoFoto),
                caption: texto,
                mentions
            }, { quoted: msg });
            return;
        } catch (erroFoto) {
            console.error('Erro ao enviar foto do comando bebe:', erroFoto);
            registrarErro(erroFoto, 'bebe.foto');
        }
    }

    await sock.sendMessage(from, {
        text: texto,
        mentions
    }, { quoted: msg });
}

function extrairAlvo(msg, remetente) {
    const m = msg.message || {};
    const contextInfo =
        m.extendedTextMessage?.contextInfo ||
        m.imageMessage?.contextInfo ||
        m.videoMessage?.contextInfo ||
        m.documentMessage?.contextInfo ||
        null;

    const mencionados = contextInfo?.mentionedJid;
    if (Array.isArray(mencionados) && mencionados.length > 0) {
        return mencionados[0];
    }

    if (contextInfo?.participant) {
        return contextInfo.participant;
    }

    return remetente;
}

module.exports = {
    nome: ['bebe', 'bebum', 'cachaceiro'],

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

            const textoLimpo = textoBruto.toString().trim().toLowerCase();
            if (
                textoLimpo !== `${prefixo}bebe` &&
                textoLimpo !== `${prefixo}bebum` &&
                textoLimpo !== `${prefixo}cachaceiro`
            ) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const alvo = extrairAlvo(msg, remetente);
            const tagAlvo = `@${alvo.replace(/[^0-9]/g, '')}`;

            const porcentagem = Math.floor(Math.random() * 101);
            const blocos = Math.round(porcentagem / 10);
            const barra = `[${'🍺'.repeat(blocos)}${'⬜'.repeat(10 - blocos)}] ${porcentagem}%`;

            let diagnostico = 'Bebe socialmente: toma uma e já pede água.';
            if (porcentagem >= 85) {
                diagnostico = 'Patrono do boteco! O fígado já tá pedindo folga.';
            } else if (porcentagem >= 60) {
                diagnostico = 'Resenha garantida: abre uma e já esquece a hora de ir embora.';
            } else if (porcentagem >= 30) {
                diagnostico = 'Aguenta o tranco, mas não exagera na mistura.';
            } else {
                diagnostico = 'Quase só no guaraná e na água com gás!';
            }

            const resposta = `🍻 *MEDIDOR DE CACHACEIRO — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Alvo:* ${tagAlvo}\n` +
                             `📊 *Nível:* ${barra}\n` +
                             `💬 *Diagnóstico:* ${diagnostico}`;

            await enviarMidiaBebe(sock, from, msg, resposta, [alvo]);
        } catch (erro) {
            console.error('Erro no comando bebe:', erro);
            registrarErro(erro, 'bebe');
        }
    }
};