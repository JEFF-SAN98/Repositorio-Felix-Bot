// comando/ban.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');

async function processarBan(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;

        // Só funciona em grupos
        if (!deQuem.endsWith('@g.us')) return;

        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'ban' || cmd === 'banir' || cmd === 'kick') {
            // 1. Pega os metadados para saber quem é quem
            const grupoMetadata = await sock.groupMetadata(deQuem);
            const participantes = grupoMetadata.participants;

            // 2. Validação: Quem enviou é Dono ou ADM?
            const remetenteBruto = msg.key.participant || msg.key.remoteJid || '';
            const numeroRemetenteLimpo = remetenteBruto.split('@')[0].replace(/[^0-9]/g, '');

            const donoBruto = String(dadosDono?.idDono || '');
            const numeroDonoLimpo = donoBruto.split('@')[0].replace(/[^0-9]/g, '');

            const EU_SOU_DONO = numeroRemetenteLimpo === numeroDonoLimpo;
            const EU_SOU_ADM = participantes.some(p => p.id === remetenteBruto && (p.admin === 'admin' || p.admin === 'superadmin'));

            if (!EU_SOU_DONO && !EU_SOU_ADM) {
                return await sock.sendMessage(deQuem, { text: '❌ Apenas o Dono do Bot ou Administradores do grupo podem usar este comando!' }, { quoted: msg });
            }

            // 3. Captura quem vai ser banido: Mencionando com @ OR Marcando a mensagem
            let numeroAlvo = '';
            if (msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) {
                numeroAlvo = msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
            } else if (msg.message.extendedTextMessage?.contextInfo?.quotedMessage) {
                numeroAlvo = msg.message.extendedTextMessage.contextInfo.participant;
            }

            if (!numeroAlvo || numeroAlvo === '@s.whatsapp.net') {
                return await sock.sendMessage(deQuem, { text: `⚠️ Use o comando de uma dessas formas:\n\n👉 Mencionando o usuário: *${prefixoBot}ban @Arthur*\n👉 Respondendo a mensagem do usuário com *${prefixoBot}ban*` }, { quoted: msg });
            }

            // Evita auto-banimento
            const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
            if (numeroAlvo === botId) {
                return await sock.sendMessage(deQuem, { text: '❌ Eu não posso me banir do grupo!' }, { quoted: msg });
            }

            // 4. Execução Forçada sem checar se o bot é ADM antes
            await sock.sendMessage(deQuem, { text: '🔨 Forçando remoção direta nos servidores...' }, { quoted: msg });
            
            await sock.groupParticipantsUpdate(deQuem, [numeroAlvo], 'remove');
            
            await sock.sendMessage(deQuem, { text: '🚀 Removido com sucesso total!' }, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro no comando ban:", erro);
        // O erro agora é disparado aqui se o bot não tiver permissão de ADM no grupo
        await sock.sendMessage(msg.key.remoteJid, { text: '❌ Não foi possível forçar a remoção. Certifique-se de que eu sou Administrador deste grupo!' }, { quoted: msg });
    }
}

module.exports = { processarBan };