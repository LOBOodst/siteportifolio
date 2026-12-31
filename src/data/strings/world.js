// The storeys under the gallery: workshop, study, games, cellar and footer.
export const world = {
  pt: {
    appliedIn: "Aplicado em",
    stackHint:
      "Passe o mouse por uma peça: o fio vermelho mostra em que jogo ela está.",
    stackHintTouch:
      "Toque em uma peça ou em uma foto: o fio vermelho mostra o que liga uma à outra.",
    skillSeenIn: (skill, games) => `${skill}. Veja em ${games}.`,
    projectUses: (game, skills) => `${game}. Aqui usei: ${skills}.`,
    gamesHint: "Cada um muda este quarto. O desenho também responde.",
    gamesHintTouch: "Cada um muda este quarto. Toque no desenho também.",
    madeWith: "O cenário deste site é desenhado por código, em canvas e SVG.",
    copyEmail: "Copiar e-mail",
    copyFailed: "Não copiou.",
  },
  en: {
    appliedIn: "Applied in",
    stackHint:
      "Point at a piece: the red thread shows which game it went into.",
    stackHintTouch:
      "Tap a piece or a photo: the red thread shows what ties them together.",
    skillSeenIn: (skill, games) => `${skill}. See it in ${games}.`,
    projectUses: (game, skills) => `${game}. What I used here: ${skills}.`,
    gamesHint: "Each one changes this room. The drawing answers back too.",
    gamesHintTouch: "Each one changes this room. Tap the drawing too.",
    madeWith: "The scenery on this site is drawn by code, in canvas and SVG.",
    copyEmail: "Copy email",
    copyFailed: "Not copied.",
  },
  fr: {
    appliedIn: "Appliqué dans",
    stackHint:
      "Survolez une pièce\u00a0: le fil rouge montre dans quel jeu elle se trouve.",
    stackHintTouch:
      "Touchez une pièce ou une photo\u00a0: le fil rouge montre ce qui les relie.",
    skillSeenIn: (skill, games) => `${skill}. À voir dans ${games}.`,
    projectUses: (game, skills) =>
      `${game}. Ici, j'ai utilisé\u00a0: ${skills}.`,
    gamesHint: "Chacun change cette pièce. Le dessin réagit aussi.",
    gamesHintTouch: "Chacun change cette pièce. Touchez aussi le dessin.",
    madeWith:
      "Le décor de ce site est dessiné par du code, en canvas et en SVG.",
    copyEmail: "Copier l'e-mail",
    copyFailed: "Non copié.",
  },
};
