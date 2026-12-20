// comando/velha.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const { verificarSimNao } = require('../util/respostas.js');

// Mapas em memória para desafios e partidas ativas
const desafiosPendentes = new Map(); // chatId -> { desafiante, alvo }
const partidasAtivas = new Map();   // chatId -> { j1, j2, tabuleiro, turno, simboloJ1, simboloJ2 }

// Combinações vitoriosas no tabuleiro (índices 0 a 8)
const COMBINACOES_VITORIA = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // Linhas
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // Colunas
    [0, 4, 8], [2, 4, 6]             // Diagonais
];

// Função auxiliar para desenhar o tabuleiro em texto
function desenharTabuleiro(tabuleiro) {
    const emojis = {
        '1': '1️⃣', '2': '2️⃣', '3': '3️⃣',
        '4': '4️⃣', '5': '5️⃣', '6': '6️⃣',
        '7': '7️⃣', '8': '8️⃣', '9': '9️⃣',
        'X': '❌', 'O': '⭕'
    };

    const t = tabuleiro.map(v => emojis[v] || v);

    return `${t[0]} | ${t[1]} | ${t[2]}\n` +
           `---+---+---\n` +
           `${t[3]} | ${t[4]} | ${t[5]}\n` +
           `---+---+---\n` +
           `${t[6]} | ${t[7]} | ${t[8]}`;
}

// Verifica se houve vencedor
function checarVitoria(tabuleiro, simbolo) {
    return COMBINACOES_VITORIA.some(comb => 
        comb.every(index => tabuleiro[index] === simbolo)
    );
}

async function processarVelha(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || msg.key.remoteJid;

        const textoRecebido = (
            msg.message.conversation || 
            msg.message.extendedTextMessage?.text || 
            msg.message.imageMessage?.caption || ''
        ).trim();

        const textoMin = textoRecebido.toLowerCase();
        const prefixoBot = dadosPrefixo.prefixo;

        // ==========================================
        // 1. INICIAR DESAFIO (!velha @mencao)
        // ==========================================
        if (textoMin.startsWith(`${prefixoBot}velha`)) {
            const alvo = msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];

            if (!alvo) {
                await sock.sendMessage(deQuem, { 
                    text: `⚠️ Marque quem você quer desafiar! Exemplo: *${prefixoBot}velha @pessoa*` 
                }, { quoted: msg });
                return;
            }

            if (alvo === remetente) {
                await sock.sendMessage(deQuem, { 
                    text: `❌ Você não pode jogar contra você mesmo!` 
                }, { quoted: msg });
                return;
            }

            desafiosPendentes.set(deQuem, { desafiante: remetente, alvo });

            const p1 = remetente.split('@')[0];
            const p2 = alvo.split('@')[0];

            await sock.sendMessage(deQuem, { react: { text: '⚔️', key: msg.key } });

            await sock.sendMessage(deQuem, {
                text: `🎮 *@${p1}* desafiou *@${p2}* para um *Jogo da Velha*!\n\n👉 *@${p2}*, responda com *sim* para aceitar ou *não* para recusar.`,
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

                // Tabuleiro inicial com posições numeradas de 1 a 9
                const novoTabuleiro = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

                partidasAtivas.set(deQuem, {
                    j1: desafioAtual.desafiante, // ❌
                    j2: desafioAtual.alvo,       // ⭕
                    tabuleiro: novoTabuleiro,
                    turno: desafioAtual.desafiante
                });

                const p1 = desafioAtual.desafiante.split('@')[0];
                const p2 = desafioAtual.alvo.split('@')[0];

                await sock.sendMessage(deQuem, {
                    text: `✅ *Desafio aceito!*\n\n❌ *@${p1}*\n⭕ *@${p2}*\n\n` +
                          `📌 *Vez de:* *@${p1}* (❌)\n\n` +
                          `${desenharTabuleiro(novoTabuleiro)}\n\n` +
                          `👉 Digite apenas o número (1 a 9) da posição que deseja jogar!`,
                    mentions: [desafioAtual.desafiante, desafioAtual.alvo]
                }, { quoted: msg });
                return;

            } else if (resposta === 'nao') {
                desafiosPendentes.delete(deQuem);
                const p2 = desafioAtual.alvo.split('@')[0];

                await sock.sendMessage(deQuem, {
                    text: `💔 *@${p2}* recusou o desafio do Jogo da Velha.`,
                    mentions: [desafioAtual.alvo]
                }, { quoted: msg });
                return;
            }
        }

        // ==========================================
        // 3. JOGADAS (NÚMEROS DE 1 A 9)
        // ==========================================
        const partida = partidasAtivas.get(deQuem);
        if (partida && /^[1-9]$/.test(textoMin)) {
            // Verifica se é a vez do jogador atual
            if (remetente !== partida.turno) return;

            const posicao = parseInt(textoMin) - 1;

            // Verifica se a posição já foi ocupada
            if (partida.tabuleiro[posicao] === 'X' || partida.tabuleiro[posicao] === 'O') {
                await sock.sendMessage(deQuem, { 
                    text: `⚠️ Essa posição já foi preenchida! Escolha outro número.` 
                }, { quoted: msg });
                return;
            }

            const ehJ1 = remetente === partida.j1;
            const simbolo = ehJ1 ? 'X' : 'O';
            partida.tabuleiro[posicao] = simbolo;

            const p1Nome = partida.j1.split('@')[0];
            const p2Nome = partida.j2.split('@')[0];

            // CHECA SE HOUVE VENCEDOR
            if (checarVitoria(partida.tabuleiro, simbolo)) {
                partidasAtivas.delete(deQuem);
                const vencedorNome = ehJ1 ? p1Nome : p2Nome;

                await sock.sendMessage(deQuem, {
                    text: `🏆 *FIM DE JOGO!*\n\n🎉 *@${vencedorNome}* (${simbolo === 'X' ? '❌' : '⭕'}) VENCEU!\n\n` +
                          `${desenharTabuleiro(partida.tabuleiro)}`,
                    mentions: [remetente]
                }, { quoted: msg });
                return;
            }

            // CHECA SE DEU VELHA (EMPATE)
            const deuVelha = partida.tabuleiro.every(v => v === 'X' || v === 'O');
            if (deuVelha) {
                partidasAtivas.delete(deQuem);

                await sock.sendMessage(deQuem, {
                    text: `👵 *DEU VELHA! (EMPATE)*\n\nNinguém venceu esta partida.\n\n` +
                          `${desenharTabuleiro(partida.tabuleiro)}`
                }, { quoted: msg });
                return;
            }

            // PASSA A VEZ PARA O PRÓXIMO JOGADOR
            partida.turno = ehJ1 ? partida.j2 : partida.j1;
            const proximoNome = ehJ1 ? p2Nome : p1Nome;
            const proximoSimbolo = ehJ1 ? '⭕' : '❌';

            await sock.sendMessage(deQuem, {
                text: `🎮 *JOGO DA VELHA*\n\n` +
                      `${desenharTabuleiro(partida.tabuleiro)}\n\n` +
                      `📌 Vez de: *@${proximoNome}* (${proximoSimbolo})`,
                mentions: [partida.turno]
            }, { quoted: msg });
        }

    } catch (erro) {
        console.error("Erro no comando Jogo da Velha:", erro);
    }
}

module.exports = { processarVelha };