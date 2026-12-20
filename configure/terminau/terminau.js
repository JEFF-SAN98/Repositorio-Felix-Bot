const pino = require('pino');
const chalkAnimation = require('chalk-animation').default;
const { select, text } = require('@clack/prompts');
const fs = require('fs');
const { DisconnectReason } = require('@whiskeysockets/baileys');

// IMPORTA OS ARQUIVOS DA PASTA DONO
const dadosDono = require('../dono/dono.js');
const dadosPrefixo = require('../dono/prefixo.js');

const PASTA_AUTH_PADRAO = 'GOKU-BLACK_QR';

const configTerminal = {
    nomeBot: dadosDono.nomeBot,
    configConexao: {
        logger: pino({ level: 'silent' }),
        browser: ["Mac OS", "Chrome", "120.0.0.0"],
    },
    mensagens: {
        conectado: "\n🚀 [SUCESSO] Bot conectado e pronto para uso!",
        desconectado: "⚠️ [AVISO] Conexão alterada/fechada temporariamente...",
        deslogado: `❌ [ERRO] Desconectado. Apague a pasta ${PASTA_AUTH_PADRAO} e mude o método.`
    }
};

async function gerenciarMenuInicial(authFolder = PASTA_AUTH_PADRAO) {
    const logotipo = chalkAnimation.rainbow(`
=============================================
            ✨ ${configTerminal.nomeBot} ✨            
=============================================
    `);

    await new Promise(resolve => setTimeout(resolve, 1500));
    logotipo.stop();

    const jaTemSessao = fs.existsSync(`${authFolder}/creds.json`);
    if (jaTemSessao) return { metodoConexao: 'direto', numeroTelefone: null };

    const metodoConexao = await select({
        message: 'Como deseja conectar o bot?',
        options: [
            { value: 'codigo', label: '📱 1 - Código (Digite seu número de telefone)' },
            { value: 'qr', label: '📡 2 - QR Code (Escanear com a câmera)' },
        ],
    });

    let numeroTelefone = null;
    if (metodoConexao === 'codigo') {
        numeroTelefone = await text({
            message: 'Digite o número do bot (Exemplo: 5521999999999):',
            placeholder: 'Apenas números com DDD',
            validate(value) {
                if (value.length < 10) return 'Número inválido!';
            },
        });
    }

    return { metodoConexao, numeroTelefone };
}

function tratarCodigoEmparelhamento(sock, numeroTelefone) {
    setTimeout(async () => {
        try {
            if (sock.requestPairingCode) {
                let codigo = await sock.requestPairingCode(numeroTelefone.trim());
                console.log(`\n🔑 Seu código de conexão é: \x1b[1;32m${codigo}\x1b[0m\n`);
            }
        } catch (err) { }
    }, 3000);
}


function tratarConexao(connection, lastDisconnect) {
    if (connection === 'close') {
        const statusCode =
            lastDisconnect?.error?.output?.statusCode ||
            lastDisconnect?.error?.receivedError?.output?.statusCode ||
            0;

        console.log(`🔌 Conexão fechada com o código: ${statusCode}`);

        switch (statusCode) {
            case 401:
                console.log("❌ Sessão invalidada. Novo emparelhamento necessário.");
                return 'parar';

            case 403:
                console.log("⛔ Conexão proibida. Reconexão pausada.");
                return 'parar';

            case 440:
                console.log("⚠️ Conexão substituída. Verifique se existe outra instância do bot.");
                return 'parar';

            case 411:
                console.log("⚠️ Incompatibilidade de sessão multidispositivo.");
                return 'parar';

            case 405:
                console.log("⏳ Conexão recusada. Aguardando nova tentativa.");
                return 'reiniciar';

            case 408:
            case 428:
            case 503:
            case 515:
                console.log("🔄 Conexão interrompida. Preparando reconexão...");
                return 'reiniciar';

            default:
                console.log("⚠️ Desconexão inesperada. Tentando recuperar conexão.");
                return 'reiniciar';
        }

    } else if (connection === 'open') {
        console.log(configTerminal.mensagens.conectado);
        console.log(`🤖 Bot Ativo: ${dadosDono.nomeBot}`);
        console.log(`👑 Dono: ${dadosDono.nomeDono}`);
        console.log(`⚙️ Prefixo Atual: "${dadosPrefixo.prefixo}"\n`);

        return 'aberto';
    }
}


// 🎨 FUNÇÃO DE LOG COM CAMPO MENSAGEM AJUSTADO
function exibirLogMensagem({ local, nome, numero, id, conteudo, hora, data }) {
    const roxo = '\x1b[35m';      // Roxo para as bordas e rótulos
    const vermelho = '\x1b[91m';  // Vermelho Crimson vibrante para os valores
    const reset = '\x1b[0m';

    const bloco = `
${roxo}┣━━━━━━━━━━━━━━━━━━━━━━${reset}
${roxo}┃LOCAL....:${reset} ${vermelho}${local}${reset}
${roxo}┃NOME....:${reset} ${vermelho}${nome}${reset}
${roxo}┃NUMERO....:${reset} ${vermelho}${numero}${reset}
${roxo}┃ID....:${reset} ${vermelho}${id}${reset}
${roxo}┃MENSAGEM....:${reset} ${vermelho}${conteudo}${reset}
${roxo}┃HORA....:${reset} ${vermelho}${hora}${reset}
${roxo}┃DATA....:${reset} ${vermelho}${data}${reset}
${roxo}┣━━━━━━━━━━━━━━━━━━━━━━${reset}`;

    console.log(bloco);
}

module.exports = { configTerminal, gerenciarMenuInicial, tratarConexao, tratarCodigoEmparelhamento, exibirLogMensagem };