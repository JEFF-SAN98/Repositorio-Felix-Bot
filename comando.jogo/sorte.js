// comando.jogo/sorte.js
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const MENSAGENS_SORTE = [
    'Hoje o Ki tá alinhado e tudo que você tentar tem chance alta de dar certo!',
    'Dia bom para resenha, aposta leve e fechar negócio sem vacilo.',
    'O universo mandou avisar: fique atento aos detalhes que o lucro vem.',
    'Hoje é dia de ir com calma no começo e acelerar na segunda metade.',
    'A sorte anda colada contigo hoje, só não desperdice vacilando à toa.'
];

const CORES_SORTE = [
    'Dourado',
    'Azul Royal',
    'Laranja Saiyajin',
    'Preto Fosco',
    'Verde Esmeralda',
    'Vermelho'
];

module.exports = {
    nome: ['sorte', 'sortedia'],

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

            const textoLimpo = textoBruto.toString().trim().toLowerCase();
            if (textoLimpo !== `${prefixo}sorte` && textoLimpo !== `${prefixo}sortedia`) return;

            const isGrupo = from.endsWith('@g.us');
            const remetente = isGrupo ? (msg.key.participant || from) : from;
            const tagJogador = `@${remetente.replace(/[^0-9]/g, '')}`;

            const sortePct = Math.floor(Math.random() * 101);
            const azarPct = 100 - sortePct;
            const numeroSorte = Math.floor(Math.random() * 99) + 1;
            const corSorte = CORES_SORTE[Math.floor(Math.random() * CORES_SORTE.length)];
            const mensagem = MENSAGENS_SORTE[Math.floor(Math.random() * MENSAGENS_SORTE.length)];

            const resposta = `🍀 *SORTE DO DIA — ${dadosDono.nomeBot || 'GOKU-BOT'}*\n\n` +
                             `👤 *Jogador:* ${tagJogador}\n` +
                             `✨ *Sorte:* ${sortePct}%  |  🌧️ *Azar:* ${azarPct}%\n` +
                             `🔢 *Número da sorte:* *${numeroSorte}*\n` +
                             `🎨 *Cor do dia:* *${corSorte}*\n\n` +
                             `💬 ${mensagem}`;

            await sock.sendMessage(from, {
                text: resposta,
                mentions: [remetente]
            }, { quoted: msg });
        } catch (erro) {
            console.error('Erro no comando sorte:', erro);
            registrarErro(erro, 'sorte');
        }
    }
};