// comando/prefixo.js
const path = require('path');
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarPrefixo(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;

        // Aceita o comando digitado com o prefixo ou apenas a palavra "prefixo" solta
        const textoLimpo = textoRecebido.trim().toLowerCase();
        const comandoComPrefixo = `${prefixoBot}prefixo`.toLowerCase();

        if (textoLimpo === comandoComPrefixo || textoLimpo === 'prefixo') {
            
            // Reação opcional no comando
            await sock.sendMessage(deQuem, { react: { text: '⚙️', key: msg.key } });

            // Layout estilizado idêntico ao da imagem
            const resposta = `╭─────────────────⚙️
│ 🌸 » ⚙️ *Meu Prefixo Atual:*
│ 🌸 » [ *${prefixoBot}* ]
│ 🌸 » Exemplo de uso: *${prefixoBot}menu*
╰─────────────────⚙️`;

            // Envia respondendo a mensagem do usuário (quoted: msg)
            await sock.sendMessage(deQuem, { text: resposta }, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro no comando prefixo:", erro);
    }
}

module.exports = { processarPrefixo };