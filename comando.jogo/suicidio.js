// comando.jogo/suicidio.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');
const dadosPrefixo = require('../configure/dono/prefixo.js');
const dadosDono = require('../configure/dono/dono.js');
const caminhosMidia = require('../configure/caminho.js');
const { registrarErro } = require('../configure/gerenciadorErros.js');

const caminhoFFmpegExe = path.join(process.cwd(), 'bin', 'ffmpeg.exe');

// IDs (SHA256 em hex) das figurinhas que disparam o comando /suicidio:
// - 8a10ae8b0ea78f4dd2cbb5ad4806eced15742b73650e36c2323d6236bae593e4 -> ID atualizado após renomear
// - 17d6e926357ac3e22d445b69a3801f960613da71b17ddba893e106047a223830 -> confirmado via /idf
// - 084019614f4063e17a5325f2770774742780cadff61387d1fd245ddd045b9a18 -> hash anterior registrado
const IDS_GATILHO_SUICIDIO = new Set([
    '8a10ae8b0ea78f4dd2cbb5ad4806eced15742b73650e36c2323d6236bae593e4',
    '17d6e926357ac3e22d445b69a3801f960613da71b17ddba893e106047a223830',
    '084019614f4063e17a5325f2770774742780cadff61387d1fd245ddd045b9a18'
]);

const FRASES_SUICIDIO = [
    (tag) => `💀 ${tag} decidiu ir de base sozinho e puxou o próprio gatilho...\n🕊️ Adeus, guerreiro! Até a próxima encarnação.`,
    (tag) => `💣 ${tag} tropeçou na própria dignidade e explodiu no meio do grupo.\n🧹 Só sobrou cinza para varrer.`,
    (tag) => `🕳️ ${tag} cavou o próprio buraco, pulou dentro e ainda pediu para fechar a tampa.\n⚰️ Descanse em paz na zoeira.`,
    (tag) => `⚡ ${tag} enfiou o dedo na tomada só pra ver se dava choque.\n🔌 Curto-circuito concluído com sucesso!`,
    (tag) => `🚀 ${tag} tentou voar sem asa pela janela do grupo.\n📉 A gravidade sempre vence no final.`,
    (tag) => `🧪 ${tag} misturou tudo que tinha embaixo da pia e virou o drink.\n☠️ Receita fatal entregue.`,
    (tag) => `🎯 ${tag} mirou no próprio pé, apertou o gatilho de olhos fechados e acertou em cheio.\n🩹 Sem chance de recuperação.`,
    (tag) => `🌊 ${tag} achou que sabia nadar no meio da tempestade e foi pro fundo.\n🫧 Bolhas finais enviadas ao grupo.`,
    (tag) => `🔥 ${tag} brincou com fogo achando que era imune a queimadura.\n🚒 O corpo de bombeiros chegou tarde demais.`,
    (tag) => `🎢 ${tag} desceu a montanha-russa sem cinto e sem freio.\n🏁 Chegou direto no além.`,
    (tag) => `🧨 ${tag} acendeu o pavio e ficou segurando pra ver até onde ia.\n💥 Cabum! Foi de arrasta pra cima.`,
    (tag) => `🧊 ${tag} escorregou no próprio vacilo e foi parar na outra dimensão.\n❄️ Frio e calculado, só que ao contrário.`,
    (tag) => `🎭 ${tag} encenou o último ato e saiu de cena pela porta dos fundos.\n👏 Aplausos da plateia do grupo.`,
    (tag) => `🛸 ${tag} foi abduzido pela própria teimosia e não deixou endereço.\n📡 Sinal perdido com a Terra.`,
    (tag) => `🗡️ ${tag} afiou a lâmina da zoeira e acabou caindo em cima dela.\n🩸 Golpe autoinfligido crítico.`,
    (tag) => `🎲 ${tag} apostou tudo no zero, perdeu e saiu correndo sem pagar.\n🎰 A casa sempre vence no fim.`,
    (tag) => `🍌 ${tag} escorregou numa casca de banana imaginária e foi direto pro céu.\n🍌 A fruta mais perigosa do grupo.`,
    (tag) => `🪜 ${tag} subiu na escada pra alcançar o céu e soltou a mão.\n🪜 Degrau final alcançado.`,
    (tag) => `🧱 ${tag} tentou dar cabeçada numa parede de concreto armado.\n🧱 A parede saiu ilesa.`,
    (tag) => `🎈 ${tag} encheu demais o próprio balão até estourar por dentro.\n🎈 Puff! Já era.`,
    (tag) => `🧲 ${tag} virou ímã de azar e atraiu uma bigorna caindo do céu.\n🧲 Clássico de desenho animado.`,
    (tag) => `🍕 ${tag} comeu uma pizza com abacaxi e o corpo não tankou.\n🍕 Ofensa grave à humanidade.`,
    (tag) => `🔋 ${tag} descarregou a bateria da vida e ninguém tinha carregador.\n🔋 0% de energia restante.`,
    (tag) => `🌵 ${tag} quis abraçar um cacto bem apertado na zoeira.\n🌵 Espinhos por todos os lados.`,
    (tag) => `🚂 ${tag} entrou no trilho errado na hora errada.\n🚂 Piuí! Sem freio.`,
    (tag) => `🧊 ${tag} virou picolé no meio de uma nevasca sem casaco.\n🧊 Congelou o rolê.`,
    (tag) => `🪩 ${tag} dançou tão forte que abriu um buraco no chão.\n🪩 Encerramento de pista.`,
    (tag) => `🧨 ${tag} confundiu dinamite com vela de aniversário.\n🎂 Soprou e foi junto.`,
    (tag) => `🛸 ${tag} tentou dar ré num foguete em pleno lançamento.\n🚀 Decolagem sem volta.`,
    (tag) => `🧃 ${tag} tomou um suco vencido desde o século passado.\n🤢 O estômago desistiu na hora.`,
    (tag) => `🥊 ${tag} deu um soco no vento tão forte que deslocou o próprio ombro.\n🥊 Nocaute técnico.`,
    (tag) => `🕳️ ${tag} achou que era atalho e caiu num abismo sem fundo.\n🕳️ Ainda está caindo...`,
    (tag) => `🧼 ${tag} escorregou no sabão dentro do box e foi pro Vasco.\n🧼 Escorregão fatal.`,
    (tag) => `📡 ${tag} perdeu o sinal do próprio juízo e saiu do ar.\n📡 Sem conexão.`,
    (tag) => `🌋 ${tag} pisou na beira do vulcão pra tirar foto.\n🌋 A foto saiu quente demais.`,
    (tag) => `🪫 ${tag} ficou sem pilha e nem o controle remoto funcionou.\n🪫 Troca de pilha necessária.`,
    (tag) => `🎭 ${tag} tentou fazer mágica sumindo e acabou sumindo de verdade.\n🎩 Truque concluído!`,
    (tag) => `🐍 ${tag} cutucou a cobra com vara curta de palito de dente.\n🐍 A cobra não perdoou.`,
    (tag) => `🌪️ ${tag} foi sugado pelo próprio furacão de ideias ruins.\n🌪️ Vento levou.`,
    (tag) => `🧊 ${tag} tentou quebrar gelo com a testa.\n🧊 O gelo venceu por nocaute.`,
    (tag) => `🎯 ${tag} fechou os olhos, girou três vezes e atirou no próprio reflexo.\n🎯 Acerto miserável.`,
    (tag) => `📦 ${tag} se embalou numa caixa de correio e foi despachado pro além.\n📦 Código de rastreio não encontrado.`,
    (tag) => `🔥 ${tag} achou que molho de pimenta nível 10 era refrescante.\n🔥 Queimou até a alma.`,
    (tag) => `🪂 ${tag} pulou de paraquedas levando um guarda-chuva no lugar.\n☂️ Não abriu direito.`,
    (tag) => `⚙️ ${tag} colocou a mão na engrenagem só pra ver girando.\n⚙️ Erro mecânico grave.`,
    (tag) => `👻 ${tag} virou fantasma antes mesmo do Halloween.\n👻 Boo! Já foi.`,
    (tag) => `🍉 ${tag} tentou engolir uma melancia inteira numa mordida só.\n🍉 Engasgo lendário.`,
    (tag) => `🔌 ${tag} puxou o próprio cabo da tomada.\n🔌 Tela preta no grupo.`,
    (tag) => `🧊 ${tag} patinou no gelo fino com patins de rodinha.\n🧊 Patinada histórica.`,
    (tag) => `🧨 ${tag} jogou fósforo perto do tanque de gasolina pra iluminar.\n🔥 Clarão visível do espaço.`,
    (tag) => `🎢 ${tag} ficou em pé no brinquedo andando.\n🎢 Lição aprendida tarde demais.`,
    (tag) => `🪙 ${tag} jogou a moeda pro alto, olhou pra cima e esqueceu de sair do lugar.\n🪙 Cabeça dura.`,
    (tag) => `🌵 ${tag} sentou em cima de um cacto sem olhar.\n🌵 Que dor de cabeça... embaixo.`,
    (tag) => `🚀 ${tag} acendeu foguete na mão achando que era sparkler.\n🚀 Voo solo.`,
    (tag) => `🧊 ${tag} lambeu poste congelado no inverno.\n👅 Ficou preso na história.`,
    (tag) => `💣 ${tag} segurou uma granada achando que era abacate.\n💣 Surpresa explosiva.`,
    (tag) => `🎭 ${tag} fez drama demais e infartou no meio do monólogo.\n🎭 Cortina fechada.`,
    (tag) => `🌊 ${tag} tentou surfar num tsunami de sofá.\n🌊 Onda gigante levou.`,
    (tag) => `🪫 ${tag} entrou no modo economia extrema de energia.\n🪫 Desligamento forçado.`,
    (tag) => `🔥 ${tag} assou marshmallow segurando com a mão.\n🔥 Dedos tostados.`,
    (tag) => `🕳️ ${tag} tropeçou no próprio cadarço e caiu na outra dimensão.\n🕳️ Nó cego.`,
    (tag) => `⚡ ${tag} tentou carregar o celular colocando na água.\n⚡ Curto instantâneo.`,
    (tag) => `🎯 ${tag} errou o alvo e acertou a própria consciência.\n🎯 Tiro pela culatra.`,
    (tag) => `🧊 ${tag} achou que água fervente era gelada.\n🧊 Erro de cálculo térmico.`,
    (tag) => `🚀 ${tag} tentou dar partida num foguete de papelão.\n🚀 Deu ruim.`,
    (tag) => `🍌 ${tag} pisou em três cascas de banana seguidas.\n🍌 Combo triplo de queda.`,
    (tag) => `🧨 ${tag} testou o isqueiro perto do fogão vazando gás.\n💥 Fim de jogo.`,
    (tag) => `🎭 ${tag} pediu bis pra própria desgraça.\n🎭 Bis concedido.`,
    (tag) => `🌊 ${tag} mergulhou de cabeça numa poça de lama.\n🌊 Lama até o pescoço.`,
    (tag) => `🪫 ${tag} desligou no meio da frase e nem terminou de...\n🪫 ...`,
    (tag) => `🔥 ${tag} tentou apagar fogo jogando álcool.\n🔥 Pior ideia do ano.`,
    (tag) => `🕳️ ${tag} cavou tão fundo que saiu do outro lado do mapa.\n🕳️ Fora dos limites.`,
    (tag) => `⚡ ${tag} virou para-raio humano no meio do temporal.\n⚡ Choque de realidade.`,
    (tag) => `🎯 ${tag} apostou contra a própria sorte.\n🎯 Perdeu feio.`,
    (tag) => `🧊 ${tag} tentou fazer cubo de gelo com água quente.\n🧊 Não rolou.`,
    (tag) => `🚀 ${tag} viajou na maionese e não voltou mais.\n🚀 Perdido no molho.`,
    (tag) => `🍌 ${tag} tropeçou no vento forte.\n🍌 Sem equilíbrio.`,
    (tag) => `🧨 ${tag} acendeu bomba no bolso só de brincadeira.\n💥 Brincadeira sem graça pro bolso.`,
    (tag) => `🎭 ${tag} encerrou a temporada do personagem.\n🎭 Próximo elenco!`,
    (tag) => `🌊 ${tag} tentou beber o mar inteiro de canudinho.\n🌊 Barriga cheia de sal.`,
    (tag) => `🪫 ${tag} entrou em standby eterno.\n🪫 Sem retorno.`,
    (tag) => `🔥 ${tag} pegou brasa com a mão limpa.\n🔥 Quente demais.`,
    (tag) => `🕳️ ${tag} caiu na própria armadilha.\n🕳️ Pegadinha do malandro.`,
    (tag) => `⚡ ${tag} levou um choque da própria estupidez.\n⚡ Alta tensão.`,
    (tag) => `🎯 ${tag} atirou no escuro e acertou o próprio pé.\n🎯 Luz apagada.`,
    (tag) => `🧊 ${tag} virou pedra de gelo no deserto.\n🧊 Derreteu num segundo.`,
    (tag) => `🚀 ${tag} lançou a braba e foi junto com ela.\n🚀 Sem volta.`,
    (tag) => `🍌 ${tag} escorregou até na sombra.\n🍌 Escorregão cósmico.`,
    (tag) => `🧨 ${tag} fez fogueira dentro do guarda-roupa.\n🔥 Roupas em chamas.`,
    (tag) => `🎭 ${tag} saiu de cena fazendo reverência.\n🎭 Fim do espetáculo.`,
    (tag) => `🌊 ${tag} tentou nadar contra a cachoeira.\n🌊 Cachoeira venceu.`,
    (tag) => `🪫 ${tag} zerou a barra de vida.\n🪫 Game over.`,
    (tag) => `🔥 ${tag} brincou com o perigo e o perigo ganhou.\n🔥 Sem chance.`,
    (tag) => `🕳️ ${tag} abriu um buraco e entrou nele de cabeça.\n🕳️ Sumiu.`,
    (tag) => `⚡ ${tag} encostou em fio desencapado na chuva.\n⚡ Descarga completa.`,
    (tag) => `🎯 ${tag} errou feio e saiu correndo.\n🎯 Fuga frustrada.`,
    (tag) => `🧊 ${tag} congelou no meio da frase.\n🧊 Travou.`,
    (tag) => `🚀 ${tag} foi de base direto pro espaço.\n🚀 Sem oxigênio.`,
    (tag) => `💀 ${tag} deu o último suspiro no grupo e foi pro além.\n🕊️ Até mais!`
];

function normalizarNumero(valor) {
    return (valor || '').toString().split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
}

function esperar(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function paraHex(hash) {
    if (!hash) return '';
    if (typeof hash === 'string') return hash.trim().toLowerCase();
    if (hash instanceof Uint8Array || Buffer.isBuffer(hash)) {
        return hash.length ? Buffer.from(hash).toString('hex').toLowerCase() : '';
    }
    if (typeof hash === 'object') {
        if (hash.type === 'Buffer' && Array.isArray(hash.data)) {
            return Buffer.from(hash.data).toString('hex').toLowerCase();
        }
        const bytes = Object.values(hash).filter((v) => typeof v === 'number');
        return bytes.length ? Buffer.from(bytes).toString('hex').toLowerCase() : '';
    }
    return '';
}

function extrairHashesDaMensagem(alvoMsg) {
    const hashes = new Set();
    const visitados = new WeakSet();

    const visitar = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        if (visitados.has(obj)) return;
        visitados.add(obj);

        if (obj.stickerMessage?.fileSha256) {
            const hex = paraHex(obj.stickerMessage.fileSha256);
            if (hex) hashes.add(hex);
        }

        if (obj.audioMessage?.fileSha256) {
            const hex = paraHex(obj.audioMessage.fileSha256);
            if (hex) hashes.add(hex);
        }

        if (obj.fileSha256) {
            const hex = paraHex(obj.fileSha256);
            if (hex) hashes.add(hex);
        }

        for (const chave of Object.keys(obj)) {
            const valor = obj[chave];
            if (valor && typeof valor === 'object') {
                visitar(valor);
            }
        }
    };

    visitar(alvoMsg);
    return hashes;
}

function resolverGatilhoFigurinha(msg) {
    if (!msg?.message) return false;
    const hashes = extrairHashesDaMensagem(msg.message);
    if (hashes.size === 0) return false;

    for (const h of hashes) {
        if (IDS_GATILHO_SUICIDIO.has(h)) {
            return true;
        }
    }
    return false;
}

function extrairComandoComPrefixo(texto, prefixoBot) {
    const limpo = (texto || '').toString().trim().toLowerCase();
    if (!limpo) return '';

    const prefixosValidos = [prefixoBot, '/']
        .map((p) => (p || '').toString().trim().toLowerCase())
        .filter(Boolean);

    const prefixoUsado = prefixosValidos.find((p) => limpo.startsWith(p));
    if (!prefixoUsado) return '';

    return limpo.slice(prefixoUsado.length).trim().split(/ +/)[0] || '';
}

function converterGifParaMp4Temp(caminhoGif, caminhoMp4Temp) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(caminhoFFmpegExe)) {
            return reject(new Error('ffmpeg.exe não encontrado em bin/ffmpeg.exe'));
        }

        const comandoFFmpeg = `"${caminhoFFmpegExe}" -y -i "${caminhoGif}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${caminhoMp4Temp}"`;

        exec(comandoFFmpeg, (err) => {
            if (err) {
                console.error('[FFmpeg GIF Suicídio Erro]:', err.message);
                return reject(err);
            }
            resolve(caminhoMp4Temp);
        });
    });
}

async function enviarGifEFraseSuicidio(sock, from, msg, texto, mentions) {
    const pastaMidia = caminhosMidia?.gifs;
    const arquivoGif = pastaMidia ? path.join(pastaMidia, 'suicidio.gif') : null;
    const arquivoMp4Temp = path.join(
        os.tmpdir(),
        `suicidio_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`
    );

    if (arquivoGif && fs.existsSync(arquivoGif)) {
        try {
            await converterGifParaMp4Temp(arquivoGif, arquivoMp4Temp);
            const envio = await sock.sendMessage(
                from,
                {
                    video: { url: arquivoMp4Temp },
                    gifPlayback: true,
                    caption: texto,
                    mentions
                },
                { quoted: msg }
            );
            return envio;
        } catch (erroMidia) {
            registrarErro(erroMidia, 'suicidio.gif');
            try {
                const envioFallback = await sock.sendMessage(
                    from,
                    {
                        video: { url: arquivoGif },
                        gifPlayback: true,
                        caption: texto,
                        mentions
                    },
                    { quoted: msg }
                );
                return envioFallback;
            } catch (erroFallbackMidia) {
                registrarErro(erroFallbackMidia, 'suicidio.gif.fallback');
            }
        } finally {
            setTimeout(() => {
                try {
                    if (fs.existsSync(arquivoMp4Temp)) fs.unlinkSync(arquivoMp4Temp);
                } catch (_) {}
            }, 2000);
        }
    }

    return await sock.sendMessage(
        from,
        {
            text: texto,
            mentions
        },
        { quoted: msg }
    );
}

async function removerParticipanteComFallback(sock, from, remetenteBruto, autorNum) {
    const candidatos = [];
    const adicionarCandidato = (jid) => {
        if (jid && !candidatos.includes(jid)) candidatos.push(jid);
    };

    try {
        const metadata = await sock.groupMetadata(from);
        const participantes = metadata?.participants || [];
        const encontrado = participantes.find((p) => {
            const pIdNum = normalizarNumero(p?.id);
            const pLidNum = normalizarNumero(p?.lid);
            const pPhoneNum = normalizarNumero(p?.phoneNumber);
            return (
                p?.id === remetenteBruto ||
                p?.lid === remetenteBruto ||
                (autorNum && (pIdNum === autorNum || pLidNum === autorNum || pPhoneNum === autorNum))
            );
        });

        if (encontrado?.id) adicionarCandidato(encontrado.id);
        if (encontrado?.lid) adicionarCandidato(encontrado.lid);
        if (encontrado?.phoneNumber) adicionarCandidato(encontrado.phoneNumber);
    } catch (_) {}

    adicionarCandidato(remetenteBruto);
    if (autorNum) adicionarCandidato(`${autorNum}@s.whatsapp.net`);

    let ultimoErro = null;
    for (const alvo of candidatos) {
        try {
            await sock.groupParticipantsUpdate(from, [alvo], 'remove');
            return;
        } catch (err) {
            ultimoErro = err;
            await esperar(500);
        }
    }

    throw ultimoErro || new Error('Falha ao remover participante');
}

async function processarSuicidio(sock, msg, comandoRecebido) {
    try {
        if (!msg || !msg.message) return;

        const from = msg.key.remoteJid;
        if (!from || from === 'status@broadcast') return;

        // Só funciona em grupos
        if (!from.endsWith('@g.us')) return;

        const prefixoBot = dadosPrefixo.prefixo || '/';

        const tipoMensagem = Object.keys(msg.message)[0];
        const textoBrutoMsg = msg.message.conversation ||
                              msg.message.extendedTextMessage?.text ||
                              msg.message[tipoMensagem]?.text ||
                              msg.message[tipoMensagem]?.caption || '';

        const gatilhoSticker = resolverGatilhoFigurinha(msg);
        if (msg.key.fromMe && !gatilhoSticker) return;

        const comandoEfetivo = gatilhoSticker
            ? `${prefixoBot}suicidio`
            : (textoBrutoMsg || comandoRecebido);

        const comando = extrairComandoComPrefixo(comandoEfetivo, prefixoBot);
        if (comando !== 'suicidio' && comando !== 'suicídio') return;

        // Quem usou o comando sempre será o alvo (ignora @menção ou mensagem citada)
        const remetenteBruto = msg.key.participant || from;
        const autorNum = normalizarNumero(remetenteBruto);
        const alvoJid = autorNum ? `${autorNum}@s.whatsapp.net` : remetenteBruto;
        const tagAutor = `@${autorNum}`;

        const botNum = normalizarNumero(sock?.user?.id || '');
        if (botNum && autorNum && botNum === autorNum) {
            return await sock.sendMessage(
                from,
                { text: '❌ Eu não posso me remover do grupo!' },
                { quoted: msg }
            );
        }

        const montarFrase = FRASES_SUICIDIO[Math.floor(Math.random() * FRASES_SUICIDIO.length)];
        const fraseSuicidio =
            `⚰️ *SUICÍDIO — ${dadosDono?.nomeBot || 'GOKU-BOT'}*\n\n` +
            montarFrase(tagAutor);

        const mensagemEnviada = await enviarGifEFraseSuicidio(sock, from, msg, fraseSuicidio, [alvoJid]);

        if (!mensagemEnviada?.key?.id) {
            return await sock.sendMessage(
                from,
                { text: '⚠️ Não foi possível confirmar o envio da mensagem antes da remoção. Remoção cancelada.' },
                { quoted: msg }
            );
        }

        await esperar(1200);

        try {
            await removerParticipanteComFallback(sock, from, remetenteBruto, autorNum);
        } catch (erroKick) {
            console.error('Erro ao remover usuário no comando suicidio:', erroKick);
            registrarErro(erroKick, 'suicidio.kick');
            await sock.sendMessage(
                from,
                {
                    text: `❌ A mensagem foi enviada, mas o WhatsApp retornou erro ao remover ${tagAutor}. Confira se o bot é Administrador do grupo ou se o usuário é o criador do grupo.`,
                    mentions: [alvoJid]
                },
                { quoted: msg }
            );
        }
    } catch (erro) {
        console.error('Erro no comando suicidio:', erro);
        registrarErro(erro, 'suicidio');
    }
}

module.exports = { processarSuicidio };