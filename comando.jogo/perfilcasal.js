// comando/perfilcasal.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { obterCasamento } = require('../configure/casamento.js');

function calcularTempoJuntos(dataInicio) {
    const inicio = new Date(dataInicio);
    const agora = new Date();
    const diffEmMs = Math.abs(agora - inicio);
    
    const dias = Math.floor(diffEmMs / (1000 * 60 * 60 * 24));
    const horas = Math.floor((diffEmMs / (1000 * 60 * 60)) % 24);
    
    return `${dias} dia(s) e ${horas} hora(s)`;
}

async function processarPerfilCasal(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || msg.key.remoteJid;

        const textoRecebido = (
            msg.message.conversation || 
            msg.message.extendedTextMessage?.text || ''
        ).trim().toLowerCase();

        const prefixoBot = dadosPrefixo.prefixo;

        if (textoRecebido.startsWith(`${prefixoBot}perfilcasal`) || textoRecebido.startsWith(`${prefixoBot}casal`)) {
            let alvo = msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || remetente;
            const dadosCasamento = obterCasamento(alvo);

            if (!dadosCasamento) {
                const msgErro = alvo === remetente ? '❌ Você não está casado(a)!' : '❌ Esta pessoa não está casada!';
                return await sock.sendMessage(deQuem, { text: msgErro }, { quoted: msg });
            }

            const conjuge = dadosCasamento.conjuge;
            const tempoJuntos = calcularTempoJuntos(dadosCasamento.data);

            const textoCartao = `👩‍❤️‍👨 *CARTÃO DO CASAL* 👩‍❤️‍👨\n\n` +
                `👤 *Cônjuge 1:* @${alvo.split('@')[0]}\n` +
                `👤 *Cônjuge 2:* @${conjuge.split('@')[0]}\n` +
                `💍 *Aliança:* ${dadosCasamento.anel || 'Prata'}\n` +
                `❤️ *Nível de Amor:* ${dadosCasamento.nivelAmor || 1}\n` +
                `⏳ *Juntos há:* ${tempoJuntos}`;

            return await sock.sendMessage(deQuem, {
                text: textoCartao,
                mentions: [alvo, conjuge]
            }, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro no comando Perfil Casal:", erro);
    }
}

module.exports = { processarPerfilCasal };