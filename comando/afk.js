// comando/afk.js
const fs = require('fs');
const path = require('path');
const dadosPrefixo = require('../configure/dono/prefixo.js');

const caminhoDb = path.resolve(__dirname, '..', 'configure', 'afk.json');

function garantirEstrutura() {
    const pastaConfigure = path.dirname(caminhoDb);
    if (!fs.existsSync(pastaConfigure)) fs.mkdirSync(pastaConfigure, { recursive: true });
    if (!fs.existsSync(caminhoDb)) fs.writeFileSync(caminhoDb, JSON.stringify({}, null, 2), 'utf-8');
}

function carregarDb() {
    garantirEstrutura();
    try {
        const conteudo = fs.readFileSync(caminhoDb, 'utf-8');
        return conteudo ? JSON.parse(conteudo) : {};
    } catch {
        return {};
    }
}

function salvarDb(dados) {
    try {
        garantirEstrutura();
        fs.writeFileSync(caminhoDb, JSON.stringify(dados, null, 2), 'utf-8');
    } catch (erro) {
        console.error("Erro ao salvar afk.json:", erro);
    }
}

function formatarTempoDecorrido(ms) {
    const segundosTotais = Math.floor(ms / 1000);
    const horas = Math.floor(segundosTotais / 3600);
    const minutos = Math.floor((segundosTotais % 3600) / 60);
    const segundos = segundosTotais % 60;

    const partes = [];
    if (horas > 0) partes.push(`${horas}h`);
    if (minutos > 0) partes.push(`${minutos}m`);
    partes.push(`${segundos}s`);
    return partes.join(' ');
}

// Extrai apenas os números para evitar bugs entre LID e JID padrão
function extrairNumero(jid) {
    return String(jid || '').split('@')[0].replace(/[^0-9]/g, '');
}

async function processarAFK(sock, msg) {
    try {
        if (!msg.message || msg.key.fromMe) return;

        const deQuem = msg.key.remoteJid;
        const quemMandou = msg.key.participant || msg.key.remoteJid;
        const numRemetente = extrairNumero(quemMandou);
        const nomeUsuario = msg.pushName || 'Usuário';

        const textoRecebido = msg.message.conversation || 
                              msg.message.extendedTextMessage?.text || 
                              msg.message.imageMessage?.caption || 
                              msg.message.videoMessage?.caption || '';

        const prefixoBot = dadosPrefixo.prefixo;

        // 1. ATIVAR AFK (.afk [motivo])
        if (textoRecebido.startsWith(`${prefixoBot}afk`)) {
            const db = carregarDb();
            if (!db[deQuem]) db[deQuem] = {};

            // Verifica se o ID ou número do usuário já consta na lista de AFK deste chat
            let jaEstaAfk = false;
            for (const idRegistrado in db[deQuem]) {
                if (extrairNumero(idRegistrado) === numRemetente) {
                    jaEstaAfk = true;
                    break;
                }
            }

            // Avisa se a pessoa já estiver com o AFK ativado
            if (jaEstaAfk) {
                return await sock.sendMessage(deQuem, { 
                    text: `⚠️ *Aviso:* Você já está em modo AFK! Use *${prefixoBot}voltei* para desativar antes de usar novamente.` 
                }, { quoted: msg });
            }

            const motivo = textoRecebido.slice(`${prefixoBot}afk`.length).trim() || 'Sem motivo informado';
            const agora = Date.now();
            const dataObj = new Date();
            const dataFormatada = dataObj.toLocaleDateString('pt-BR') + ' às ' + dataObj.toLocaleTimeString('pt-BR');

            db[deQuem][quemMandou] = {
                motivo: motivo,
                tempo: agora,
                dataStr: dataFormatada,
                nome: nomeUsuario
            };
            
            salvarDb(db);

            await sock.sendMessage(deQuem, { react: { text: '💤', key: msg.key } });

            const layoutAtivado = 
`╭───〔 💤 MODO AFK ATIVO 〕───⬡
│
│ ✦ Comandante: ${nomeUsuario} 👑
│ ✦ Status: Indisponível (OFF)
│
├───〔 📝 INFORMACOES 〕───⬡
│
│ ✦ Motivo: ${motivo}
│ ✦ Registro: ${dataFormatada}
│
╰──────────────────────────⬡`;

            return await sock.sendMessage(deQuem, { text: layoutAtivado }, { quoted: msg });
        }

        // 2. DESATIVAR AFK (.voltei)
        if (textoRecebido.startsWith(`${prefixoBot}voltei`)) {
            const db = carregarDb();

            if (db[deQuem]) {
                let chaveEncontrada = null;
                for (const idRegistrado in db[deQuem]) {
                    if (extrairNumero(idRegistrado) === numRemetente) {
                        chaveEncontrada = idRegistrado;
                        break;
                    }
                }

                if (chaveEncontrada) {
                    const dadosAfk = db[deQuem][chaveEncontrada];
                    const tempoFora = formatarTempoDecorrido(Date.now() - dadosAfk.tempo);

                    delete db[deQuem][chaveEncontrada];

                    if (Object.keys(db[deQuem]).length === 0) {
                        delete db[deQuem];
                    }

                    salvarDb(db);

                    await sock.sendMessage(deQuem, { react: { text: '🟢', key: msg.key } });

                    const layoutVoltei = 
`╭───〔 🟢 SISTEMA ONLINE 〕───⬡
│
│ ✦ Comandante: ${nomeUsuario} 👑
│ ✦ Status: Operacional e Ativo
│
├───〔 🤨 BEM VINDO 〕───⬡
│
│ Bem-vindo de volta ao seu posto,
│ ${nomeUsuario}!
│ Tempo ausente: ${tempoFora}
│ (Juízo hein!)
│
╰──────────────────────────⬡`;

                    return await sock.sendMessage(deQuem, { text: layoutVoltei }, { quoted: msg });
                }
            }
        }

        // 3. VERIFICAR MARCAÇÕES (@) DE USUÁRIOS AFK
        const mencoes = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        
        if (mencoes.length > 0) {
            const db = carregarDb();
            if (db[deQuem]) {
                for (const marcado of mencoes) {
                    const numMarcado = extrairNumero(marcado);
                    for (const idRegistrado in db[deQuem]) {
                        if (extrairNumero(idRegistrado) === numMarcado) {
                            const infoAfk = db[deQuem][idRegistrado];
                            const tempoAusente = formatarTempoDecorrido(Date.now() - infoAfk.tempo);

                            const avisoMarcado = 
`⚠️ *Aviso:* O usuário *@${numMarcado}* está AFK neste chat!

📝 *Motivo:* ${infoAfk.motivo}
⏳ *Tempo ausente:* ${tempoAusente}`;

                            await sock.sendMessage(deQuem, { 
                                text: avisoMarcado, 
                                mentions: [marcado] 
                            }, { quoted: msg });
                        }
                    }
                }
            }
        }

    } catch (erro) {
        console.error("Erro no sistema de AFK:", erro);
    }
}

module.exports = { processarAFK };