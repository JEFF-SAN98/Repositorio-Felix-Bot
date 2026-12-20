// comando/menu1.js
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const { Button } = require('../caminho/MessageButtons.cjs');
const dadosDono = require('../configure/dono/dono.js');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const caminhosMidia = require('../configure/caminho.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

function converterEEnviarAudio(entrada, saida, sock, deQuem, msg) {
    console.log("[FFmpeg] Convertendo menu.mp3 em segundo plano pela primeira vez...");
    exec(`"${caminhoFFmpegExe}" -y -i "${entrada}" -c:a libopus -b:a 64k -vbr on "${saida}"`, async (err) => {
        if (err) return console.error("[FFmpeg Audio Erro]:", err.message);
        await sock.sendMessage(deQuem, {
            audio: fs.readFileSync(saida),
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true
        }, { quoted: msg });
    });
}

async function processarComandos(sock, msg, comandoRecebido) {
    try {
        if (!msg.message) return;

        const deQuem = msg.key.remoteJid;
        const souEu = msg.key.fromMe;
        if (deQuem === 'status@broadcast') return;

        const prefixoBot = dadosPrefixo.prefixo;

        let comando = '';
        if (comandoRecebido) {
            comando = comandoRecebido.replace(prefixoBot, '').trim().toLowerCase();
        } else {
            const tipoMensagem = Object.keys(msg.message)[0];
            const textoRecebido = msg.message.conversation ||
                msg.message[tipoMensagem]?.text ||
                msg.message[tipoMensagem]?.caption || '';

            if (!textoRecebido.startsWith(prefixoBot)) return;
            const corpoComando = textoRecebido.slice(prefixoBot.length).trim().split(/ +/);
            comando = corpoComando.shift().toLowerCase();
        }

        if (comando === 'menu' || comando === 'help' || comando === 'comandos') {

            await sock.sendMessage(deQuem, { react: { text: '🏮', key: msg.key } });

            const nomeUsuario = msg.pushName || 'Guerreiro';
            const agora = new Date();
            const horaBrasil = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
            const dataBrasil = agora.toLocaleDateString('pt-BR');

            // 1. Envia o áudio (PTT) em segundo plano
            const caminhoAudioMp3 = path.join(caminhosMidia.audios, 'menu.mp3');
            const caminhoAudioOpus = path.join(caminhosMidia.audios, 'menu.opus');

            if (fs.existsSync(caminhoAudioMp3)) {
                if (fs.existsSync(caminhoAudioOpus)) {
                    await sock.sendMessage(deQuem, {
                        audio: fs.readFileSync(caminhoAudioOpus),
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true
                    }, { quoted: msg });
                } else {
                    converterEEnviarAudio(caminhoAudioMp3, caminhoAudioOpus, sock, deQuem, msg);
                }
            }

            const textoPainel = `✨ Olá, ${nomeUsuario}! Seja bem-vindo(a)

⭐ Data: ${dataBrasil}
⭐ Hora: ${horaBrasil}

🐉 Escolha uma das opções abaixo no menu interativo ou abra a lista de comandos:`;

            const botaoMenu = new Button(sock)
                .setTitle(`🏮 ${dadosDono.nomeBot} - PAINEL PRINCIPAL`)
                .setSubtitle('Central de Atendimento e Comandos')
                .setBody(textoPainel)
                .setFooter('Dragon Ball Bot - Sistema Modular')

                .addReply('📋 Menu Comandos', `${prefixoBot}comandos1`)
                .addReply('🌐 Canal Oficial', `${prefixoBot}canal`)

                .addSelection('📂 Ver Categorias de Comandos')

                .makeSection('✨ Menu de Utilidades')
                .makeRow('', 'Menu Play', 'Ouvir e baixar músicas', `${prefixoBot}menuplay`)
                .makeRow('', 'Menu Jogo', 'Acessar os mini-games', `${prefixoBot}mjgo`)

                .makeSection('🔰 Administração & Dono')
                .makeRow('', 'Menu Admin', 'Painel de moderação', `${prefixoBot}madm`)
                .makeRow('', 'Menu Dono', 'Painel de controle do dono', `${prefixoBot}mdono`)

            const pastaMidia = caminhosMidia.gifs;
            const arquivoGif = path.join(pastaMidia, 'menu.gif');
            const arquivoJpg = path.join(pastaMidia, 'menu.jpg');
            const arquivoPng = path.join(pastaMidia, 'menu.png');
            const arquivoGifOtimizado = path.join(pastaMidia, 'menu.mp4');

            if (fs.existsSync(arquivoGif)) {
                botaoMenu.setImage(fs.readFileSync(arquivoGif));
            } else if (fs.existsSync(arquivoJpg)) {
                botaoMenu.setImage(fs.readFileSync(arquivoJpg));
            } else if (fs.existsSync(arquivoPng)) {
                botaoMenu.setImage(fs.readFileSync(arquivoPng));
            } 

            await botaoMenu.send(deQuem, { quoted: msg });
        }
    } catch (erro) {
        console.error("Erro ao processar o menu interativo:", erro);
    }
}

module.exports = { processarComandos };