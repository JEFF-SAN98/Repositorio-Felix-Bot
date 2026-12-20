// comando/traicao.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { obterCasamento, removerCasamento } = require('../configure/casamento.js');
const { 
    criarPendenciaTraicao, 
    obterPendenciaTraicao, 
    atualizarFaseTraicao, 
    limparPendenciaTraicao 
} = require('../configure/traicao.js');
const path = require('path');
const fs = require('fs');

async function processarTraicao(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || msg.key.remoteJid;

        const textoRecebido = (
            msg.message.conversation || 
            msg.message.extendedTextMessage?.text || 
            msg.message.imageMessage?.caption || ''
        ).trim();

        const textoMinusculo = textoRecebido.toLowerCase();
        const prefixoBot = dadosPrefixo.prefixo;

        // -------------------------------------------------------------
        // FASE 1: INÍCIO DO COMANDO (!trair @alvo)
        // -------------------------------------------------------------
        if (textoMinusculo.startsWith(`${prefixoBot}trair`)) {
            // 1. Quem usa precisa estar SOLTEIRO
            const casamentoAutor = obterCasamento(remetente);
            if (casamentoAutor) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Você já é casado(a) com @${casamentoAutor.conjuge.split('@')[0]}! Resolva sua vida antes de tentar trair!`,
                    mentions: [casamentoAutor.conjuge]
                }, { quoted: msg });
            }

            // 2. Extrai a pessoa mencionada
            const mencionados = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (mencionados.length === 0) {
                return await sock.sendMessage(deQuem, { 
                    text: `⚠️ Você precisa marcar o(a) casado(a) que deseja trair!\nExemplo: *${prefixoBot}trair @pessoa*` 
                }, { quoted: msg });
            }

            const alvo = mencionados[0];

            if (alvo === remetente) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ Você não pode trair a si mesmo(a)!` 
                }, { quoted: msg });
            }

            // 3. O alvo precisa estar CASADO
            const casamentoAlvo = obterCasamento(alvo);
            if (!casamentoAlvo) {
                return await sock.sendMessage(deQuem, { 
                    text: `❌ O(A) @${alvo.split('@')[0]} é solteiro(a)! Não tem graça trair quem não tá casado.`,
                    mentions: [alvo]
                }, { quoted: msg });
            }

            const traido = casamentoAlvo.conjuge;

            // Salva a pendência no Map
            criarPendenciaTraicao(deQuem, remetente, alvo, traido);

            const pAutor = remetente.split('@')[0];
            const pAlvo = alvo.split('@')[0];

            await sock.sendMessage(deQuem, { react: { text: '🐍', key: msg.key } });

            // Manda o convite
            return await sock.sendMessage(deQuem, {
                text: `🐍 *PROPOSTA DE TRAIÇÃO NAS SOMBRAS!* 🐍\n\n` +
                      `🔥 *@${pAutor}* está te chamando no cantinho, *@${pAlvo}*...\n` +
                      `Ele(a) quer dar uma escapadinha com você e meter aquele chifre!\n\n` +
                      `Você aceita entrar nessa traição com ele(a)?\n` +
                      `👉 Responda apenas com *sim* ou *nao*!`,
                mentions: [remetente, alvo]
            }, { quoted: msg });
        }

        // -------------------------------------------------------------
        // FASE 2 & FASE 3: PROCESSAMENTO DAS RESPOSTAS ("sim" / "nao")
        // -------------------------------------------------------------
        const pendencia = obterPendenciaTraicao(deQuem);
        if (!pendencia) return;

        // --- FASE 2: RESPOSTA DO ALVO (O CASADO) ---
        if (pendencia.fase === 'AGUARDANDO_RESPOSTA_ALVO' && remetente === pendencia.alvo) {
            
            if (textoMinusculo === 'nao' || textoMinusculo === 'não') {
                limparPendenciaTraicao(deQuem);
                
                await sock.sendMessage(deQuem, { react: { text: '💥', key: msg.key } });

                return await sock.sendMessage(deQuem, {
                    text: `💥 *TALARICO EXPOSTO!* 💥\n\n` +
                          `🔥 *@${pendencia.autor.split('@')[0]}*, talarico bom é talarico morto! Vai queimar no pneu! 🛞🔥\n\n` +
                          `O(A) @${pendencia.alvo.split('@')[0]} recusou sua proposta indecente!`,
                    mentions: [pendencia.autor, pendencia.alvo]
                }, { quoted: msg });
            }

            if (textoMinusculo === 'sim') {
                atualizarFaseTraicao(deQuem, 'AGUARDANDO_DECISAO_DIVORCIO');

                const pAutor = pendencia.autor.split('@')[0];
                const pAlvo = pendencia.alvo.split('@')[0];
                const pTraido = pendencia.traido.split('@')[0];

                await sock.sendMessage(deQuem, { react: { text: '😱', key: msg.key } });

                // Notifica a traição e marca o traído
                await sock.sendMessage(deQuem, {
                    text: `🚨 *O CHIFRE FOI MOSTRADO AO VIVO!* 🚨\n\n` +
                          `😱 *@${pTraido}*, OLHA A POUCA VERGONHA!\n` +
                          `O(A) seu(sua) parceiro(a) *@${pAlvo}* acabou de aceitar trair você com o(a) *@${pAutor}*! 🐍💔\n\n` +
                          `Escute as provas abaixo:`,
                    mentions: [pendencia.traido, pendencia.alvo, pendencia.autor]
                });

                // 🎵 Envia Áudio 1 (do Solteiro / Talarico) com menção
                const audioAutor = path.join(__dirname, '../caminho/audios/traidor_solteiro.ogg');
                if (fs.existsSync(audioAutor)) {
                    await sock.sendMessage(deQuem, {
                        audio: fs.readFileSync(audioAutor),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true,
                        caption: `🎙️ *Palavras do talarico:* @${pAutor}`,
                        mentions: [pendencia.autor]
                    });
                }

                // 🎵 Envia Áudio 2 (do Casado / Traidor) com menção
                const audioAlvo = path.join(__dirname, '../caminho/audios/traidor_casado.ogg');
                if (fs.existsSync(audioAlvo)) {
                    await sock.sendMessage(deQuem, {
                        audio: fs.readFileSync(audioAlvo),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true,
                        caption: `🎙️ *Palavras do traidor:* @${pAlvo}`,
                        mentions: [pendencia.alvo]
                    });
                }

                // Pergunta final para o traído decidir o futuro do casamento
                return await sock.sendMessage(deQuem, {
                    text: `💔 *@${pTraido}*, depois dessa humilhação... Você ainda vai querer continuar casado(a) com esse(a) traidor(a)?\n\n` +
                          `👉 Responda com *sim* (para perdoar) ou *nao* (para divorciar imediatamente)!`,
                    mentions: [pendencia.traido]
                });
            }
        }

        // --- FASE 3: RESPOSTA DO TRAÍDO (DECISÃO DE DIVÓRCIO) ---
        if (pendencia.fase === 'AGUARDANDO_DECISAO_DIVORCIO' && remetente === pendencia.traido) {
            
            const pTraido = pendencia.traido.split('@')[0];
            const pAlvo = pendencia.alvo.split('@')[0];

            if (textoMinusculo === 'nao' || textoMinusculo === 'não') {
                // Remove o casamento do JSON
                removerCasamento(pendencia.traido);
                limparPendenciaTraicao(deQuem);

                await sock.sendMessage(deQuem, { react: { text: '💔', key: msg.key } });

                return await sock.sendMessage(deQuem, {
                    text: `💔 *DIVÓRCIO INSTANTÂNEO!* 💔\n\n` +
                          `@${pTraido} tomou vergonha na cara, não aceitou o chifre e pediu o divórcio de @${pAlvo}!\n\n` +
                          `O casamento foi cancelado e a pista tá livre de novo! 🍾🍻`,
                    mentions: [pendencia.traido, pendencia.alvo]
                }, { quoted: msg });
            }

            if (textoMinusculo === 'sim') {
                limparPendenciaTraicao(deQuem);

                await sock.sendMessage(deQuem, { react: { text: '🐂', key: msg.key } });

                return await sock.sendMessage(deQuem, {
                    text: `🐂 *MANTEVE O CHIFRE!* 🐂\n\n` +
                          `@${pTraido} perdoou a traição e decidiu continuar casado(a) com @${pAlvo}!\n\n` +
                          `Mano... o amor (ou o manso) supera tudo! 😂👏`,
                    mentions: [pendencia.traido, pendencia.alvo]
                }, { quoted: msg });
            }
        }

    } catch (erro) {
        console.error("Erro no comando Traição:", erro);
    }
}

module.exports = { processarTraicao };