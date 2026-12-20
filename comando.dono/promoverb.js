const path = require('path');
const fs = require('fs');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

function extrairAlvo(msg, args) {
    let alvoRaw = null;

    const msgRespondida = msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (msgRespondida) {
        alvoRaw = msgRespondida;
    } else {
        const mencoes = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid;
        if (mencoes && mencoes.length > 0) {
            alvoRaw = mencoes[0];
        } else if (args.length > 0) {
            const numeroLimpo = args.join('').replace(/[^0-9]/g, '');
            if (numeroLimpo.length >= 8) alvoRaw = `${numeroLimpo}@s.whatsapp.net`;
        }
    }

    if (alvoRaw) {
        const numeroApenas = alvoRaw.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
        if (numeroApenas.length >= 8) return `${numeroApenas}@s.whatsapp.net`;
    }

    return null;
}

async function processarComandos(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;
       if (deQuem === 'status@broadcast') return;

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.startsWith(prefixoBot)) return;

        const corpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
        const comando = corpoComando.shift().toLowerCase();
        const args = corpoComando;

        if (comando === 'promoverb' || comando === 'prot' || comando === 'addadmb') {
            const quemMandouRaw = msg.key.participant || deQuem;
            const quemMandou = quemMandouRaw.split(':')[0].split('@')[0] + '@s.whatsapp.net';

            // Permissão: APENAS o Dono principal do bot
            const idDonoBot = dadosDono.idDono;
            const ehDonoBot = quemMandou === idDonoBot || quemMandouRaw === idDonoBot;

            if (!ehDonoBot) {
                return sock.sendMessage(deQuem, { text: '❌ Apenas o Dono do Bot pode usar este comando!' }, { quoted: msg });
            }

            const alvo = extrairAlvo(msg, args);
            if (!alvo) {
                return sock.sendMessage(deQuem, { text: '⚠️ Marque a mensagem, mencione com @ ou digite o número para promover a ADM do Bot!' }, { quoted: msg });
            }

            const caminhoAdmsJs = path.join(__dirname, '../configure/dono/adms.js');
            delete require.cache[require.resolve(caminhoAdmsJs)];
            const admsAtuais = require(caminhoAdmsJs);

            let lista = Array.isArray(admsAtuais.idsAdms) ? [...admsAtuais.idsAdms] : [];

            if (lista.includes(alvo)) {
                return sock.sendMessage(deQuem, { text: '⚠️ Este usuário já é um ADM do Bot!' }, { quoted: msg });
            }

            // Insere na primeira posição vazia ("") ou no final
            const indexVazio = lista.findIndex(id => id === "" || !id);
            if (indexVazio !== -1) {
                lista[indexVazio] = alvo;
            } else {
                lista.push(alvo);
            }

            const linhasFormatadas = lista.map((id, idx) => `        "${id}", // ADM ${idx + 1}`).join('\n');
            const novoConteudo = `// configure/dono/adms.js\nmodule.exports = {\n    // Lista com os IDs dos Administradores do Bot\n    idsAdms: [\n${linhasFormatadas}\n    ]\n};\n`;

            fs.writeFileSync(caminhoAdmsJs, novoConteudo, 'utf-8');

            return await sock.sendMessage(deQuem, {
                text: `✅ O usuário @${alvo.split('@')[0]} foi promovido a **ADM do Bot** com sucesso!`,
                mentions: [alvo]
            }, { quoted: msg });
        }
    } catch (erro) {
        console.log("\n================ ERRO PROMOVERB ================");
        console.error(erro);
        console.log("=================================================\n");
    }
}

module.exports = { processarComandos };