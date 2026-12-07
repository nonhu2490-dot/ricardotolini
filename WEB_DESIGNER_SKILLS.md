# WEB_DESIGNER_SKILLS.md — Catálogo Permanente de Recursos Visuais e Movimento

Este documento registra todas as bibliotecas, efeitos visuais, parâmetros e fallbacks utilizados na plataforma imobiliária **Ricardo Tolini — Corretor de Imóveis**.

## 1. Stack de Movimento & Bibliotecas

| Biblioteca | Versão | Uso no Projeto | Licença | Fallback no Celular / Movimento Reduzido |
| :--- | :--- | :--- | :--- | :--- |
| **GSAP + ScrollTrigger** | `^3.x` (npm `gsap`) | Preloader de cortina marfim, revelação de títulos por linhas, cortina em imagem (`clip-path`), rail horizontal com pinning pontual e contagem numérica real. | Standard "No Charge" License (GSAP) | `prefers-reduced-motion: reduce` ignora animações de entrada, pinning e parallax; todo texto e mídia visível imediatamente. |
| **Lenis** | `^1.x` (npm `lenis`) | Rolagem suave sincronizada ao ticker do GSAP (`lagSmoothing(0)`). | MIT | Desabilitado automaticamente em `prefers-reduced-motion: reduce`; rolagem nativa no toque. |
| **Lucide React** | `^0.546.0` | Ícones funcionais de interface (busca, filtros, setas de galeria, fechar, upload, câmera). | ISC | Alvo mínimo de toque de `44px` no celular; nunca substituído por emojis. |
| **HTML5 Canvas API** | Nativa | Motor automático de marca d'água transparente, remoção de metadados EXIF/GPS e verificação de canal alfa da logo. | Padrão Web | Execução síncrona/assíncrona local no navegador sem custo de servidor. |

## 2. Catálogo de Efeitos Aplicados (Tema Claro Exclusivo)

1. **Preloader Cinematográfico Claro** (`src/components/Preloader.tsx`)
   - **Onde entra**: Carregamento inicial da página pública.
   - **Medida**: Máximo 1,6s; fundo marfim `#FAF7F1`, nome letra por letra em serifada `Cormorant Garamond`, contador `0–100`, linha dourada `#B08D4C`, saída em cortina dupla.
   - **Fallback**: Em `prefers-reduced-motion`, exibe imediatamente o conteúdo sem cortina nem contador.

2. **Hero Cinematográfico Claro / Editorial Tipográfico** (`src/components/HeroSection.tsx`)
   - **Onde entra**: Primeira dobra do site público.
   - **Com vídeo enviado no Admin**: Vídeo vertical (`< 768px`) e horizontal (`>= 768px`), `autoplay muted loop playsinline`, zoom sutil no primeiro scroll (`1.12 -> 1`) e véu claro `#FAF7F1`. Botão discreto de play se autoplay travar.
   - **Sem vídeo enviado**: Entrada tipográfica em escala de pôster (`clamp(2.5rem, 8.5vw, 7.5rem)`), textura de grão de filme leve e linha dourada desenhada.

3. **Menu Vivo** (`src/components/Navbar.tsx`)
   - **Onde entra**: Topo fixo em 3 zonas (marca, links de navegação com sublinhado dourado `0.35s`, CTA único).
   - **Comportamento**: Transparente sobre o hero; fundo marfim translúcido com desfoque ao rolar; oculta ao descer e retorna ao subir.
   - **Fallback**: No celular, menu gaveta claro com alvos `>= 44px`.

4. **Manifesto Cinético & Títulos Recortados** (`src/components/PublicSite.tsx`)
   - **Onde entra**: Seções do site público.
   - **Medida**: Palavras acendem de pedra `#8A8378` para tinta `#14161A` conforme rolagem (`scrub`); títulos com máscara de linha.

5. **Rail Horizontal de Destaques & Cards Empilhados de Bairros** (`src/components/PublicSite.tsx`)
   - **Onde entra**: Somente quando existem imóveis ou empreendimentos publicados em destaque / com bairro cadastrado.
   - **Fallback celular**: Rail horizontal com `scroll-snap-x` e arrasto nativo, sem pinning.

6. **Card Vivo de Galeria (`4:5`) & Cursor Customizado** (`src/components/PropertyCard.tsx`, `src/components/CustomCursor.tsx`)
   - **Onde entra**: Catálogo público.
   - **Medida**: Hover no desktop escala foto suavemente (`0.45s`, `power3.out`) e reproduz preview mudo do vídeo real do imóvel quando existir.
   - **Fallback toque**: Cursor customizado só é montado em `(hover: hover) and (pointer: fine)`; toque abre a ficha diretamente.
