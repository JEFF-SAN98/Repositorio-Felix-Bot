// configure/gerenciadorErros.js
const fs = require('fs');
const path = require('path');

const pastaConfigure = __dirname;
const arquivoErros = path.join(pastaConfigure, 'erros.json');
const limiteBlocos = 100;

function garantirArquivoErros() {
    if (!fs.existsSync(pastaConfigure)) {
        fs.mkdirSync(pastaConfigure, { recursive: true });
    }
    if (!fs.existsSync(arquivoErros)) {
        fs.writeFileSync(arquivoErros, '', 'utf8');
    }
}

function extrairNomeComandoOuLocal(origem, stack) {
    if (origem) {
        const limpo = String(origem).replace(/\\/g, '/');
        const base = path.basename(limpo, '.js');
        return base || limpo;
    }

    if (stack && typeof stack === 'string') {
        const linhas = stack.split('\n').map((l) => l.trim());
        for (const linha of linhas) {
            if (linha.includes('gerenciadorErros.js')) continue;
            const match = linha.match(/\((.+?):\d+:\d+\)/) || linha.match(/at\s+(.+?):\d+:\d+/);
            if (match && match[1]) {
                const normalizado = match[1].replace(/\\/g, '/');
                const idxRaiz = normalizado.lastIndexOf('/GOKU-BOT/');
                if (idxRaiz !== -1) {
                    const rel = normalizado.slice(idxRaiz + '/GOKU-BOT/'.length);
                    return path.basename(rel, '.js');
                }
                return path.basename(normalizado, '.js');
            }
        }
    }

    return 'sistema';
}

function registrarErro(erro, origem = '') {
    try {
        garantirArquivoErros();

        const nomeComando = extrairNomeComandoOuLocal(origem, erro?.stack);
        const horaAtual = new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'America/Sao_Paulo'
        });

        const ehObjeto = erro && typeof erro === 'object';
        const mensagemErro = ehObjeto ? (erro.message || String(erro)) : String(erro || 'Erro desconhecido');
        const stackTexto = ehObjeto && erro.stack ? String(erro.stack) : '';

        // Monta o texto do erro preservando mensagem + stack indentada igual ao exemplo
        let detalheErro = mensagemErro;
        if (stackTexto) {
            const linhasStack = stackTexto.split('\n').slice(1, 7).map((l) => `    ${l.trim()}`);
            if (linhasStack.length > 0) {
                detalheErro = `${mensagemErro}\n\n${linhasStack.join('\n')}`;
            }
        }

        const bloco = [
            `comando:${nomeComando}`,
            `hora:${horaAtual}`,
            `erro:${detalheErro}`,
            ''
        ].join('\n');

        let conteudoAtual = '';
        try {
            conteudoAtual = fs.readFileSync(arquivoErros, 'utf8');
        } catch (_) {
            conteudoAtual = '';
        }

        const novoConteudo = conteudoAtual
            ? `${conteudoAtual.replace(/\s*$/, '')}\n\n${bloco}`
            : bloco;

        // Mantém no máximo os últimos N blocos separados por linha em branco dupla
        const blocos = novoConteudo.split(/\n{2,}comando:/).map((b, idx) => (idx === 0 ? b : `comando:${b}`));
        const blocosCortados = blocos.length > limiteBlocos ? blocos.slice(-limiteBlocos) : blocos;

        fs.writeFileSync(arquivoErros, blocosCortados.join('\n\n'), 'utf8');
    } catch (e) {
        console.error('[Falha ao escrever em configure/erros.json]:', e.message);
    }
}

module.exports = {
    arquivoErros,
    registrarErro
};