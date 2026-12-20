// comando.jogo/adivinha.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const MIN_NUMERO = 1;
const MAX_NUMERO = 50;
const MAX_TENTATIVAS = 7;

// Estado por chat (from): { alvo, tentativas, maxTentativas }
const partidasAtivas = new Map();

module.exports = {
    nome: ['adivinha', 'adivinhar'],

    async exec(sock, msg, comandoRecebido) {
        try {
            if (!msg || !msg.message) return;

            const from = msg.key.remoteJid;
            const prefixo = dadosPrefixo.prefixo || '/';

            const tipoMsg = Object.keys(msg.message)[0];
            const textoBruto = comandoRecebido ||
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text ||
                msg.message[tipoMsg]?.text ||
                msg.message[tipoMsg]?.caption || '';

            const texto = textoBruto.toString().trim();
            const textoLower = texto.toLowerCase();

            const cmdAdivinha = `${prefixo}adivinha`;
            const cmdAdivinhar = `${prefixo}adivinhar`;

            let usado = null;
            if (textoLower.startsWith(cmdAdivinha)) usado = cmdAdivinha;
            else if (textoLower.startsWith(cmdAdivinhar)) usado = cmdAdivinhar;
            if (!usado) return;

            const args = texto.slice(usado.length).trim();
            const argsLower = args.toLowerCase();

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const tagJogador = `@${remetente.replace(/[^0-9]/g, '')}`;

            // Iniciar nova partida
            if (!args || argsLower === 'novo' || argsLower === 'iniciar') {
                const numeroSecreto = Math.floor(Math.random() * (MAX_NUMERO - MIN_NUMERO + 1)) + MIN_NUMERO;
                partidasAtivas.set(from, {
                    alvo: numeroSecreto,
                    tentativas: 0,
                    maxTentativas: MAX_TENTATIVAS
                });

                const msgInicio = `🔮 *JOGO DA ADIVINHAÇÃO — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                  `🎯 Escolhi um número secreto entre *${MIN_NUMERO}* e *${MAX_NUMERO}*!\n` +
                                  `⏳ *Limite:* *${MAX_TENTATIVAS}* tentativas no total.\n\n` +
                                  `_Envie um palpite: *${usado} 25*_`;

                return await sock.sendMessage(from, { text: msgInicio }, { quoted: msg });
            }

            // Encerrar partida atual
            if (argsLower === 'parar' || argsLower === 'cancelar') {
                const atual = partidasAtivas.get(from);
                if (!atual) {
                    return await sock.sendMessage(from, {
                        text: `ℹ️ Não há nenhuma partida ativa neste chat. Use *${usado}* para começar.`
                    }, { quoted: msg });
                }
                partidasAtivas.delete(from);
                return await sock.sendMessage(from, {
                    text: `🛑 Partida encerrada! O número secreto era *${atual.alvo}*.`
                }, { quoted: msg });
            }

            const partida = partidasAtivas.get(from);
            if (!partida) {
                return await sock.sendMessage(from, {
                    text: `❌ Nenhuma partida ativa neste chat! Digite *${usado}* para sortear um número.`
                }, { quoted: msg });
            }

            if (!/^\d+$/.test(args)) {
                return await sock.sendMessage(from, {
                    text: `⚠️ Digite um número válido entre *${MIN_NUMERO}* e *${MAX_NUMERO}*.\nExemplo: *${usado} 17*`
                }, { quoted: msg });
            }

            const palpite = Number(args);
            if (palpite < MIN_NUMERO || palpite > MAX_NUMERO) {
                return await sock.sendMessage(from, {
                    text: `⚠️ O número precisa estar entre *${MIN_NUMERO}* e *${MAX_NUMERO}*!`
                }, { quoted: msg });
            }

            partida.tentativas += 1;
            const restantes = partida.maxTentativas - partida.tentativas;

            if (palpite === partida.alvo) {
                const totalTentativas = partida.tentativas;
                partidasAtivas.delete(from);

                const msgVitoria = `🏆 *ACERTOU EM CHEIO! — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                   `🎉 ${tagJogador} adivinhou o número secreto: *${palpite}*!\n` +
                                   `🔢 *Tentativas usadas:* ${totalTentativas}/${MAX_TENTATIVAS}\n\n` +
                                   `_Digite *${usado}* para iniciar outra rodada._`;

                return await sock.sendMessage(from, {
                    text: msgVitoria,
                    mentions: [remetente]
                }, { quoted: msg });
            }

            if (restantes <= 0) {
                const numeroEra = partida.alvo;
                partidasAtivas.delete(from);

                const msgDerrota = `💀 *FIM DAS TENTATIVAS — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                   `❌ Vocês usaram todas as *${MAX_TENTATIVAS}* tentativas!\n` +
                                   `🔮 *O número secreto era:* *${numeroEra}*\n\n` +
                                   `_Digite *${usado}* para tentar novamente._`;

                return await sock.sendMessage(from, { text: msgDerrota }, { quoted: msg });
            }

            const dicaDirecao = palpite < partida.alvo
                ? `📈 O número secreto é **MAIOR** que *${palpite}*!`
                : `📉 O número secreto é **MENOR** que *${palpite}*!`;

            const msgDica = `🔮 *ADIVINHAÇÃO — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                            `👤 *Palpite de:* ${tagJogador} (*${palpite}*)\n` +
                            `${dicaDirecao}\n` +
                            `❤️ *Tentativas restantes:* *${restantes}* de *${MAX_TENTATIVAS}*`;

            await sock.sendMessage(from, {
                text: msgDica,
                mentions: [remetente]
            }, { quoted: msg });
        } catch (erro) {
            console.error('Erro no comando adivinha:', erro);
            registrarErro(erro, 'adivinha');
        }
    }
};