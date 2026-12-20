// comando.adm/grupooff.js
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

async function executarGrupoOff(sock, msg) {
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

        // Aceita: /grupooff, /grupo off, /grupo f, /grup f, /grupf
        const ehComandoFechar =
            cmdPrincipal === 'grupooff' ||
            cmdPrincipal === 'grupf' ||
            ((cmdPrincipal === 'grupo' || cmdPrincipal === 'grup') && (arg1 === 'off' || arg1 === 'f'));

        if (!ehComandoFechar) return;

        const idDonoLimpo = dadosDono.idDono ? dadosDono.idDono.replace(/\D/g, '') : '';
        const senderLimpo = sender.replace(/\D/g, '');
        const ehDono = Boolean(idDonoLimpo && senderLimpo === idDonoLimpo);

        const metadata = await sock.groupMetadata(from);
        const participantes = metadata.participants || [];
        const ehAdmin = ehParticipanteAdmin(participantes, sender);

        if (!ehDono && !ehAdmin) {
            return await sock.sendMessage(from, {
                text: '❌ Apenas *ADMs do grupo* ou o *Dono do bot* podem fechar o grupo!'
            }, { quoted: msg });
        }

        await sock.groupSettingUpdate(from, 'announcement');
        return await sock.sendMessage(from, {
            text: '🔒 *Grupo fechado (OFF)!* Apenas administradores podem enviar mensagens agora.'
        }, { quoted: msg });
    } catch (err) {
        console.error('[Erro comando grupooff]:', err);
        await sock.sendMessage(msg.key.remoteJid, {
            text: '⚠️ Não foi possível fechar o grupo. Verifique se o bot é *ADM* neste grupo!'
        }, { quoted: msg });
    }
}

module.exports = {
    nome: ['grupooff', 'grupf'],
    exec: executarGrupoOff,
    processarComandos: executarGrupoOff
};