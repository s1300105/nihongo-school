import type { GuestId, YokaiId } from "@/lib/mascot";

/**
 * What the old Japanese tales say of each yokai of the journey, for a student who has never heard of them: shown when
 * one is first introduced (components/journey/introduction.tsx) and in the friends' book (docs/ゲームと学び方.md,
 * 妖怪の紹介). What each is like in this game is in lib/friends.ts.
 *
 * Written in our own words from old, free sources (`from`); never copied from a modern book or site. Nothing scary
 * (docs/世界観.md, 5 節): the frightening side of a tale is left out.
 */
export type TaleId = "kappa" | YokaiId | GuestId;
export type Tale = { tale: string; from: string };

export const TALES: Record<TaleId, Tale> = {
  kappa: {
    tale: "Kappa live in rivers and ponds, and carry water in a dish on their heads. They are so polite that if you bow, they bow back and spill it. Cucumber sushi is called kappa-maki after them.",
    from: "Told all over Japan, and in The Legends of Tono (1910)",
  },
  tanuki: {
    tale: "Tanuki are real animals, a little like raccoons. In the old tales they put a leaf on their head to change shape, and drum on their round bellies. Statues of them stand outside shops all over Japan.",
    from: "Told all over Japan; the statues are from Shigaraki",
  },
  kitsune: {
    tale: "Kitsune are foxes that can take the shape of a person. White ones carry messages for Inari, the god of rice, so stone foxes sit at Inari's shrines. The older a fox gets, the more tails it grows, up to nine.",
    from: "Told all over Japan, and in Lafcadio Hearn's Glimpses of Unfamiliar Japan (1894)",
  },
  chochin: {
    tale: "People used to say that a thing kept for a hundred years wakes up with a spirit of its own. In old pictures, a worn paper lantern comes to life and sticks out a long tongue.",
    from: "Known from pictures of the Edo period (1603–1868)",
  },
  tengu: {
    tale: "Tengu guard the deep mountains. They have a red face, a very long nose and a fan of feathers. One is said to have taught the young hero Yoshitsune to use a sword.",
    from: "The tale of Yoshitsune is told at Mount Kurama, in Kyoto",
  },
  ittan: {
    tale: "Ittan-momen is a long strip of white cotton that flies through the evening sky. Its name is its size: one tan of cotton, about ten metres. Parents spoke of it to call their children home before dark.",
    from: "Told in Kimotsuki, in the south of Kyushu",
  },
  karakasa: {
    tale: "Kasa-obake is an old paper umbrella that came to life. It hops along on one leg with its tongue out. Hardly any old story tells of it: people know it from pictures and card games.",
    from: "Known from picture cards and board games of the Edo period (1603–1868)",
  },
  zashiki: {
    tale: "Zashiki-warashi is a child who lives in the back rooms of an old house. It plays small tricks, like turning over your pillow. A house that has one does well, so the family is glad of it.",
    from: "Told in the north of Japan, and in The Legends of Tono (1910)",
  },
  amabie: {
    tale: "In 1846, people saw a light in the sea night after night. It was Amabie, with long hair, a beak and scales. It promised good harvests, and said: if sickness comes, draw me and show everyone. In 2020, people all over Japan did.",
    from: "From a news sheet of 1846, about the sea off Kumamoto",
  },
  ningyo: {
    tale: "Ningyo are the mermaids of Japan. To see one was a sign that something big was coming. In a famous tale, the magic of a ningyo keeps a girl young for eight hundred years.",
    from: "The tale of the girl is told in Obama, on the Sea of Japan",
  },
  oni: {
    tale: "Oni are big and strong, with horns and an iron club. Every February, people throw beans and call “Oni out, good luck in!” But oni also keep bad luck away, so their faces look down from old roofs.",
    from: "Told all over Japan; the bean throwing is called Setsubun",
  },
  nekomata: {
    tale: "When a cat lives for a very long time, its tail is said to split in two, and it becomes a nekomata. Then it can take the shape of a person.",
    from: "Drawn by Toriyama Sekien in his book of yokai (1776)",
  },
  baku: {
    tale: "Baku eat bad dreams. They are said to be made from the pieces left over when all the other animals were finished. After a bad dream, you say three times: “Baku, please eat my dream.”",
    from: "Told all over Japan, and in Lafcadio Hearn's Kotto (1902)",
  },
};

/** What a yokai is, for the very first introduction. */
export const YOKAI_ARE = "Yokai are the strange creatures of Japan's old tales, and this is their land.";
