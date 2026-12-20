// comando.dono/boton.js
const { definirStatus } = require('../configure/gerenciadorSistemas.js');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

module.exports = {
    nome: ['boton'],

    async exec(sock, msg) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const sender = msg.key.participant || from;
            const type = Object.keys(msg.message)[0];
            if (!type) return;

            const body = (type === 'conversation') ? msg.message.conversation :
                         (type === 'extendedTextMessage') ? msg.message.extendedTextMessage?.text :
                         (type === 'imageMessage') ? msg.message.imageMessage?.caption :
                         (type === 'videoMessage') ? msg.message.videoMessage?.caption : '';

            const textoLimpo = (body || '').toString().trim();
            const prefixo = dadosPrefixo.prefixo || '/';
            if (!textoLimpo.startsWith(prefixo)) return;

            const comando = textoLimpo.slice(prefixo.length).trim().split(/ +/)[0].toLowerCase();
            if (comando !== 'boton') return;

            const idDonoLimpo = dadosDono.idDono ? dadosDono.idDono.replace(/\D/g, '') : '';
            const senderLimpo = sender.replace(/\D/g, '');
            const ehDono = Boolean(idDonoLimpo && senderLimpo.includes(idDonoLimpo));

            if (!ehDono) {
                return await sock.sendMessage(from, {
                    text: '❌ *Apenas o dono do bot* pode ligar o bot neste chat!'
                }, { quoted: msg });
            }

            definirStatus(from, 'bot', 1);
            return await sock.sendMessage(from, {
                text: '🟢 *Bot ligado* neste chat com sucesso!'
            }, { quoted: msg });
        } catch (err) {
            console.error('[Erro comando boton]:', err.message);
        }
    }
};