 const fs = require('fs');
const path = require('path');

const caminhoDatabase = path.join(__dirname, '../database/casamentos.json');

function carregarCasamentos() {
    try {
        if (!fs.existsSync(caminhoDatabase)) {
            const dir = path.dirname(caminhoDatabase);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(caminhoDatabase, JSON.stringify({}, null, 2));
            return {};
        }
        const data = fs.readFileSync(caminhoDatabase, 'utf-8');
        return JSON.parse(data || '{}');
    } catch (erro) {
        console.error('[Casamento] Erro ao carregar casamentos.json:', erro.message);
        return {};
    }
}

function salvarCasamentos(dados) {
    try {
        const dir = path.dirname(caminhoDatabase);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(caminhoDatabase, JSON.stringify(dados, null, 2));
    } catch (erro) {
        console.error('[Casamento] Erro ao salvar casamentos.json:', erro.message);
    }
}

function obterCasamento(jid) {
    const casamentos = carregarCasamentos();
    return casamentos[jid] || null;
}

function registrarCasamento(noivoJid, noivaJid) {
    const casamentos = carregarCasamentos();
    const dataAtual = new Date().toISOString();

    const dadosUniano = {
        conjuge: noivaJid,
        data: dataAtual,
        anel: 'Prata',
        nivelAmor: 1
    };

    const dadosConjuge = {
        conjuge: noivoJid,
        data: dataAtual,
        anel: 'Prata',
        nivelAmor: 1
    };

    casamentos[noivoJid] = dadosUniano;
    casamentos[noivaJid] = dadosConjuge;

    salvarCasamentos(casamentos);
}

function removerCasamento(jid) {
    const casamentos = carregarCasamentos();
    const dados = casamentos[jid];

    if (!dados) return false;

    const conjugeJid = dados.conjuge;

    delete casamentos[jid];
    if (conjugeJid && casamentos[conjugeJid]) {
        delete casamentos[conjugeJid];
    }

    salvarCasamentos(casamentos);
    return true;
}

module.exports = {
    carregarCasamentos,
    salvarCasamentos,
    obterCasamento,
    registrarCasamento,
    removerCasamento
};