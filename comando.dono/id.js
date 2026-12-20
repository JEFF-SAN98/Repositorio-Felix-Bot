// comando/id.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarId(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        if (comando.toLowerCase() !== 'id') return;

        // 1. Verifica se marcou alguém com @mention
        let alvo = msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];

        // 2. Se não marcou, verifica se respondeu a mensagem de alguém (quoted)
        if (!alvo) {
            alvo = msg.message.extendedTextMessage?.contextInfo?.participant;
        }

        // 3. Se ainda assim não achou ninguém, o alvo é quem enviou o comando
        if (!alvo) {
            alvo = msg.key.participant || msg.key.remoteJid;
        }

        // Limpa o ID removendo o @s.whatsapp.net ou @g.us
        const idLimpo = alvo.split('@')[0];

        await sock.sendMessage(deQuem, { react: { text: '🪪', key: msg.key } });
        
        await sock.sendMessage(deQuem, { 
            text: `🆔 *ID SOLICITADO:* \`${idLimpo}\`` 
        }, { quoted: msg });

    } catch (erro) {
        console.error("Erro no comando ID:", erro);
    }
}

module.exports = { processarId };