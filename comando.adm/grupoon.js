// comando.adm/grupoon.js
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

function ehParticipanteAdmin(participantes, sender) {
    const senderLimpo = (sender || '').replace(/\D/g, '');
    if (!senderLimpo) return false;

    return participantes.some((p) => {
        const isAdmin = p.admin === 'admin' || p.admin === 'superadmin';
        if (!isAdmin) return false;

        const idLimpo = (p.id || '').replace(/\D/g, '');
        const lidLimpo = (p.lid || '').replace(/\D/g, '');

        return (idLimpo && idLimpo === senderLimpo) || (lidLimpo && lidLimpo === senderLimpo);
    });
}

async function executarGrupoOn(sock, msg) {
    try {
        if (!msg || !msg.message) return;

        const from = msg.key.remoteJid;
        if (!from || !from.endsWith('@g.us')) return;

        const sender = msg.key.participant || msg.participant || from;
        const type = Object.keys(msg.message)[0];
        if (!type) return;

        const body = (type === 'conversation') ? msg.message.conversation :
                     (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text :
                     (type === 'imageMessage') ? msg.message.imageMessage?.caption :
                     (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

        const textoLimpo = (body || '').toString().trim();
        const prefixo = dadosPrefixo.prefixo || '/';
        if (!textoLimpo.startsWith(prefixo)) return;

        const semPrefixo = textoLimpo.slice(prefixo.length).trim().toLowerCase();
        const partes = semPrefixo.split(/ +/);
        const cmdPrincipal = partes[0] || '';
        const arg1 = partes[1] || '';

        // Aceita: /grupoon, /grupo on, /grupo a, /grup a, /grupa
        const ehComandoAbrir =
            cmdPrincipal === 'grupoon' ||
            cmdPrincipal === 'grupa' ||
            ((cmdPrincipal === 'grupo' || cmdPrincipal === 'grup') && (arg1 === 'on' || arg1 === 'a'));

        if (!ehComandoAbrir) return;

        const idDonoLimpo = dadosDono.idDono ? dadosDono.idDono.replace(/\D/g, '') : '';
        const senderLimpo = sender.replace(/\D/g, '');
        const ehDono = Boolean(idDonoLimpo && senderLimpo === idDonoLimpo);

        const metadata = await sock.groupMetadata(from);
        const participantes = metadata.participants || [];
        const ehAdmin = ehParticipanteAdmin(participantes, sender);

        if (!ehDono && !ehAdmin) {
            return await sock.sendMessage(from, {
                text: '❌ Apenas *ADMs do grupo* ou o *Dono do bot* podem abrir o grupo!'
            }, { quoted: msg });
        }

        await sock.groupSettingUpdate(from, 'not_announcement');
        return await sock.sendMessage(from, {
            text: '🔓 *Grupo aberto (ON)!* Todos os membros já podem enviar mensagens.'
        }, { quoted: msg });
    } catch (err) {
        console.error('[Erro comando grupoon]:', err);
        await sock.sendMessage(msg.key.remoteJid, {
            text: '⚠️ Não foi possível abrir o grupo. Verifique se o bot é *ADM* neste grupo!'
        }, { quoted: msg });
    }
}

module.exports = {
    nome: ['grupoon', 'grupa'],
    exec: executarGrupoOn,
    processarComandos: executarGrupoOn
};