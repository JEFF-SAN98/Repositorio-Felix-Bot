const path = require('path');
const fs = require('fs');
const dadosDono = require('../configure/dono/dono.js');
const dadosAdms = require('../configure/dono/adms.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

function extrairAlvo(msg, args) {
    let alvoRaw = null;

    // 1. Prioridade: Se respondeu a uma mensagem
    const msgRespondida = msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (msgRespondida) {
        alvoRaw = msgRespondida;
    } 
    // 2. Segunda opção: Se marcou alguém com @
    else {
        const mencoes = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid;
        if (mencoes && mencoes.length > 0) {
            alvoRaw = mencoes[0];
        } 
        // 3. Terceira opção: Se digitou o número com qualquer DDD ou código de país
        else if (args.length > 0) {
            const numeroLimpo = args.join('').replace(/[^0-9]/g, '');
            if (numeroLimpo.length >= 8) {
                alvoRaw = `${numeroLimpo}@s.whatsapp.net`;
            }
        }
    }

    if (alvoRaw) {
        // Limpa o ID mantendo apenas dígitos para formar o JID limpo
        const numeroApenas = alvoRaw.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
        if (numeroApenas.length >= 8) {
            return `${numeroApenas}@s.whatsapp.net`;
        }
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

        const ehGrupo = deQuem.endsWith('@g.us');
        const quemMandouRaw = msg.key.participant || deQuem;
        const quemMandou = quemMandouRaw.split(':')[0].split('@')[0] + '@s.whatsapp.net';

        if (comando === 'promover' || comando === 'promoveradm' || comando === 'promote') {
            if (!ehGrupo) return;

            // 1. Atualiza os metadados do grupo direto do servidor do WhatsApp
            const metadadosGrupo = await sock.groupMetadata(deQuem);
            const participantes = metadadosGrupo.participants;

            // 2. Validações de permissão do remetente
            const idDonoBot = dadosDono.idDono;
            const ehDonoBot = quemMandou === idDonoBot || quemMandouRaw === idDonoBot;
            const ehAdmNoAdmsJs = Array.isArray(dadosAdms.idsAdms) && (dadosAdms.idsAdms.includes(quemMandou) || dadosAdms.idsAdms.includes(quemMandouRaw));
            
            const caminhoSubDonos = path.join(__dirname, '../configure/dono/subdonos.json');
            let subDonos = [];
            if (fs.existsSync(caminhoSubDonos)) {
                subDonos = JSON.parse(fs.readFileSync(caminhoSubDonos, 'utf-8'));
            }
            const ehSubDonoBot = subDonos.includes(quemMandou) || subDonos.includes(quemMandouRaw);

            const dadosRemetente = participantes.find(p => p.id.split(':')[0].split('@')[0] === quemMandou.split('@')[0]);
            const ehAdminGrupo = dadosRemetente?.admin === 'admin' || dadosRemetente?.admin === 'superadmin';

            if (!ehDonoBot && !ehAdmNoAdmsJs && !ehSubDonoBot && !ehAdminGrupo) {
                return sock.sendMessage(deQuem, { text: '❌ Apenas o Dono/ADMs do bot ou Administradores do grupo podem usar este comando!' }, { quoted: msg });
            }

            const alvoExtraido = extrairAlvo(msg, args);
            if (!alvoExtraido) return sock.sendMessage(deQuem, { text: '⚠️ Marque a mensagem da pessoa, mencione com @ ou digite o número para promover!' }, { quoted: msg });

            // 3. Mapeia o participante dentro do grupo para aceitar qualquer número/DDD (com ou sem 9º dígito)
            const numApenas = alvoExtraido.split('@')[0].replace(/[^0-9]/g, '');
            const membroAlvo = participantes.find(p => {
                const idLimpo = p.id.replace(/[^0-9]/g, '');
                return idLimpo.includes(numApenas) || numApenas.includes(idLimpo);
            });

            const idFinal = membroAlvo ? membroAlvo.id : alvoExtraido;

            // 4. Executa a promoção diretamente no WhatsApp
            try {
                await sock.groupParticipantsUpdate(deQuem, [idFinal], 'promote');
                return await sock.sendMessage(deQuem, { 
                    text: `✅ O usuário @${idFinal.split('@')[0]} foi **promovido** a Administrador!`,
                    mentions: [idFinal]
                }, { quoted: msg });
            } catch (errPromote) {
                console.log("\n================ ERRO AO PROMOVER ================");
                console.error(errPromote);
                console.log("==================================================\n");

                return await sock.sendMessage(deQuem, { 
                    text: '❌ Erro ao promover! Verifique no terminal para detalhes ou remova/recoloque o Admin do bot no grupo.' 
                }, { quoted: msg });
            }
        }
    } catch (erro) {
        console.log("\n================ ERRO NO COMANDO ================");
        console.error(erro);
        console.log("=================================================\n");
    }
}

module.exports = { processarComandos };