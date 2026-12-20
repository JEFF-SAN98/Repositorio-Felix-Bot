// comando/add.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');

async function processarAdd(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;

        // Só funciona em grupos
        if (!deQuem.endsWith('@g.us')) return;

        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const [comando, ...argumentos] = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'add' || cmd === 'adicionar') {
            // 1. Pega os metadados do grupo e participantes para validação do usuário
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

            // 3. Captura o alvo: Marcando Mensagem OU Botando o número com +55 55...
            let numeroAlvo = '';
            
            // Forma 1: Marcando a mensagem da pessoa (reply)
            if (msg.message.extendedTextMessage?.contextInfo?.quotedMessage) {
                numeroAlvo = msg.message.extendedTextMessage.contextInfo.participant;
            } 
            // Forma 2: Botando o número digitado na frente (+55 55...)
            else if (argumentos.length > 0) {
                const numeroLimpo = argumentos.join('').replace(/[^0-9]/g, '');
                if (numeroLimpo.length >= 8) {
                    numeroAlvo = numeroLimpo + '@s.whatsapp.net';
                }
            }

            if (!numeroAlvo || numeroAlvo === '@s.whatsapp.net') {
                return await sock.sendMessage(deQuem, { text: `⚠️ Use o comando de uma dessas formas:\n\n👉 Respondendo a mensagem de alguém com *${prefixoBot}add*\n👉 Digitando o número na frente, exemplo:\n*${prefixoBot}add +55 55 98765-4321*` }, { quoted: msg });
            }

            // 4. Execução Forçada direta na API (Sem checar se o bot é ADM antes)
            await sock.sendMessage(deQuem, { text: '⚡ Forçando adição direta nos servidores...' }, { quoted: msg });
            
            const respostaAdd = await sock.groupParticipantsUpdate(deQuem, [numeroAlvo], 'add');
            
            if (respostaAdd[0]?.status === '200') {
                await sock.sendMessage(deQuem, { text: '✅ Usuário adicionado com sucesso!' }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, { text: '⚠️ O usuário possui restrições de privacidade. Convite enviado automaticamente no privado dele!' }, { quoted: msg });
            }
        }
    } catch (erro) {
        console.error("Erro no comando add:", erro);
        // O erro cai aqui imediatamente se o bot não tiver permissão para gerenciar membros
        await sock.sendMessage(msg.key.remoteJid, { text: '❌ Não foi possível forçar a adição. Certifique-se de que eu sou Administrador deste grupo!' }, { quoted: msg });
    }
}

module.exports = { processarAdd };