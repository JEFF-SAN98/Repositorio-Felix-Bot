// comando.jogo/forca.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const PALAVRAS_FORCA = [
    { palavra: 'SAIYAJIN', dica: 'Raça guerreira de Dragon Ball' },
    { palavra: 'KAMEHAMEHA', dica: 'Golpe clássico de energia' },
    { palavra: 'SHENLONG', dica: 'Dragão invocado com 7 esferas' },
    { palavra: 'CAPSULE', dica: 'Nome da empresa da família Briefs' },
    { palavra: 'WHATSAPP', dica: 'Aplicativo onde a resenha acontece' },
    { palavra: 'JAVASCRIPT', dica: 'Linguagem do nosso bot' },
    { palavra: 'GUERREIRO', dica: 'Quem nunca recua na batalha' },
    { palavra: 'TORNEIO', dica: 'Evento de lutas entre universos' }
];

// Estado por chat (from): { palavra, dica, letrasTentadas, erros, maxErros }
const jogosAtivos = new Map();

function normalizarLetra(char) {
    return char
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();
}

function montarPalavraOculta(palavra, letrasTentadas) {
    return palavra
        .split('')
        .map(letra => (letrasTentadas.has(normalizarLetra(letra)) ? letra : '_'))
        .join(' ');
}

function desenharForca(erros) {
    const boneco = [
        '  +---+',
        '  |   |',
        `  |   ${erros >= 1 ? 'O' : ''}`,
        `  |  ${erros >= 3 ? '/' : ' '}${erros >= 2 ? '|' : ''}${erros >= 4 ? '\\' : ''}`,
        `  |  ${erros >= 5 ? '/' : ' '} ${erros >= 6 ? '\\' : ''}`,
        '  |',
        '========='
    ];
    return boneco.join('\n');
}

module.exports = {
    nome: ['forca'],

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
            const cmd = `${prefixo}forca`;

            if (!textoLower.startsWith(cmd)) return;

            const args = texto.slice(cmd.length).trim();
            const argsLower = args.toLowerCase();

            // Iniciar novo jogo ou reiniciar
            if (!args || argsLower === 'novo' || argsLower === 'iniciar') {
                const sorteada = PALAVRAS_FORCA[Math.floor(Math.random() * PALAVRAS_FORCA.length)];
                const novoJogo = {
                    palavra: sorteada.palavra,
                    dica: sorteada.dica,
                    letrasTentadas: new Set(),
                    erros: 0,
                    maxErros: 6
                };
                jogosAtivos.set(from, novoJogo);

                const respostaInicio = `🪢 *JOGO DA FORCA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                       `💡 *Dica:* ${novoJogo.dica}\n` +
                                       `🔤 *Palavra:* \`${montarPalavraOculta(novoJogo.palavra, novoJogo.letrasTentadas)}\`\n` +
                                       `❤️ *Erros:* ${novoJogo.erros}/${novoJogo.maxErros}\n\n` +
                                       `\`\`\`\n${desenharForca(novoJogo.erros)}\n\`\`\`\n\n` +
                                       `_Envie uma letra: *${cmd} A*_`;

                return await sock.sendMessage(from, { text: respostaInicio }, { quoted: msg });
            }

            // Cancelar jogo atual
            if (argsLower === 'parar' || argsLower === 'cancelar') {
                const atual = jogosAtivos.get(from);
                if (!atual) {
                    return await sock.sendMessage(from, {
                        text: `ℹ️ Não há nenhuma partida de forca ativa neste chat. Use *${cmd}* para começar.`
                    }, { quoted: msg });
                }
                jogosAtivos.delete(from);
                return await sock.sendMessage(from, {
                    text: `🛑 Partida encerrada! A palavra era *${atual.palavra}*.`
                }, { quoted: msg });
            }

            const jogo = jogosAtivos.get(from);
            if (!jogo) {
                return await sock.sendMessage(from, {
                    text: `❌ Nenhuma forca ativa neste chat! Digite *${cmd}* para iniciar uma partida.`
                }, { quoted: msg });
            }

            const letraLimpa = normalizarLetra(args);
            if (!/^[A-Z]$/.test(letraLimpa)) {
                return await sock.sendMessage(from, {
                    text: `⚠️ Digite apenas uma letra de A a Z.\nExemplo: *${cmd} G*`
                }, { quoted: msg });
            }

            if (jogo.letrasTentadas.has(letraLimpa)) {
                return await sock.sendMessage(from, {
                    text: `🔁 A letra *${letraLimpa}* já foi tentada!\nPalavra: \`${montarPalavraOculta(jogo.palavra, jogo.letrasTentadas)}\``
                }, { quoted: msg });
            }

            jogo.letrasTentadas.add(letraLimpa);

            const palavraNormalizada = normalizarLetra(jogo.palavra);
            const acertou = palavraNormalizada.includes(letraLimpa);

            if (!acertou) {
                jogo.erros += 1;
            }

            const exibicao = montarPalavraOculta(jogo.palavra, jogo.letrasTentadas);
            const venceu = !exibicao.includes('_');
            const perdeu = jogo.erros >= jogo.maxErros;

            const tentativasLista = Array.from(jogo.letrasTentadas).join(', ');

            if (venceu) {
                jogosAtivos.delete(from);
                const msgVitoria = `🏆 *VITÓRIA NA FORCA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                   `🎉 Parabéns! Você acertou a palavra: *${jogo.palavra}*\n` +
                                   `❌ *Erros:* ${jogo.erros}/${jogo.maxErros}\n` +
                                   `🔤 *Letras usadas:* ${tentativasLista}\n\n` +
                                   `_Digite *${cmd}* para jogar novamente._`;
                return await sock.sendMessage(from, { text: msgVitoria }, { quoted: msg });
            }

            if (perdeu) {
                jogosAtivos.delete(from);
                const msgDerrota = `💀 *FIM DE JOGO NA FORCA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                   `💥 Você atingiu o limite de *${jogo.maxErros}* erros!\n` +
                                   `📖 *A palavra secreta era:* *${jogo.palavra}*\n\n` +
                                   `\`\`\`\n${desenharForca(jogo.erros)}\n\`\`\`\n\n` +
                                   `_Digite *${cmd}* para tentar de novo._`;
                return await sock.sendMessage(from, { text: msgDerrota }, { quoted: msg });
            }

            const status = acertou ? `✅ A letra *${letraLimpa}* está na palavra!` : `❌ Não tem a letra *${letraLimpa}*!`;
            const respostaTurno = `🪢 *FORCA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                                  `${status}\n` +
                                  `💡 *Dica:* ${jogo.dica}\n` +
                                  `🔤 *Palavra:* \`${exibicao}\`\n` +
                                  `❤️ *Erros:* ${jogo.erros}/${jogo.maxErros}\n` +
                                  `📝 *Tentadas:* ${tentativasLista}\n\n` +
                                  `\`\`\`\n${desenharForca(jogo.erros)}\n\`\`\``;

            await sock.sendMessage(from, { text: respostaTurno }, { quoted: msg });
        } catch (erro) {
            console.error('Erro no comando forca:', erro);
            registrarErro(erro, 'forca');
        }
    }
};