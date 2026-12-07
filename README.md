# Ricardo Tolini — Corretor de Imóveis (CRECI 122.471-F)

Plataforma imobiliária editorial em **tema claro exclusivo**, construída com React, TypeScript, Tailwind CSS v4, GSAP, Lenis, Vercel Serverless + Vercel Blob e integração Firebase (`gen-lang-client-0614114031`).

---

## 1. Instalação e Execução Local

```bash
npm install
npm run dev
```

O servidor Express + Vite inicia na porta `3000` (`http://localhost:3000`).

---

## 2. Publicação na Vercel e Variáveis de Ambiente

1. Conecte o repositório na Vercel (`Framework Preset: Vite` ou detecção automática com `vercel.json`).
2. No painel da Vercel, vá em **Storage > Create Database > Blob** e conecte o Blob Store ao projeto. Isso cria automaticamente a variável **`BLOB_READ_WRITE_TOKEN`**.
3. Em **Settings > Environment Variables**, configure os nomes das variáveis (nunca coloque segredos no código):
   - **`BLOB_READ_WRITE_TOKEN`** *(obrigatória na Vercel para gravação permanente de dados e mídias)*
   - **`ADMIN_EMAIL`** *(opcional — padrão configurado no servidor)*
   - **`ADMIN_SENHA`** *(recomendada — define/altera a senha administrativa no servidor)*
   - **`ADMIN_SESSION_SECRET`** *(opcional — segredo adicional para assinatura dos tokens de sessão)*
4. Faça o **Deploy** (ou **Redeploy** após criar as variáveis).

### Como trocar ou recuperar a senha do Admin
Altere a variável **`ADMIN_SENHA`** em **Vercel > Settings > Environment Variables** e execute um novo deploy.

---

## 3. Como Entrar no Painel Admin

1. Acesse o rodapé do site e clique em **Admin** (ou abra `/admin`).
2. Entre com o e-mail e a senha administrativos configurados (ou clique em **Entrar com Google (Firebase)** usando a conta autorizada).
3. **Importante para Firebase Auth na Vercel:** no Console do Firebase (`Authentication > Settings > Authorized domains`), adicione o seu domínio da Vercel (ex.: `seu-site.vercel.app`) para que o botão Google funcione no domínio publicado. Caso queira também autenticar diretamente no Firebase por E-mail/Senha, habilite o provedor **Email/Password** em `Authentication > Sign-in method` no Console do Firebase.

---

## 4. Logo Transparente e Marca d'Água Automática

1. No painel, acesse **Configurações & Marca d’Água > Logo & Marca d’Água**.
2. Envie sua logo em **PNG ou WebP com fundo transparente**.
3. O sistema verifica automaticamente o canal alfa da imagem e exibe a prévia sobre **fundo xadrez** e sobre foto de exemplo.
   - Se a logo não tiver transparência real, um aviso será exibido pedindo outro arquivo.
4. Ajuste posição, opacidade (12% a 35%), tamanho relativo (10% a 20%) e sombra discreta.
5. Ao subir fotos em qualquer imóvel ou empreendimento, o navegador aplica a marca d'água na versão pública (`WebP`, sem metadados EXIF/GPS) e preserva a **foto original limpa** separada.
6. É possível remover ou reaplicar a marca em cada foto individualmente ou em lote nas Configurações.

---

## 5. Cadastrar e Publicar o Primeiro Imóvel

1. O catálogo nasce **vazio** (nenhum imóvel fictício).
2. Vá em **Imóveis > Novo imóvel**.
3. Preencha título, código, finalidade, tipo, valor (ou *Sob consulta*), bairro, cidade, medidas e descrição.
4. Envie as fotos (com prévia antes/depois) e, se desejar, o **vídeo real do imóvel** (upload direto ao Vercel Blob com suporte multipart até **500 MB**, sem erro 413).
5. Mude o status para **Publicado** e clique em **Salvar imóvel**. O imóvel aparece imediatamente no portfólio público, sem novo deploy.

---

## 6. Vídeo de Entrada (Hero)

1. Vá em **Configurações & Marca d’Água > Vídeo de Entrada**.
2. Envie o vídeo horizontal (desktop `≥ 768px`) e/ou o vídeo vertical (celular `< 768px`).
3. Sem vídeo enviado, o site exibe automaticamente a entrada tipográfica editorial clara.

---

## 7. Backup e Restauração

Antes de toda gravação de configurações, imóveis, empreendimentos, landing pages ou leads, uma cópia da versão anterior é salva automaticamente. Para restaurar, acesse **Configurações & Marca d’Água > Integrações, Firebase & Backup**.

---

## 8. Firebase e Módulos Opcionais

- **Firebase Provisionado:** projeto `gen-lang-client-0614114031` com `firebase-applet-config.json`, `firebase-blueprint.json` e regras rígidas em `firestore.rules`.
- **Variáveis opcionais do módulo servidor Firebase** (somente se utilizar Admin SDK em backend próprio): `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
- **IA Editorial de Fotos (`GEMINI_API_KEY` ou `GOOGLE_AI_API_KEY`):** quando configurada no servidor, habilita o botão de rascunho revisável na ficha do imóvel. Sem chave, permanece inativa e identificada no painel.
- **Vídeo Generativo por IA (`AI_VIDEO_PROVIDER`):** preparado e inativo até configuração de credencial e aprovação de custo.

---

## 9. Domínio Próprio e Manutenção

Adicione seu domínio em **Vercel > Settings > Domains**, atualize o campo Domínio nas Configurações do painel e adicione o mesmo domínio nos domínios autorizados do Firebase Authentication caso utilize o login Google.
