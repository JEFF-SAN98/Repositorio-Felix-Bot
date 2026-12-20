// comando.jogo/fiel.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

function extrairAlvo(msg, isGrupo, remetente) {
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
    nome: ['fiel', 'fidelidade'],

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
            if (textoLimpo !== `${prefixo}fiel` && textoLimpo !== `${prefixo}fidelidade`) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const alvo = extrairAlvo(msg, isGrupo, remetente);
            const tagAlvo = `@${alvo.replace(/[^0-9]/g, '')}`;

            const porcentagem = Math.floor(Math.random() * 101);
            const blocos = Math.round(porcentagem / 10);
            const barra = `[${'💚'.repeat(blocos)}${'⬜'.repeat(10 - blocos)}] ${porcentagem}%`;

            let diagnostico = 'Fidelidade mediana: dá pra confiar, mas não deixa vacilar.';
            if (porcentagem >= 85) {
                diagnostico = 'Fiel até o fim! Pode fechar os olhos que não trai.';
            } else if (porcentagem >= 60) {
                diagnostico = 'Bem fiel, mantém a postura na maior parte do tempo.';
            } else if (porcentagem >= 30) {
                diagnostico = 'Fidelidade duvidosa... melhor ficar de olho aberto.';
            } else {
                diagnostico = 'Alerta de vacilo máximo! A fidelidade passou longe.';
            }

            const resposta = `💍 *MEDIDOR DE FIDELIDADE — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Alvo:* ${tagAlvo}\n` +
                             `📊 *Nível:* ${barra}\n` +
                             `💬 *Diagnóstico:* ${diagnostico}`;

            await sock.sendMessage(from, {
                text: resposta,
                mentions: [alvo]
            }, { quoted: msg });
        } catch (erro) {
            console.error('Erro no comando fiel:', erro);
            registrarErro(erro, 'fiel');
        }
    }
};