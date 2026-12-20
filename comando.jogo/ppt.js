// comando/ppt.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { verificarSimNao } = require('../util/respostas.js');

// Guardam os desafios e partidas ativas em memória
const desafiosPendentes = new Map(); // `${chatId}` -> { desafiante, alvo }
const partidasAtivas = new Map();   // `${chatId}` -> { jogador1, jogador2, escolha1, escolha2 }

// Opções válidas para o jogo
const OPCOES = ['pedra', 'papel', 'tesoura'];

async function processarPpt(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || msg.key.remoteJid;

        // Captura o texto da mensagem
        const textoRecebido = (
            msg.message.conversation || 
            msg.message.extendedTextMessage?.text || 
            msg.message.imageMessage?.caption || ''
        ).trim();

        const textoMin = textoRecebido.toLowerCase();
        const prefixoBot = dadosPrefixo.prefixo;

        // ==========================================
        // 1. INICIAR UM NOVO DESAFIO (!ppt @mencao)
        // ==========================================
        if (textoMin.startsWith(`${prefixoBot}ppt`) || textoMin.startsWith(`${prefixoBot}jokenpo`)) {
            // Pega a pessoa marcada (@mention)
            const alvo = msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];

            if (!alvo) {
                await sock.sendMessage(deQuem, { 
                    text: `⚠️ Marque quem você quer desafiar! Exemplo: *${prefixoBot}ppt @pessoa*` 
                }, { quoted: msg });
                return;
            }

            if (alvo === remetente) {
                await sock.sendMessage(deQuem, { 
                    text: `❌ Você não pode desafiar a si mesmo!` 
                }, { quoted: msg });
                return;
            }

            // Salva o desafio pendente no chat
            desafiosPendentes.set(deQuem, { desafiante: remetente, alvo });

            const nomeDesafiante = remetente.split('@')[0];
            const nomeAlvo = alvo.split('@')[0];

            await sock.sendMessage(deQuem, { react: { text: '⚔️', key: msg.key } });

            await sock.sendMessage(deQuem, {
                text: `🎮 *@${nomeDesafiante}* está desafiando *@${nomeAlvo}* para uma partida de *Pedra, Papel e Tesoura*!\n\n👉 *@${nomeAlvo}*, responda com *sim* para aceitar ou *não* para recusar.`,
                mentions: [remetente, alvo]
            }, { quoted: msg });
            return;
        }

        // ==========================================
        // 2. RESPOSTA AO DESAFIO (SIM / NÃO)
        // ==========================================
        const desafioAtual = desafiosPendentes.get(deQuem);
        if (desafioAtual && remetente === desafioAtual.alvo) {
            const resposta = verificarSimNao(textoMin);

            if (resposta === 'sim') {
                desafiosPendentes.delete(deQuem);

                // Inicia a partida ativa
                partidasAtivas.set(deQuem, {
                    j1: desafioAtual.desafiante,
                    j2: desafioAtual.alvo,
                    escolha1: null,
                    escolha2: null
                });

                const p1 = desafioAtual.desafiante.split('@')[0];
                const p2 = desafioAtual.alvo.split('@')[0];

                await sock.sendMessage(deQuem, {
                    text: `✅ *Desafio aceito!*\n\n⚔️ *@${p1}* VS *@${p2}*\n\nDigite no chat: *pedra*, *papel* ou *tesoura* para fazer sua jogada!`,
                    mentions: [desafioAtual.desafiante, desafioAtual.alvo]
                }, { quoted: msg });
                return;

            } else if (resposta === 'nao') {
                desafiosPendentes.delete(deQuem);
                const p2 = desafioAtual.alvo.split('@')[0];

                await sock.sendMessage(deQuem, {
                    text: `💔 *@${p2}* recusou o desafio de Pedra, Papel e Tesoura.`,
                    mentions: [desafioAtual.alvo]
                }, { quoted: msg });
                return;
            }
        }

        // ==========================================
        // 3. PROCESSAR AS JOGADAS (PEDRA, PAPEL, TESOURA)
        // ==========================================
        const partida = partidasAtivas.get(deQuem);
        if (partida && OPCOES.includes(textoMin)) {
            const ehJ1 = remetente === partida.j1;
            const ehJ2 = remetente === partida.j2;

            if (!ehJ1 && !ehJ2) return; // Se a jogada veio de quem não está jogando, ignora

            // Registra a jogada de quem enviou
            if (ehJ1 && !partida.escolha1) partida.escolha1 = textoMin;
            if (ehJ2 && !partida.escolha2) partida.escolha2 = textoMin;

            // Se apenas um jogou, avisa que está aguardando o outro
            if (!partida.escolha1 || !partida.escolha2) {
                await sock.sendMessage(deQuem, { react: { text: '⏳', key: msg.key } });
                return;
            }

            // AMBOS JOGARAM: Calcula o vencedor!
            partidasAtivas.delete(deQuem); // Finaliza a partida

            const p1Nome = partida.j1.split('@')[0];
            const p2Nome = partida.j2.split('@')[0];
            const e1 = partida.escolha1;
            const e2 = partida.escolha2;

            let resultado = '';

            if (e1 === e2) {
                resultado = `🤝 *EMPATE!* Ambos escolheram *${e1.toUpperCase()}*.`;
            } else if (
                (e1 === 'pedra' && e2 === 'tesoura') ||
                (e1 === 'papel' && e2 === 'pedra') ||
                (e1 === 'tesoura' && e2 === 'papel')
            ) {
                resultado = `🏆 *@${p1Nome}* VENCEU!\n\n👉 *@${p1Nome}* escolheu *${e1.toUpperCase()}*\n👉 *@${p2Nome}* escolheu *${e2.toUpperCase()}*`;
            } else {
                resultado = `🏆 *@${p2Nome}* VENCEU!\n\n👉 *@${p2Nome}* escolheu *${e2.toUpperCase()}*\n👉 *@${p1Nome}* escolheu *${e1.toUpperCase()}*`;
            }

            await sock.sendMessage(deQuem, {
                text: `🎮 *RESULTADO DA PARTIDA*\n\n${resultado}`,
                mentions: [partida.j1, partida.j2]
            }, { quoted: msg });
        }

    } catch (erro) {
        console.error("Erro no comando PPT:", erro);
    }
}

module.exports = { processarPpt };