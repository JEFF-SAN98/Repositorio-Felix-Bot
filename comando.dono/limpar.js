// comando/limpar.js
const fs = require('fs');
const path = require('path');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');

async function processarLimpar(sock, msg) {
    try {
        if (!msg.message) return;
        const deQuem = msg.key.remoteJid;
        const remetente = msg.key.participant || deQuem;
        
        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;
        if (!textoRecebido.trim().startsWith(prefixoBot)) return;

        const [comando] = textoRecebido.trim().slice(prefixoBot.length).split(/ +/);
        const cmd = comando.toLowerCase();

        if (cmd === 'limpar' || cmd === 'lixo') {
            // Trava de segurança: apenas o dono do bot pode usar
            const numeroDono = dadosDono?.numero || '';
            const ehDono = remetente.includes(numeroDono) || msg.key.fromMe;
            if (!ehDono) {
                return await sock.sendMessage(deQuem, { text: '❌ Apenas o **dono do bot** pode usar este comando!' }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '🧹', key: msg.key } });

            // Caminho da pasta da sessão (ajuste se a sua pasta tiver outro nome ou caminho)
            const pastaSessao = path.join(process.cwd(), 'goku_session_nova');

            if (!fs.existsSync(pastaSessao)) {
                return await sock.sendMessage(deQuem, { text: '⚠️ A pasta `goku_session_nova` não foi encontrada.' }, { quoted: msg });
            }

            const arquivos = fs.readdirSync(pastaSessao);
            let apagados = 0;

            for (const arquivo of arquivos) {
                // Mantém obrigatoriamente o arquivo creds.json
                if (arquivo.toLowerCase() === 'creds.json') continue;

                const caminhoCompleto = path.join(pastaSessao, arquivo);
                try {
                    const stat = fs.statSync(caminhoCompleto);
                    if (stat.isDirectory()) {
                        fs.rmSync(caminhoCompleto, { recursive: true, force: true });
                    } else {
                        fs.unlinkSync(caminhoCompleto);
                    }
                    apagados++;
                } catch (err) {
                    console.error(`Erro ao apagar ${arquivo}:`, err.message);
                }
            }

            await sock.sendMessage(deQuem, { react: { text: '✅', key: msg.key } });
            await sock.sendMessage(deQuem, { 
                text: `✨ **Limpeza concluída com sucesso!**\n\n• Arquivos/pastas removidos: ${apagados}\n• O arquivo ` + "`creds.json`" + ` foi preservado com segurança.` 
            }, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro no comando limpar:", erro);
        await sock.sendMessage(deQuem, { text: '❌ Ocorreu um erro ao executar a limpeza da sessão.' }, { quoted: msg });
    }
}

module.exports = { processarLimpar };