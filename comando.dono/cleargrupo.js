// comando/cleargrupo.js
const dadosPrefixo = require('../configure/dono/prefixo.js');

async function processarClearGrupo(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        
        // Verifica se é grupo
        if (!deQuem.endsWith('@g.us')) {
          //  await sock.sendMessage(deQuem, { text: "⚠️ Este comando só pode ser usado em grupos!" }, { quoted: msg });
            return;
        }

        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const args = textoRecebido.trim().slice(prefixoBot.length).trim().split(/ +/);
        if (args.shift().toLowerCase() === 'cleargrupo') {
            // Verifica se quem enviou é admin
            const metadata = await sock.groupMetadata(deQuem);
            const autor = msg.key.participant || msg.participant;
            const participanteAutor = metadata.participants.find(p => p.id === autor);
            const isAdmin = participanteAutor?.admin === 'admin' || participanteAutor?.admin === 'superadmin';

            if (!isAdmin) {
                await sock.sendMessage(deQuem, { text: "❌ Apenas administradores do grupo podem usar este comando!" }, { quoted: msg });
                return;
            }

            await sock.sendMessage(deQuem, { text: "🧹 **FAXINA DO GOKU BLACK** 🧹\n\nO ambiente foi purificado de mensagens indesejadas!" }, { quoted: msg });
        }
    } catch (e) { console.error(e); }
}

module.exports = { processarClearGrupo };