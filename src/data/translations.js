import { achievements } from "./strings/achievements";
import { hero } from "./strings/hero";
import { play } from "./strings/play";
import { projects } from "./strings/projects";
import { world } from "./strings/world";

export const profileConfig = {
  name: "Hosch Alef",
  discordTag: "lobo_spartans",
  github: "https://github.com/LOBOodst",
  linkedin: "https://www.linkedin.com/in/alefhosch/",
  email: "mailto:alefah.ah@gmail.com",
  cvPath: "CV/Hosch_Alef_CV2.pdf",
  profileImg: "images/photo_portifolio.png",
};

const base = {
  pt: {
    gamesHeading: "Jogos que me formaram",
    games: [
      {
        title: "Halo",
        text: "Parte essencial da minha infância e do meu primeiro console, um Xbox.",
      },
      {
        title: "Alice: Madness Returns",
        text: "Uma referência em construção de universo e em direção de arte gótica, um estilo que também admiro no trabalho de Tim Burton.",
      },
      {
        title: "Gris & Ori and the Blind Forest",
        text: "A prova de que um jogo independente pode ter um impacto emocional e moral que poucos jogos alcançam. Dá para sentir o cuidado em cada detalhe.",
      },
    ],
    cheatHint: "Dica: ↑ ↑ ↓ ↓ ← → ← → B A",
    debugOn: "Debug draw ativado. Repita o código para desligar.",
    debugOff: "Debug draw desativado.",
    aboutQuote:
      "O que mais me empolga é criar universos onde cada detalhe tem uma história por trás.",
    navProjects: "Projetos",
    navStack: "Stack",
    navAbout: "Sobre",
    projectsHeading: "Projetos",
    projectsIntro:
      "Jogos e protótipos em que programei o gameplay. Abra um projeto para ver o vídeo, o que eu fiz e como funciona.",
    stackHeading: "Stack técnica",
    stackIntro:
      "As áreas em que mais trabalho, e os projetos onde cada uma aparece.",
    aboutHeading: "Sobre mim",
    skipToContent: "Pular para o conteúdo",
    openMenu: "Abrir menu",
    closeMenu: "Fechar menu",
    languageLabel: "Idioma",
    closeModal: "Fechar projeto",
    videoThumb: "Vídeo",
    openGamePage: "Abrir página do jogo",
    githubRepo: "Código no GitHub",
    copyDiscord: "Copiar usuário do Discord",
    statusAvailable: "Estágio na Myth Jeux até jan. 2027",
    exploreProjects: "Ver projetos",
    prevProject: "Projeto anterior",
    nextProject: "Próximo projeto",
    allProjects: "Todos os projetos",
    contactBtn: "Contato",
    contactHero: "Me escreva. A carta cai aqui no porão.",
    contactSub:
      "Estou em estágio na Myth Jeux até janeiro de 2027. E-mail é o jeito mais rápido de falar comigo.",
    backBtn: "Voltar",
    techSheet: "Ficha técnica",
    mainRole: "Função",
    viewProject: "Ver projeto",
    location: "Bélgica / Remoto",
    downloadCV: "Currículo (PDF)",
    heroSummary:
      "Programo gameplay em C++ na Unreal e em C# na Unity. Meu trabalho é pegar uma ideia de design e deixá-la boa de jogar.",
    aboutText:
      "Gosto de pegar uma ideia de game design e transformá-la em código que funciona bem e é bom de jogar, seja em C++ na Unreal Engine 5 ou em C# na Unity. Em vários projetos fui o único programador do time, então já mexi em IA, física, rede, saves e interface.\n\nFora do código, crio universos com lore densa: histórias de fundo, facções e bestiários com criaturas e tipos próprios. Sou fascinado por literatura fantástica. O que mais me empolga é criar universos onde cada detalhe tem uma história por trás.",
    copySuccess: "Copiado.",
    howTitle: "Como funciona",
    strengthsTitle: "O que deu certo",
    weaknessesTitle: "O que eu faria diferente",
    techWinsTitle: "Destaques técnicos",
    factTeam: "Equipe",
    factDuration: "Duração",
    factContext: "Contexto",
    factImages: "Imagens",
    myWorkTitle: "O que eu fiz",
    stackLabel: "Tecnologias",
    filterAll: "Todos",
    filterCpp: "C++ / Unreal",
    filterCsharp: "C# / Unity",
    videoBadge: "Vídeo",
  },
  en: {
    gamesHeading: "Games that shaped me",
    games: [
      {
        title: "Halo",
        text: "A defining part of my childhood and of my first console, an Xbox.",
      },
      {
        title: "Alice: Madness Returns",
        text: "A reference for world-building and gothic art direction, a style I also admire in Tim Burton's work.",
      },
      {
        title: "Gris & Ori and the Blind Forest",
        text: "Proof that an indie game can have an emotional and moral impact that few games reach. You can feel the care in every detail.",
      },
    ],
    cheatHint: "Tip: ↑ ↑ ↓ ↓ ← → ← → B A",
    debugOn: "Debug draw on. Enter the code again to turn it off.",
    debugOff: "Debug draw off.",
    aboutQuote:
      "What excites me most is building universes where every detail has a story behind it.",
    navProjects: "Projects",
    navStack: "Stack",
    navAbout: "About",
    projectsHeading: "Projects",
    projectsIntro:
      "Games and prototypes where I programmed the gameplay. Open a project to see the video, what I did and how it works.",
    stackHeading: "Technical stack",
    stackIntro:
      "The areas I work in most, and the projects where each one shows up.",
    aboutHeading: "About me",
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    languageLabel: "Language",
    closeModal: "Close project",
    videoThumb: "Video",
    openGamePage: "Open game page",
    githubRepo: "Code on GitHub",
    copyDiscord: "Copy Discord username",
    statusAvailable: "Interning at Myth Jeux until Jan 2027",
    exploreProjects: "View projects",
    prevProject: "Previous project",
    nextProject: "Next project",
    allProjects: "All projects",
    contactBtn: "Contact",
    contactHero: "Write to me. The letter lands down here.",
    contactSub:
      "I'm interning at Myth Jeux until January 2027. Email is the fastest way to reach me.",
    backBtn: "Back",
    techSheet: "Fact sheet",
    mainRole: "Role",
    viewProject: "View project",
    location: "Belgium / Remote",
    downloadCV: "CV (PDF)",
    heroSummary:
      "I program gameplay in C++ with Unreal and C# with Unity. My job is to take a design idea and make it feel good to play.",
    aboutText:
      "I like taking a game design idea and turning it into code that works well and feels good to play, whether that's C++ in Unreal Engine 5 or C# in Unity. On several projects I was the only programmer on the team, so I've worked on AI, physics, networking, saves and UI.\n\nAway from the code, I build universes with dense lore: backstories, factions and bestiaries full of creatures with their own types. I'm fascinated by fantasy literature. What excites me most is building universes where every detail has a story behind it.",
    copySuccess: "Copied.",
    howTitle: "How it works",
    strengthsTitle: "What worked",
    weaknessesTitle: "What I'd do differently",
    techWinsTitle: "Technical highlights",
    factTeam: "Team",
    factDuration: "Duration",
    factContext: "Context",
    factImages: "Images",
    myWorkTitle: "What I did",
    stackLabel: "Technologies",
    filterAll: "All",
    filterCpp: "C++ / Unreal",
    filterCsharp: "C# / Unity",
    videoBadge: "Video",
  },
  fr: {
    gamesHeading: "Les jeux qui m'ont formé",
    games: [
      {
        title: "Halo",
        text: "Une part essentielle de mon enfance et de ma première console, une Xbox.",
      },
      {
        title: "Alice: Madness Returns",
        text: "Une référence en construction d'univers et en direction artistique gothique, un style que j'admire aussi chez Tim Burton.",
      },
      {
        title: "Gris & Ori and the Blind Forest",
        text: "La preuve qu'un jeu indépendant peut avoir un impact émotionnel et moral que peu de jeux atteignent. On sent le soin dans chaque détail.",
      },
    ],
    cheatHint: "Astuce\u00a0: ↑ ↑ ↓ ↓ ← → ← → B A",
    debugOn: "Debug draw activé. Refaites le code pour le désactiver.",
    debugOff: "Debug draw désactivé.",
    aboutQuote:
      "Ce qui me motive le plus, c'est de créer des univers où chaque détail a une histoire.",
    navProjects: "Projets",
    navStack: "Stack",
    navAbout: "À propos",
    projectsHeading: "Projets",
    projectsIntro:
      "Jeux et prototypes dont j'ai programmé le gameplay. Ouvrez un projet pour voir la vidéo, ce que j'ai fait et comment ça marche.",
    stackHeading: "Stack technique",
    stackIntro:
      "Les domaines sur lesquels je travaille le plus, et les projets où chacun apparaît.",
    aboutHeading: "À propos de moi",
    skipToContent: "Aller au contenu",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    languageLabel: "Langue",
    closeModal: "Fermer le projet",
    videoThumb: "Vidéo",
    openGamePage: "Ouvrir la page du jeu",
    githubRepo: "Code sur GitHub",
    copyDiscord: "Copier le pseudo Discord",
    statusAvailable: "En stage chez Myth Jeux jusqu'en janv. 2027",
    exploreProjects: "Voir les projets",
    prevProject: "Projet précédent",
    nextProject: "Projet suivant",
    allProjects: "Tous les projets",
    contactBtn: "Contact",
    contactHero: "Écrivez-moi. La lettre tombe ici, à la cave.",
    contactSub:
      "Je suis en stage chez Myth Jeux jusqu'en janvier 2027. L'e-mail est le moyen le plus rapide de me joindre.",
    backBtn: "Retour",
    techSheet: "Fiche technique",
    mainRole: "Rôle",
    viewProject: "Voir le projet",
    location: "Belgique / Télétravail",
    downloadCV: "CV (PDF)",
    aboutText:
      "J'aime prendre une idée de game design et la transformer en code qui fonctionne bien et qui est agréable à jouer, en C++ sous Unreal Engine 5 ou en C# sous Unity. Sur plusieurs projets, j'étais le seul programmeur de l'équipe\u00a0: j'ai donc touché à l'IA, à la physique, au réseau, aux sauvegardes et à l'interface.\n\nEn dehors du code, je crée des univers au lore dense\u00a0: histoires de fond, factions et bestiaires remplis de créatures avec leurs propres types. Je suis fasciné par la littérature fantastique. Ce qui me motive le plus, c'est de créer des univers où chaque détail a une histoire.",
    copySuccess: "Copié.",
    howTitle: "Comment ça marche",
    strengthsTitle: "Ce qui a marché",
    weaknessesTitle: "Ce que je ferais autrement",
    techWinsTitle: "Points techniques",
    factTeam: "Équipe",
    factDuration: "Durée",
    factContext: "Contexte",
    factImages: "Images",
    myWorkTitle: "Ma contribution",
    stackLabel: "Technologies",
    filterAll: "Tous",
    filterCpp: "C++ / Unreal",
    filterCsharp: "C# / Unity",
    videoBadge: "Vidéo",
  },
};

// Each part of the page keeps its own words in ./strings.
const parts = [hero, projects, world, play, achievements];

export const translations = Object.fromEntries(
  Object.entries(base).map(([lang, words]) => [
    lang,
    Object.assign({}, words, ...parts.map((part) => part[lang])),
  ]),
);
