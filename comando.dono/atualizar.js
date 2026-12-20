// comando/atualizar.js
const { exec } = require('child_process');
const path = require('path');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const caminhoYtdlp = path.join(process.cwd(), 'bin', 'yt-dlp.exe');

async function processarAtualizar(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const textoRecebido = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const prefixoBot = dadosPrefixo.prefixo;
        const textoLimpo = textoRecebido.trim();

        if (textoLimpo.startsWith(`${prefixoBot}atualizar`)) {
            // 1. EXTRAI E VALIDA O DONO USANDO idDono 
            const remetenteBruto = msg.key.participant || msg.key.remoteJid || '';
            const numeroRemetenteLimpo = remetenteBruto.split('@')[0].replace(/[^0-9]/g, '');

            const donoBruto = String(dadosDono?.idDono || '');
            const numeroDonoLimpo = donoBruto.split('@')[0].replace(/[^0-9]/g, '');

            if (numeroRemetenteLimpo !== numeroDonoLimpo) {
                return await sock.sendMessage(deQuem, { 
                    text: '❌ *Acesso Negado!* Apenas o meu Dono pode usar este comando.' 
                }, { quoted: msg });
            }

            await sock.sendMessage(deQuem, { react: { text: '🔄', key: msg.key } });
            await sock.sendMessage(deQuem, { 
                text: '📦 *Iniciando atualização do sistema...*\n\n1️⃣ Atualizando `yt-dlp.exe`...\n2️⃣ Atualizando pacotes do Node.js (`npm update`)...\n\nAguarde um momento!' 
            }, { quoted: msg });

            // 2. ETAPA 1: ATUALIZAR YT-DLP.EXE
            const cmdYtdlpUpdate = `"${caminhoYtdlp}" -U`;
            
            exec(cmdYtdlpUpdate, (erroYt, stdoutYt) => {
                let resYtdlp = stdoutYt || 'yt-dlp verificado.';
                if (erroYt) resYtdlp = 'Erro ao atualizar yt-dlp ou arquivo não encontrado.';

                // 3. ETAPA 2: ATUALIZAR DEPENDÊNCIAS DO NPM
                exec('npm update', { maxBuffer: 1024 * 1024 * 10 }, async (erroNpm, stdoutNpm, stderrNpm) => {
                    if (erroNpm) {
                        console.error("[Erro npm update]:", erroNpm);
                        await sock.sendMessage(deQuem, { react: { text: '❌', key: msg.key } });
                        return await sock.sendMessage(deQuem, { 
                            text: `❌ *Erro ao atualizar dependências:*\n\`\`\`${erroNpm.message.slice(0, 500)}\`\`\`` 
                        }, { quoted: msg });
                    }

                    await sock.sendMessage(deQuem, { react: { text: '✅', key: msg.key } });

                    const resNpm = (stdoutNpm || stderrNpm || 'Nenhuma alteração pendente.').trim();
                    const resumoNpm = resNpm.length > 500 ? resNpm.slice(-500) : resNpm;

                    const layoutSucesso = 
`╭───〔 📦 SISTEMA ATUALIZADO 〕───⬡
│
│ ✦ Status: Concluído com Sucesso
│ ✦ Executado por: Dono 👑
│
├───〔 🎬 YT-DLP STATUS 〕───⬡
│
\`\`\`${resYtdlp.trim()}\`\`\`
│
├───〔 📑 NPM RESUMO 〕───⬡
│
\`\`\`${resumoNpm}\`\`\`
│
╰──────────────────────────────────⬡`;

                    await sock.sendMessage(deQuem, { text: layoutSucesso }, { quoted: msg });
                });
            });
        }
    } catch (erro) {
        console.error("Erro no comando atualizar:", erro);
    }
}

module.exports = { processarAtualizar };