// comando/casamento.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { verificarSimNao } = require('../util/respostas.js');
const { obterCasamento, registrarCasamento } = require('../configure/casamento.js');
const path = require('path');
const fs = require('fs');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const pedidosPendentes = new Map(); // deQuem -> { noivo, noiva }

async function processarCasamento(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        if (!deQuem) return;

        const ehGrupo = deQuem.endsWith('@g.us');
        const ehPrivado = deQuem.endsWith('@lid') ||
            deQuem.endsWith('@s.whatsapp.net');

        if (!ehGrupo && !ehPrivado) return;

        const meuJid = jidNormalizedUser(
            (deQuem.endsWith('@lid') ? sock.user?.lid : sock.user?.id)
            || sock.user?.id || ''
        );

        const remetente = jidNormalizedUser(
            msg.key.fromMe
                ? (msg.key.participant || meuJid)
                : (msg.key.participant || deQuem)
        );

        if (!remetente) return;

        const textoRecebido = (
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text ||
            msg.message.imageMessage?.caption || ''
        ).trim();

        const textoMin = textoRecebido.toLowerCase();
        const prefixoBot = dadosPrefixo.prefixo;

        // ==========================================
        // 1. FAZER O PEDIDO DE CASAMENTO (!casar / !casamento)
        // ==========================================
        if (textoMin.startsWith(`${prefixoBot}casamento`) || textoMin.startsWith(`${prefixoBot}casar`)) {
            const mencionado = msg.message.extendedTextMessage
                ?.contextInfo?.mentionedJid?.[0];

            const noiva = ehGrupo
                ? jidNormalizedUser(mencionado || '')
                : jidNormalizedUser(msg.key.fromMe ? deQuem : meuJid);

            if (!noiva) {
                return await sock.sendMessage(deQuem, {
                    text: `❌ Marque alguém para pedir em casamento! Exemplo: *${prefixoBot}casar @pessoa*`
                }, { quoted: msg });
            }

            if (noiva === remetente) {
                return await sock.sendMessage(deQuem, {
                    text: `❌ Você não pode casar consigo mesmo! 😂`
                }, { quoted: msg });
            }

            // Validação de cartório via banco de dados JSON
            const casadoRemetente = obterCasamento(remetente);
            if (casadoRemetente) {
                return await sock.sendMessage(deQuem, {
                    text: `❌ Você já é casado(a) com @${casadoRemetente.conjuge.split('@')[0]}! Divorcie-se primeiro.`,
                    mentions: [casadoRemetente.conjuge]
                }, { quoted: msg });
            }

            const casadoNoiva = obterCasamento(noiva);
            if (casadoNoiva) {
                return await sock.sendMessage(deQuem, {
                    text: `❌ @${noiva.split('@')[0]} já é casado(a) com @${casadoNoiva.conjuge.split('@')[0]}!`,
                    mentions: [noiva, casadoNoiva.conjuge]
                }, { quoted: msg });
            }

            // Armazena na memória temporária
            pedidosPendentes.set(deQuem, { noivo: remetente, noiva });

            const p1 = remetente.split('@')[0];
            const p2 = noiva.split('@')[0];

            await sock.sendMessage(deQuem, { react: { text: '💍', key: msg.key } });

            const legendaPedido = `🌹 *PEDIDO DE CASAMENTO* 🌹\n\n` +
                `@${p1} está pedindo a mão de @${p2} em casamento!\n\n` +
                `💍 @${p2}, você aceita?\n\n` +
                `━━━━━━━━━━━━━━━━━━━━\n` +
                `✅ Para aceitar responda: *sim* (ou *${prefixoBot}sim*)\n` +
                `❌ Para recusar responda: *não* (ou *${prefixoBot}nao*)`;

            // Tenta enviar com a imagem local caso exista
            const caminhoFotoPedido = path.join(__dirname, '../caminho/fotos/casamento.jpeg');
            if (fs.existsSync(caminhoFotoPedido)) {
                await sock.sendMessage(deQuem, {
                    image: fs.readFileSync(caminhoFotoPedido),
                    caption: legendaPedido,
                    mentions: [remetente, noiva]
                }, { quoted: msg });
            } else {
                await sock.sendMessage(deQuem, {
                    text: legendaPedido,
                    mentions: [remetente, noiva]
                }, { quoted: msg });
            }

            return;
        }

        // ==========================================
        // 2. RESPOSTA AO PEDIDO (SIM / NÃO)
        // ==========================================
        const pedidoAtual = pedidosPendentes.get(deQuem);
        if (pedidoAtual && remetente === pedidoAtual.noiva) {
            const resposta = verificarSimNao(textoMin);

            // ------------------------------------------
            // O PEDIDO FOI ACEITO
            // ------------------------------------------
            if (resposta === 'sim') {
                pedidosPendentes.delete(deQuem);

                const noivoJid = pedidoAtual.noivo;
                const noivaJid = pedidoAtual.noiva;
                const p1 = noivoJid.split('@')[0];
                const p2 = noivaJid.split('@')[0];

                // Grava a união no arquivo JSON
                registrarCasamento(noivoJid, noivaJid);

                await sock.sendMessage(deQuem, { react: { text: '❤️', key: msg.key } });

                const mensagemSucesso = `🎉 *VIVAM OS NOIVOS!* 👩‍❤️‍👨\n\n💍 *@${p1}* & *@${p2}* agora estão oficialmente casados!\n\nQue seja eterno enquanto dure! ✨`;

                const caminhoFoto = path.join(__dirname, '../caminho/fotos/casamento.jpeg');
                if (fs.existsSync(caminhoFoto)) {
                    await sock.sendMessage(deQuem, {
                        image: fs.readFileSync(caminhoFoto),
                        caption: mensagemSucesso,
                        mentions: [noivoJid, noivaJid]
                    }, { quoted: msg });
                } else {
                    await sock.sendMessage(deQuem, {
                        text: mensagemSucesso,
                        mentions: [noivoJid, noivaJid]
                    }, { quoted: msg });
                }

                const caminhoAudio = path.join(__dirname, '../caminho/audios/casamento.ogg');
                if (fs.existsSync(caminhoAudio)) {
                    await sock.sendMessage(deQuem, {
                        audio: fs.readFileSync(caminhoAudio),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    });
                }

                return;

                // ------------------------------------------
                // O PEDIDO FOI RECUSADO
                // ------------------------------------------
            } else if (resposta === 'nao') {
                pedidosPendentes.delete(deQuem);

                const noivoJid = pedidoAtual.noivo;
                const noivaJid = pedidoAtual.noiva;
                const p1 = noivoJid.split('@')[0];
                const p2 = noivaJid.split('@')[0];

                await sock.sendMessage(deQuem, { react: { text: '💔', key: msg.key } });

                const mensagemRecusa = `💔 *PEDIDO RECUSADO!*\n\n*@${p2}* não aceitou se casar com *@${p1}*. Soldado abatido! 😭`;

                let caminhoFotoRecusa = path.join(__dirname, '../caminho/fotos/recusado.jpeg');
                if (!fs.existsSync(caminhoFotoRecusa)) {
                    caminhoFotoRecusa = path.join(__dirname, '../caminho/fotos/casamento.jpeg');
                }

                if (fs.existsSync(caminhoFotoRecusa)) {
                    await sock.sendMessage(deQuem, {
                        image: fs.readFileSync(caminhoFotoRecusa),
                        caption: mensagemRecusa,
                        mentions: [noivoJid, noivaJid]
                    }, { quoted: msg });
                } else {
                    await sock.sendMessage(deQuem, {
                        text: mensagemRecusa,
                        mentions: [noivoJid, noivaJid]
                    }, { quoted: msg });
                }

                let caminhoAudioRecusa = path.join(__dirname, '../caminho/audios/recusado.ogg');
                if (!fs.existsSync(caminhoAudioRecusa)) {
                    caminhoAudioRecusa = path.join(__dirname, '../caminho/audios/casamento.ogg');
                }

                if (fs.existsSync(caminhoAudioRecusa)) {
                    await sock.sendMessage(deQuem, {
                        audio: fs.readFileSync(caminhoAudioRecusa),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    });
                }

                return;
            }
        }

    } catch (erro) {
        console.error("Erro no comando Casamento:", erro);
    }
}

module.exports = { processarCasamento };