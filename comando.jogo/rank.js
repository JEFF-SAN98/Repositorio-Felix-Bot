// comando/rank.js
const path = require('path');
const fs = require('fs');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const caminhoRank = path.join(__dirname, '..', 'configure', 'rank_mensagens.json');

// Carrega o banco de dados de mensagens por grupo ao iniciar
let dadosRank = {};
if (fs.existsSync(caminhoRank)) {
    try {
        dadosRank = JSON.parse(fs.readFileSync(caminhoRank, 'utf-8'));
    } catch (e) {
        dadosRank = {};
    }
}

function salvarRank() {
    try {
        fs.writeFileSync(caminhoRank, JSON.stringify(dadosRank, null, 2), 'utf-8');
    } catch (e) {
        console.error("Erro ao salvar o rank de mensagens:", e);
    }
}

// 1. Contabiliza mensagens e comandos separadamente para cada grupo individual
function registrarMensagem(msg) {
    try {
        if (!msg.message) return;
        if (msg.key.fromMe) return; // Ignora mensagens enviadas pelo próprio bot

        const grupoId = msg.key.remoteJid;
        if (!grupoId || grupoId.includes('status@broadcast')) return;

        const remetente = msg.key.participant || msg.participant || grupoId;
        if (!remetente) return;

        const nomePush = msg.pushName || 'Usuário';

        // Identifica se a mensagem enviada foi um comando
        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';
        
        const prefixoBot = dadosPrefixo.prefixo || '!';
        const ehComando = textoRecebido.trim().startsWith(prefixoBot);

        // Inicializa o grupo se não existir
        if (!dadosRank[grupoId]) {
            dadosRank[grupoId] = {};
        }

        // Inicializa o usuário dentro deste grupo específico
        if (!dadosRank[grupoId][remetente]) {
            dadosRank[grupoId][remetente] = {
                nome: nomePush,
                mensagens: 0,
                comandos: 0
            };
        } else {
            if (nomePush && nomePush !== 'Usuário') {
                dadosRank[grupoId][remetente].nome = nomePush;
            }
        }

        // Incrementa contadores
        dadosRank[grupoId][remetente].mensagens += 1;
        if (ehComando) {
            dadosRank[grupoId][remetente].comandos += 1;
        }

        salvarRank();
    } catch (erro) {
        console.error("Erro ao registrar mensagem para o rank do grupo:", erro);
    }
}

// 2. Processa o comando /rank isolado apenas para o grupo atual (TOP 5)
async function processarRank(sock, msg) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;
      if (deQuem === 'status@broadcast') return;

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoRecebido = msg.message.conversation || 
                              msg.message[tipoMensagem]?.text || 
                              msg.message[tipoMensagem]?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo || '!';
        const textoLimpo = textoRecebido.trim();

        if (!textoLimpo.startsWith(prefixoBot)) return;

        const corpoComando = textoLimpo.slice(prefixoBot.length).trim().split(/ +/);
        const comando = corpoComando.shift().toLowerCase();

        if (['rank', 'ranking', 'top', 'topmsg'].includes(comando)) {
            
            await sock.sendMessage(deQuem, { react: { text: '🏆', key: msg.key } });

            // Recarrega do arquivo na hora para garantir dados atualizados do grupo
            if (fs.existsSync(caminhoRank)) {
                try {
                    dadosRank = JSON.parse(fs.readFileSync(caminhoRank, 'utf-8'));
                } catch (e) {}
            }

            const usuariosDoGrupo = dadosRank[deQuem] || {};

            // Ordena pelo total combinando mensagens e comandos
            const usuariosOrdenados = Object.entries(usuariosDoGrupo)
                .map(([id, info]) => ({ 
                    id, 
                    nome: info.nome || 'Usuário', 
                    mensagens: info.mensagens || 0,
                    comandos: info.comandos || 0,
                    total: (info.mensagens || 0) + (info.comandos || 0)
                }))
                .sort((a, b) => b.total - a.total)
                .slice(0, 5); 

            if (usuariosOrdenados.length === 0) {
                await sock.sendMessage(deQuem, { text: "🏆 *RANKING DESTE GRUPO*\n\nAinda não há dados registrados aqui!" }, { quoted: msg });
                return;
            }

            let textoRank = `🏆 *TOP 5 - MAIS ATIVOS DO GRUPO*\n\n`;
            const mencoes = [];

            usuariosOrdenados.forEach((user, index) => {
                const posicao = index + 1;
                const medalha = posicao === 1 ? '🥇' : posicao === 2 ? '🥈' : posicao === 3 ? '🥉' : `🔹 *${posicao}.*`;
                textoRank += `${medalha} *${user.nome}* (@${user.id.split('@')[0]})\n`;
                textoRank += `   💬 Mensagens: ${user.mensagens}\n`;
                textoRank += `   🤖 Comandos: ${user.comandos}\n`;
                textoRank += `   📊 Total Geral: *${user.total}*\n\n`;
                mencoes.push(user.id);
            });

            textoRank += `_Ranking exclusivo deste grupo!_`;

            await sock.sendMessage(deQuem, { 
                text: textoRank, 
                mentions: mencoes 
            }, { quoted: msg });
        }

    } catch (erro) {
        console.error("Erro no comando rank:", erro);
    }
}

module.exports = { registrarMensagem, processarRank };