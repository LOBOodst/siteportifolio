// The scraps of cloth the house sews on for people who poke at things.
export const achievements = {
  pt: {
    patches: {
      title: "Retalhos",
      intro:
        "A casa costura um retalho para quem mexe nas coisas. Os seus ficam guardados só neste navegador.",
      count: (n, all) => `${n} de ${all} costurados`,
      sewn: "Costurado",
      missing: "Falta este",
      got: (name) => `Retalho novo: ${name}`,
      items: {
        hat: {
          name: "Boas maneiras",
          done: "Você tirou o chapéu para a casa.",
          hint: "O chapéu lá de cima gosta de ser cumprimentado.",
        },
        toys: {
          name: "Oito anos de novo",
          done: "Você mexeu em tudo o que havia no quarto.",
          hint: "Ainda há brinquedos parados no primeiro quarto.",
        },
        opened: {
          name: "A porta era um quadro",
          done: "Você abriu um projeto.",
          hint: "Um dos quadros da galeria não está ali só de enfeite.",
        },
        played: {
          name: "Só mais uma",
          done: "Você jogou um esboço até o fim.",
          hint: "Tem esboço que dá para jogar até o fim.",
        },
        debug: {
          name: "Atrás do papel de parede",
          done: "Você digitou o código e viu os contornos. Repita para desligar.",
          hint: "Um código antigo está escrito no fim da página.",
        },
      },
    },
  },
  en: {
    patches: {
      title: "Patches",
      intro:
        "The house sews on a patch for anyone who pokes at things. Yours are kept in this browser only.",
      count: (n, all) => `${n} of ${all} sewn on`,
      sewn: "Sewn on",
      missing: "Still missing",
      got: (name) => `New patch: ${name}`,
      items: {
        hat: {
          name: "Good manners",
          done: "You tipped your hat to the house.",
          hint: "The hat upstairs likes to be greeted.",
        },
        toys: {
          name: "Eight years old again",
          done: "You played with everything in the room.",
          hint: "Some toys in the first room are still waiting.",
        },
        opened: {
          name: "The picture was a door",
          done: "You opened a project.",
          hint: "One of the pictures in the gallery is not just for show.",
        },
        played: {
          name: "Just one more go",
          done: "You played a sketch to the end.",
          hint: "Some sketches can be played to the end.",
        },
        debug: {
          name: "Behind the wallpaper",
          done: "You typed the code and saw the outlines. Repeat it to turn them off.",
          hint: "An old code is written at the bottom of the page.",
        },
      },
    },
  },
  fr: {
    patches: {
      title: "Pièces cousues",
      intro:
        "La maison coud une pièce pour ceux qui touchent à tout. Les vôtres restent dans ce navigateur.",
      count: (n, all) => `${n} sur ${all} cousues`,
      sewn: "Cousue",
      missing: "Il manque celle-ci",
      got: (name) => `Nouvelle pièce\u00a0: ${name}`,
      items: {
        hat: {
          name: "Bonnes manières",
          done: "Vous avez salué la maison du chapeau.",
          hint: "Le chapeau d'en haut aime qu'on le salue.",
        },
        toys: {
          name: "Huit ans à nouveau",
          done: "Vous avez joué avec tout ce qu'il y avait dans la chambre.",
          hint: "Des jouets attendent encore dans la première pièce.",
        },
        opened: {
          name: "Le tableau était une porte",
          done: "Vous avez ouvert un projet.",
          hint: "Un des tableaux de la galerie n'est pas là que pour décorer.",
        },
        played: {
          name: "Encore une partie",
          done: "Vous avez joué une esquisse jusqu'au bout.",
          hint: "Certaines esquisses se jouent jusqu'au bout.",
        },
        debug: {
          name: "Derrière le papier peint",
          done: "Vous avez tapé le code et vu les contours. Refaites-le pour les masquer.",
          hint: "Un vieux code est écrit en bas de la page.",
        },
      },
    },
  },
};
