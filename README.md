# Felix Bot

**Felix Bot** é um bot para WhatsApp desenvolvido em JavaScript, utilizando Node.js e a biblioteca Baileys para estabelecer a conexão com o WhatsApp.

O projeto reúne comandos e funcionalidades que automatizam algumas tarefas dentro das conversas, incluindo criação de figurinhas e integração com o sistema FigAudio.

Este repositório contém o código-fonte do bot e os arquivos necessários para sua execução e personalização.

**Repositório:** https://github.com/JEFF-SAN98/Repositorio-Felix-Bot

---

## Índice

- [Requisitos](#requisitos)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Executando o bot](#executando-o-bot)
- [Comandos disponíveis](#comandos-disponíveis)
- [Sistema FigAudio](#sistema-figaudio)
- [FFmpeg](#ffmpeg)
- [Autenticação do WhatsApp](#autenticação-do-whatsapp)
- [Solução de problemas](#solução-de-problemas)
- [Observações](#observações)

---

## Requisitos

Antes de instalar o Felix Bot, certifique-se de que os seguintes programas estejam instalados:

| Programa | Finalidade |
|---|---|
| [Node.js](https://nodejs.org/) | Executar o código JavaScript do bot. |
| npm | Instalar e gerenciar as dependências do projeto. |
| [Git](https://git-scm.com/) | Baixar o repositório. |
| [FFmpeg](https://ffmpeg.org/) | Processar imagens, vídeos e arquivos de mídia. |

Recomenda-se utilizar uma versão LTS do Node.js.

Para verificar se o Node.js e o npm estão instalados corretamente, execute:

```bash
node --version
npm --version
```

---

## Tecnologias utilizadas

O Felix Bot utiliza principalmente:

- **JavaScript:** linguagem utilizada no desenvolvimento do projeto.
- **Node.js:** ambiente responsável pela execução do código.
- **Baileys:** biblioteca utilizada para conectar o bot ao WhatsApp.
- **FFmpeg:** ferramenta utilizada no processamento de arquivos de mídia.
- **npm:** gerenciador de pacotes utilizado para instalar as dependências.

As dependências específicas e suas versões podem ser consultadas no arquivo `package.json`.

---

## Instalação

### 1. Baixando o projeto

Abra um terminal e execute:

```bash
git clone https://github.com/JEFF-SAN98/Repositorio-Felix-Bot.git
```

Entre na pasta do projeto:

```bash
cd Repositorio-Felix-Bot
```

### 2. Instalando as dependências

Com o terminal aberto na pasta principal do projeto, execute:

```bash
npm install
```

Esse comando utiliza o `package.json` para instalar automaticamente as bibliotecas necessárias para o funcionamento do bot.

Aguarde a conclusão da instalação antes de continuar.

### 3. Instalando o FFmpeg

O FFmpeg é utilizado em funcionalidades que precisam converter ou processar arquivos de mídia.

Ele deve ser instalado separadamente, pois os arquivos executáveis da pasta `bin/` não são disponibilizados neste repositório.

Depois de instalar o FFmpeg, certifique-se de que ele esteja configurado no PATH do sistema.

Para verificar a instalação:

```bash
ffmpeg -version
```

Se o terminal reconhecer o comando e apresentar as informações da versão, a instalação está funcionando.

> **Importante:** caso alguma parte do código esteja configurada para procurar um executável dentro de `bin/`, será necessário ajustar esse caminho para utilizar a instalação do FFmpeg disponível no sistema.

---

## Configuração

Antes de iniciar o bot, é importante verificar os arquivos de configuração.

### Configuração do proprietário

**Arquivo:** `configure/dono/dono.js`

Esse arquivo concentra as informações relacionadas ao proprietário do bot e à identificação utilizada pelo projeto.

Edite os valores existentes conforme necessário, respeitando o formato definido no próprio arquivo.

### Configuração do prefixo

**Arquivo:** `configure/dono/prefixo.js`

Define o prefixo utilizado para executar os comandos.

O prefixo padrão utilizado nos exemplos deste projeto é:

```text
/
```

Assim, um comando pode ser executado da seguinte maneira:

```text
/sticker
```

Caso o prefixo seja alterado, os comandos deverão ser utilizados com o novo caractere configurado.

---

## Estrutura do projeto

O projeto é dividido em pastas para separar os comandos, as configurações, as APIs e os sistemas auxiliares.

A estrutura abaixo representa a organização conhecida do projeto. Alguns diretórios locais, como os utilizados para autenticação e executáveis, podem não estar presentes no repositório.

```text
Repositorio-Felix-Bot/
│
├── index.js
├── package.json
│
├── api/
│   └── figaudioApi.js
│
├── comando/
│   ├── sticker.js
│   ├── figaudio.js
│   └── casamento.js
│
├── configure/
│   ├── dono/
│   │   ├── dono.js
│   │   └── prefixo.js
│   │
│   └── gerenciadorErros.js
│
├── cliente_figaudio/
│   ├── index.html
│   └── server.js
│
└── ...
```

### Arquivos principais

| Arquivo ou pasta | Descrição |
|---|---|
| `index.js` | Arquivo principal responsável por iniciar o bot e estabelecer sua conexão com o WhatsApp. |
| `package.json` | Armazena informações do projeto, scripts e dependências do Node.js. |
| `api/` | Contém módulos responsáveis por funcionalidades que utilizam APIs e sistemas auxiliares. |
| `comando/` | Contém os módulos responsáveis pelos comandos do bot. |
| `configure/` | Armazena arquivos de configuração e gerenciamento de erros. |
| `cliente_figaudio/` | Contém os arquivos do cliente utilizado pelo sistema FigAudio. |

### Módulos de comandos

Os arquivos dentro de `comando/` são responsáveis por implementar as funcionalidades executadas pelos usuários.

Cada comando possui sua própria lógica, permitindo que as funcionalidades sejam organizadas e modificadas separadamente.

### Gerenciador de erros

**Arquivo:** `configure/gerenciadorErros.js`

Responsável por centralizar o registro de erros utilizados pelo projeto.

Isso facilita a identificação de problemas durante a execução do bot.

---

## Executando o bot

Depois de instalar as dependências e realizar as configurações, abra o terminal na pasta principal do projeto.

Execute:

```bash
node --no-warnings index.js
```

O arquivo `index.js` iniciará o processo principal do Felix Bot.

Na primeira execução, será necessário realizar a autenticação com o WhatsApp.

Para encerrar o processo, utilize:

```text
Ctrl + C
```

---

## Comandos disponíveis

Os comandos são utilizados diretamente nas conversas do WhatsApp, respeitando o prefixo configurado.

### Sticker

**Comandos:**

```text
/s
/sticker
```

Cria uma figurinha a partir de uma imagem ou vídeo enviado na conversa.

O comando também pode utilizar mídias respondidas ou citadas, dependendo do formato da mensagem.

O processamento da mídia é realizado com auxílio do FFmpeg.

### FigAudio

**Comando:**

```text
/sa
```

Relacionado ao sistema FigAudio, responsável pelo envio de figurinhas associadas a áudio.

O funcionamento dessa integração depende dos módulos presentes em `api/` e do cliente FigAudio.

### Casamento

**Arquivo:** `comando/casamento.js`

Implementa o sistema de solicitações de casamento entre usuários.

O módulo controla solicitações pendentes e verifica a resposta do usuário solicitado.

> A lista acima apresenta os comandos identificados na documentação disponível. Consulte os módulos dentro de `comando/` para verificar a implementação e os parâmetros de cada comando.

---

## Sistema FigAudio

O FigAudio é um sistema auxiliar do Felix Bot que permite trabalhar com figurinhas acompanhadas de áudio.

Sua implementação é dividida em módulos para separar o processamento, a comunicação com o cliente e o envio das mídias.

### Arquivos envolvidos

| Arquivo | Responsabilidade |
|---|---|
| `api/figaudioApi.js` | Contém as funções responsáveis pela integração e pelo processamento dos pacotes FigAudio. |
| `comando/figaudio.js` | Implementa o comando utilizado para acessar a funcionalidade. |
| `cliente_figaudio/index.html` | Interface do cliente FigAudio. |
| `cliente_figaudio/server.js` | Servidor responsável pela comunicação com o cliente. |

### Comunicação com o cliente

O cliente FigAudio utiliza um servidor local para receber e disponibilizar informações ao bot.

A porta padrão documentada para esse serviço é:

```text
3847
```

Ela pode ser modificada através da variável de ambiente:

```text
FIGAUDIO_CLIENT_PORT
```

Exemplo no PowerShell:

```powershell
$env:FIGAUDIO_CLIENT_PORT="4000"
```

Nesse exemplo, o serviço utilizará a porta `4000` em vez da porta padrão.

---

## FFmpeg

O FFmpeg é uma dependência importante para as funcionalidades de processamento de mídia.

Ele é utilizado em operações como:

- Conversão de imagens para WebP.
- Processamento de vídeos.
- Geração de figurinhas animadas.
- Ajustes de resolução e proporção.
- Conversão de formatos de mídia.

### Sobre a pasta bin/

Os executáveis do FFmpeg não estão incluídos neste repositório.

Portanto, o usuário deverá instalar o FFmpeg separadamente e disponibilizá-lo no PATH do sistema, ou configurar o caminho do executável utilizado pelo código.

Isso evita depender de um executável específico de uma única instalação do projeto.

---

## Autenticação do WhatsApp

O Felix Bot utiliza autenticação para manter a conexão com a conta do WhatsApp.

Na primeira execução, será necessário realizar o pareamento seguindo as instruções exibidas no terminal.

Após a autenticação, os dados da sessão são armazenados localmente para permitir que o bot reconecte sem exigir um novo pareamento a cada inicialização.

**Atenção:** os arquivos de autenticação contêm informações sensíveis.

Nunca compartilhe, publique ou envie esses arquivos para outras pessoas. Também não os adicione ao GitHub.

Caso precise trocar a conta conectada, encerre o bot e faça um backup da sessão antes de alterar ou remover os arquivos de autenticação.

---

## Solução de problemas

### O comando `node` não é reconhecido

Verifique se o Node.js foi instalado corretamente e se está disponível no PATH do sistema.

### Erro ao instalar dependências

Execute novamente:

```bash
npm install
```

Verifique também se está na pasta que contém o arquivo `package.json`.

### FFmpeg não encontrado

Execute:

```bash
ffmpeg -version
```

Se o comando não for reconhecido, verifique a instalação e a configuração do PATH.

Se o projeto estiver procurando um executável dentro de `bin/`, será necessário ajustar o caminho utilizado pelo código.

### O bot não consegue conectar ao WhatsApp

Verifique se a sessão de autenticação está válida e se não existe outra instância do bot utilizando a mesma sessão simultaneamente.

Se necessário, faça um novo pareamento, preservando uma cópia dos dados antigos antes de qualquer alteração.

---

## Observações

- Não exclua arquivos de configuração sem verificar quais módulos dependem deles.
- Não compartilhe os arquivos de autenticação do WhatsApp.
- Não publique tokens, credenciais ou informações privadas.
- O FFmpeg deve ser instalado separadamente.
- Não é necessário versionar a pasta `node_modules/`, pois suas dependências podem ser instaladas através do `npm install`.
- Os arquivos executáveis da pasta `bin/` não fazem parte deste repositório.

---

## Referências

- [Node.js](https://nodejs.org/)
- [npm](https://www.npmjs.com/)
- [Baileys Wiki](https://baileys.wiki/)
- [Baileys - GitHub](https://github.com/WhiskeySockets/Baileys)
- [Baileys Migration v7](https://baileys.wiki/migration/v7)
- [FFmpeg](https://ffmpeg.org/)
- [Jimp - GitHub](https://github.com/jimp-dev/jimp)

---

**Desenvolvido por JEFF-SAN98.**

**Felix Bot | WhatsApp Automation Project**
