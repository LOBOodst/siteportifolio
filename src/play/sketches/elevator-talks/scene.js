/*
  The conversation, as plain data. An original scene for this page.

  A list of nodes plays from top to bottom. A choice opens another list
  (`after`), and so on, as deep as you like. When a list runs out, the story
  goes back to the list it came from. So a new branch is only more data:
  nothing in the code has to change.

  node
    who      "he", "you" or "all"
    say      the line. "|" is a short breath, "~" turns slow letters on or off
    cut      camera: "wide", "both", "he", "you", "cake", "cable", "door"
    ask      where the camera goes once it is your turn
    mood     face and posture of the speaker
    act      something that happens in the picture
    choices  what you can answer
    time     seconds to answer
    silence  the list that plays if you don't
    end      which ending this is
  choice
    text, trust, flag, after
    when     { flag } | { trust: at least } | { under: less than }
*/
export const SCENE = [
  { act: "stop", wait: 2.6, cut: "wide" },
  {
    id: "stop",
    who: "he",
    cut: "both",
    mood: "polite",
    say: {
      pt: "Parou.| Ele faz isso quando gosta de alguém.",
      en: "We've stopped.| It does that when it likes someone.",
      fr: "On est bloqués.| Il fait ça quand quelqu'un lui plaît.",
    },
    time: 9,
    choices: [
      {
        text: {
          pt: "Quem, o elevador?",
          en: "Who, the lift?",
          fr: "Qui ça, l'ascenseur\u00a0?",
        },
        trust: 1,
        after: [
          {
            who: "he",
            mood: "amused",
            say: {
              pt: "O elevador, sim.| Eu demoro um pouco mais.",
              en: "The lift, yes.| I take a little longer.",
              fr: "L'ascenseur, oui.| Moi, il me faut plus de temps.",
            },
          },
        ],
      },
      {
        text: {
          pt: "Vou apertar o alarme.",
          en: "I'm pressing the alarm.",
          fr: "J'appuie sur l'alarme.",
        },
        trust: -1,
        flag: "alarm",
        after: [
          {
            who: "he",
            cut: "he",
            mood: "stern",
            say: {
              pt: "Fique à vontade.|| Quem atende sou eu.",
              en: "Be my guest.|| I'm the one who answers it.",
              fr: "Je vous en prie.|| C'est moi qui réponds.",
            },
          },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        mood: "polite",
        say: {
          pt: "Entendi.| Também não gosto de conversa de elevador.",
          en: "Quite right.| I don't care for small talk in lifts either.",
          fr: "Je comprends.| Moi non plus, je n'aime pas parler dans les ascenseurs.",
        },
      },
    ],
  },
  {
    id: "cake",
    who: "he",
    cut: "he",
    mood: "polite",
    act: "lift-box",
    say: {
      pt: "Não repare na caixa.| É um bolo de despedida.",
      en: "Don't mind the box.| It's a farewell cake.",
      fr: "Ne faites pas attention à la boîte.| C'est un gâteau de départ.",
    },
    time: 9,
    choices: [
      {
        text: {
          pt: "Quem vai embora?",
          en: "Who's leaving?",
          fr: "Qui s'en va\u00a0?",
        },
        after: [
          {
            who: "he",
            mood: "polite",
            say: {
              pt: "Ainda não decidiram.",
              en: "They haven't decided yet.",
              fr: "Ce n'est pas encore décidé.",
            },
          },
        ],
      },
      {
        text: { pt: "É de quê?", en: "What kind?", fr: "Il est à quoi\u00a0?" },
        trust: 1,
        after: [
          {
            who: "he",
            mood: "amused",
            say: {
              pt: "Cenoura.| Ninguém consegue ficar bravo com bolo de cenoura.",
              en: "Carrot.| Nobody can stay cross with a carrot cake.",
              fr: "À la carotte.| Personne ne reste fâché devant un gâteau à la carotte.",
            },
          },
        ],
      },
      {
        text: {
          pt: "E o alarme?",
          en: "What about the alarm?",
          fr: "Et l'alarme\u00a0?",
        },
        when: { flag: "alarm" },
        after: [
          {
            who: "he",
            mood: "stern",
            say: {
              pt: "Já atendi.|| Falei que está tudo bem.",
              en: "I answered it.|| I said everything was fine.",
              fr: "J'ai répondu.|| J'ai dit que tout allait bien.",
            },
          },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        mood: "amused",
        say: {
          pt: "Pode olhar.| Olhar não tira pedaço.",
          en: "Go on, look.| Eyes don't leave crumbs.",
          fr: "Vous pouvez regarder.| Les yeux, ça ne fait pas de miettes.",
        },
      },
    ],
  },
  {
    id: "name",
    who: "he",
    cut: "cake",
    ask: "both",
    mood: "eager",
    act: "open-box",
    say: {
      pt: "Veja: “Adeus”, vírgula, e mais nada.| Como se escreve o seu nome?",
      en: "See? “Goodbye”, comma, and then nothing.| How do you spell your name?",
      fr: "Regardez\u00a0: «\u00a0Adieu\u00a0», virgule, et puis rien.| Votre nom, ça s'écrit comment\u00a0?",
    },
    time: 9,
    choices: [
      {
        text: {
          pt: "Por que o meu?",
          en: "Why mine?",
          fr: "Pourquoi le mien\u00a0?",
        },
        after: [
          {
            who: "he",
            cut: "he",
            mood: "polite",
            say: {
              pt: "Porque a lista de hoje é curta.",
              en: "Because tonight's list is short.",
              fr: "Parce que la liste de ce soir est courte.",
            },
          },
        ],
      },
      {
        text: {
          pt: "Põe “a quem possa interessar”.",
          en: "Put “To whom it may concern”.",
          fr: "Mettez «\u00a0À qui de droit\u00a0».",
        },
        trust: 1,
        after: [
          {
            who: "he",
            cut: "both",
            mood: "amused",
            say: {
              pt: "Rá.|| Já usei essa em 1989.",
              en: "Ha.|| I used that one in 1989.",
              fr: "Ha.|| Je l'ai déjà faite en 1989.",
            },
          },
        ],
      },
      {
        text: {
          pt: "Do jeito que se fala.",
          en: "Just how it sounds.",
          fr: "Comme ça se prononce.",
        },
        flag: "name",
        after: [
          {
            who: "he",
            cut: "he",
            mood: "eager",
            say: {
              pt: "Bonito nome.| Vou pôr a lápis, por enquanto.",
              en: "Lovely name.| I'll put it in pencil for now.",
              fr: "Joli nom.| Je le note au crayon, pour l'instant.",
            },
          },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        cut: "both",
        mood: "polite",
        say: {
          pt: "Sem pressa.| O glacê também está pensando.",
          en: "No hurry.| The icing is thinking too.",
          fr: "Rien ne presse.| Le glaçage réfléchit aussi.",
        },
      },
    ],
  },
  {
    id: "late",
    who: "he",
    cut: "both",
    mood: "polite",
    say: {
      pt: "Quase ninguém fica até esta hora.| Hoje, só você e o Prado, do nono andar.",
      en: "Hardly anyone stays this late.| Tonight it's just you, and Mr Prado up on nine.",
      fr: "Presque personne ne reste si tard.| Ce soir, il n'y a que vous, et monsieur Prado, au neuvième.",
    },
    time: 9,
    choices: [
      {
        text: {
          pt: "O Prado é meu chefe.",
          en: "Mr Prado is my boss.",
          fr: "Monsieur Prado, c'est mon chef.",
        },
        flag: "boss",
        after: [
          {
            who: "he",
            cut: "he",
            mood: "stern",
            say: {
              pt: "Eu sei.|| Ele nunca segura a porta.",
              en: "I know.|| He never holds the door.",
              fr: "Je sais.|| Il ne retient jamais la porte.",
            },
          },
        ],
      },
      {
        text: {
          pt: "Você trabalha aqui há muito tempo?",
          en: "Have you worked here long?",
          fr: "Vous travaillez ici depuis longtemps\u00a0?",
        },
        trust: 1,
        after: [
          {
            who: "he",
            mood: "amused",
            say: {
              pt: "Desde antes do prédio.| Sem elevador, cansava bem mais.",
              en: "Since before the building.| It was harder work without a lift.",
              fr: "Depuis avant l'immeuble.| Sans ascenseur, c'était bien plus fatigant.",
            },
          },
        ],
      },
      {
        text: {
          pt: "E você, a que horas sai?",
          en: "And you, when do you finish?",
          fr: "Et vous, vous finissez à quelle heure\u00a0?",
        },
        trust: 2,
        after: [
          {
            who: "he",
            cut: "he",
            mood: "moved",
            say: {
              pt: "~...~|| Nunca tinham me perguntado isso.",
              en: "~...~|| Nobody has ever asked me that.",
              fr: "~...~|| On ne me l'avait jamais demandé.",
            },
          },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        mood: "polite",
        say: {
          pt: "O Prado também não responde.| No caso dele, acho que é a gravata.",
          en: "Mr Prado doesn't answer either.| With him I think it's the tie.",
          fr: "Monsieur Prado ne répond pas non plus.| Lui, je crois que c'est la cravate.",
        },
      },
    ],
  },
  {
    id: "cable",
    who: "he",
    cut: "cable",
    mood: "listening",
    act: "groan",
    say: {
      pt: "Ouviu?| Foi o cabo.| Ele tem opinião sobre tudo.",
      en: "Hear that?| That was the cable.| It has opinions about everything.",
      fr: "Vous avez entendu\u00a0?| C'était le câble.| Il a un avis sur tout.",
    },
    time: 8,
    choices: [
      {
        text: {
          pt: "A gente vai cair?",
          en: "Are we going to fall?",
          fr: "On va tomber\u00a0?",
        },
        after: [
          {
            who: "he",
            cut: "he",
            mood: "polite",
            say: {
              pt: "Cair, não.|| Descer com pressa.",
              en: "Fall? No.|| Go down in a hurry.",
              fr: "Tomber, non.|| Descendre un peu vite.",
            },
          },
        ],
      },
      {
        text: {
          pt: "Segura firme esse bolo.",
          en: "Hold on to that cake.",
          fr: "Tenez bien ce gâteau.",
        },
        trust: 1,
        after: [
          {
            who: "he",
            cut: "both",
            mood: "amused",
            say: {
              pt: "Com a minha vida.|| Modo de dizer.",
              en: "With my life.|| So to speak.",
              fr: "Au péril de ma vie.|| Enfin, façon de parler.",
            },
          },
        ],
      },
      {
        text: {
          pt: "E o que ele acha de mim?",
          en: "What does it think of me?",
          fr: "Et de moi, il pense quoi\u00a0?",
        },
        when: { trust: 2 },
        trust: 1,
        flag: "boss",
        after: [
          {
            who: "he",
            cut: "both",
            mood: "amused",
            say: {
              pt: "Que você pesa menos que o Prado.",
              en: "That you weigh less than Mr Prado.",
              fr: "Que vous pesez moins que monsieur Prado.",
            },
          },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        cut: "both",
        mood: "listening",
        say: {
          pt: "Isso.| Se a gente não falar nada, ele esquece.",
          en: "That's it.| Say nothing and it forgets.",
          fr: "Voilà.| Si on ne dit rien, il oublie.",
        },
      },
    ],
  },
  {
    id: "icing",
    who: "he",
    cut: "cake",
    ask: "he",
    mood: "eager",
    say: {
      pt: "O glacê está secando.| ~Preciso de um nome.~",
      en: "The icing is drying.| ~I need a name.~",
      fr: "Le glaçage sèche.| ~Il me faut un nom.~",
    },
    time: 10,
    choices: [
      {
        text: { pt: "Pode pôr o meu.", en: "Put mine.", fr: "Mettez le mien." },
        after: "party",
      },
      {
        text: {
          pt: "Prado. Com P.",
          en: "Prado. With a P.",
          fr: "Prado. Avec un\u00a0P.",
        },
        when: { flag: "boss" },
        after: "boss",
      },
      {
        text: {
          pt: "Deixa sem nome. Você tem garfo?",
          en: "Leave it blank. Got a fork?",
          fr: "Laissez vide. Vous avez une fourchette\u00a0?",
        },
        when: { trust: 3 },
        after: "fork",
      },
      {
        text: {
          pt: "Eu vou de escada.",
          en: "I'll take the stairs.",
          fr: "Je vais prendre l'escalier.",
        },
        when: { under: 3 },
        after: [
          {
            who: "he",
            cut: "he",
            mood: "stern",
            say: {
              pt: "Que escada?",
              en: "What stairs?",
              fr: "Quel escalier\u00a0?",
            },
          },
          { jump: "party" },
        ],
      },
    ],
    silence: [
      {
        who: "he",
        cut: "he",
        mood: "eager",
        say: {
          pt: "Quem cala consente.",
          en: "Silence gives consent.",
          fr: "Qui ne dit mot consent.",
        },
      },
      { jump: "party" },
    ],
  },
];

/* The endings, by name, so that more than one branch can lead to each. */
export const ENDINGS = {
  party: [
    {
      who: "he",
      cut: "cake",
      mood: "amused",
      act: "write-you",
      say: {
        pt: "Ficou lindo.| Vamos, estão esperando.",
        en: "It looks lovely.| Come along, they're waiting.",
        fr: "C'est magnifique.| Venez, on vous attend.",
      },
    },
    { act: "ride", to: -1, wait: 3.4, cut: "wide" },
    { act: "doors", wait: 1.5, cut: "door" },
    {
      who: "all",
      cut: "door",
      say: { pt: "~Surpresa.~", en: "~Surprise.~", fr: "~Surprise.~" },
    },
    {
      end: "party",
      won: false,
      line: {
        pt: "Final 1 de 3: a festa é sua, e a porta só abre por fora.",
        en: "Ending 1 of 3: the party is for you, and the door only opens from the outside.",
        fr: "Fin 1 sur 3\u00a0: la fête est pour vous, et la porte ne s'ouvre que de l'extérieur.",
      },
    },
  ],
  boss: [
    {
      who: "he",
      cut: "cake",
      mood: "amused",
      act: "write-boss",
      say: {
        pt: "Ótima escolha.| Ele adora surpresa.",
        en: "Good choice.| He loves surprises.",
        fr: "Excellent choix.| Il adore les surprises.",
      },
    },
    { act: "ride", to: 9, wait: 3.2, cut: "wide" },
    { act: "doors", wait: 1.3, cut: "wide" },
    { act: "leave", wait: 2.2, cut: "door" },
    {
      who: "he",
      cut: "door",
      mood: "polite",
      say: {
        pt: "Boa noite.| Obrigado por segurar a porta.",
        en: "Good night.| Thank you for holding the door.",
        fr: "Bonne nuit.| Merci d'avoir retenu la porte.",
      },
    },
    {
      end: "boss",
      won: true,
      line: {
        pt: "Final 2 de 3: você chegou em casa. Segunda-feira tem bolo na copa.",
        en: "Ending 2 of 3: you made it home. There will be cake in the office kitchen on Monday.",
        fr: "Fin 2 sur 3\u00a0: vous voilà à la maison. Lundi, il y aura du gâteau au bureau.",
      },
    },
  ],
  fork: [
    {
      who: "he",
      cut: "he",
      mood: "moved",
      say: {
        pt: "Tenho dois.|| Desde 1974.",
        en: "I have two.|| Since 1974.",
        fr: "J'en ai deux.|| Depuis 1974.",
      },
    },
    { act: "eat", wait: 3, cut: "cake" },
    { act: "ride", to: 0, wait: 3.6, cut: "wide" },
    { act: "doors", wait: 1.6, cut: "door" },
    {
      who: "he",
      cut: "door",
      mood: "happy",
      say: {
        pt: "Pode ir.| Eu seguro a porta.",
        en: "After you.| I'll hold the door.",
        fr: "Après vous.| Je tiens la porte.",
      },
    },
    {
      end: "fork",
      won: true,
      line: {
        pt: "Final 3 de 3: não sobrou nem migalha, e todo mundo foi para casa.",
        en: "Ending 3 of 3: not a crumb left, and everyone went home.",
        fr: "Fin 3 sur 3\u00a0: plus une miette, et tout le monde est rentré.",
      },
    },
  ],
};
