// configure/gerenciadorSistemas.js
const fs = require('fs');
const path = require('path');

const caminhoArquivo = path.join(__dirname, 'sistemas.json');

function garantirArquivo() {
    if (!fs.existsSync(caminhoArquivo)) {
        fs.writeFileSync(caminhoArquivo, JSON.stringify({}, null, 4));
    }
}

// Verifica status por grupo (1 = ligado, 0 = desligado).
// Se o grupo ou o comando não existirem no JSON, registra AUTOMATICAMENTE como 1.
function estaAtivo(chatId, nomeSistema) {
    garantirArquivo();
    try {
        const dados = JSON.parse(fs.readFileSync(caminhoArquivo, 'utf-8'));

        // Cria a chave do grupo se ainda não existir
        if (!dados[chatId]) {
            dados[chatId] = {};
        }

        // Registra o comando automaticamente como 1 na primeira execução no grupo
        if (dados[chatId][nomeSistema] === undefined) {
            dados[chatId][nomeSistema] = 1;
            fs.writeFileSync(caminhoArquivo, JSON.stringify(dados, null, 4));
            return true;
        }

        return dados[chatId][nomeSistema] === 1;
    } catch (e) {
        return true;
    }
}

// Altera o estado (1 para ativar, 0 para desativar) para um grupo específico
function definirStatus(chatId, nomeSistema, valor) {
    garantirArquivo();
    try {
        const dados = JSON.parse(fs.readFileSync(caminhoArquivo, 'utf-8'));

        if (!dados[chatId]) {
            dados[chatId] = {};
        }

        dados[chatId][nomeSistema] = (valor === 1 || valor === '1') ? 1 : 0;
        fs.writeFileSync(caminhoArquivo, JSON.stringify(dados, null, 4));
        return true;
    } catch (e) {
        console.error("Erro ao salvar status no JSON:", e);
        return false;
    }
}

module.exports = { estaAtivo, definirStatus };