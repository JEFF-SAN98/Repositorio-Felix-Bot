// configure/caminho.js
const path = require('path');

// Mapeia o caminho absoluto para cada uma das pastas de mídias na raiz do projeto
const caminhosMidia = {
    gifs: path.join(__dirname, '../caminho/gifs'),
    fotos: path.join(__dirname, '../caminho/fotos'),
    videos: path.join(__dirname, '../caminho/videos'),
    audios: path.join(__dirname, '../caminho/audios')
};

module.exports = caminhosMidia;